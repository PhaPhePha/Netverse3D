package ws

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/auth"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/room"
	"github.com/gorilla/websocket"
)

const hubTestSecret = "netverse3d-ws-hub-integration-secret"

type testServerHarness struct {
	server      *httptest.Server
	hub         *Hub
	roomManager *room.RoomManager
	cancel      context.CancelFunc
}

func startTestHubServer(t *testing.T) *testServerHarness {
	t.Helper()

	rm := room.NewRoomManager(nil, "")
	verifier, err := auth.NewJwtVerifier(hubTestSecret)
	if err != nil {
		t.Fatalf("verifier init failed: %v", err)
	}

	hub := NewHub(rm, verifier, HubOptions{
		TickInterval: 20 * time.Millisecond,
	})

	ctx, cancel := context.WithCancel(context.Background())
	go hub.Run(ctx)

	mux := http.NewServeMux()
	mux.HandleFunc("/ws", hub.ServeWS)
	srv := httptest.NewServer(mux)

	t.Cleanup(func() {
		cancel()
		srv.Close()
	})

	return &testServerHarness{
		server:      srv,
		hub:         hub,
		roomManager: rm,
		cancel:      cancel,
	}
}

func issueTestJWT(t *testing.T, sub, username, role string) string {
	t.Helper()
	tok, err := auth.SignAccessToken(hubTestSecret, contracts.JwtClaims{
		Sub:      sub,
		Username: username,
		Role:     role,
		AvatarID: "avatar_cyber_01",
	}, time.Hour, time.Now().UTC())
	if err != nil {
		t.Fatalf("failed signing test JWT: %v", err)
	}
	return tok
}

func dialWSWithQueryToken(t *testing.T, srvURL, token string) (*websocket.Conn, *http.Response, error) {
	t.Helper()
	wsURL := "ws" + strings.TrimPrefix(srvURL, "http") + "/ws"
	if token != "" {
		wsURL += "?token=" + token
	}
	return websocket.DefaultDialer.Dial(wsURL, nil)
}

func readUntilEventType(t *testing.T, conn *websocket.Conn, wantType string, timeout time.Duration) json.RawMessage {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		_ = conn.SetReadDeadline(deadline)
		_, raw, err := conn.ReadMessage()
		if err != nil {
			t.Fatalf("failed waiting for event %s: %v", wantType, err)
		}
		var env struct {
			Type    string          `json:"type"`
			Payload json.RawMessage `json:"payload"`
		}
		if err := json.Unmarshal(raw, &env); err != nil {
			t.Fatalf("invalid server envelope JSON: %v", err)
		}
		if env.Type == wantType {
			return env.Payload
		}
	}
	t.Fatalf("timed out waiting for event %s", wantType)
	return nil
}

func sendClientEvent(t *testing.T, conn *websocket.Conn, eventType string, payload any) {
	t.Helper()
	raw, err := json.Marshal(map[string]any{
		"type":    eventType,
		"payload": payload,
	})
	if err != nil {
		t.Fatalf("marshal client event failed: %v", err)
	}
	if err := conn.WriteMessage(websocket.TextMessage, raw); err != nil {
		t.Fatalf("write client event %s failed: %v", eventType, err)
	}
}

func TestHub_RejectsHandshakeWithoutOrInvalidJWT(t *testing.T) {
	h := startTestHubServer(t)

	_, respNoToken, err := dialWSWithQueryToken(t, h.server.URL, "")
	if err == nil || respNoToken == nil || respNoToken.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 on missing token, got err=%v resp=%v", err, respNoToken)
	}

	_, respBadToken, err := dialWSWithQueryToken(t, h.server.URL, "malformed.jwt.token")
	if err == nil || respBadToken == nil || respBadToken.StatusCode != http.StatusUnauthorized {
		t.Fatalf("expected 401 on invalid token, got err=%v resp=%v", err, respBadToken)
	}
}

func TestHub_TwoPlayersJoinMoveStateTickPingAndDisconnect(t *testing.T) {
	h := startTestHubServer(t)

	tokenA := issueTestJWT(t, "u-pha", "hoangpha", "PLAYER")
	tokenB := issueTestJWT(t, "u-anh", "hoanganh", "PLAYER")

	// 1. Player A kết nối qua query ?token= và JOIN_ROOM
	connA, _, err := dialWSWithQueryToken(t, h.server.URL, tokenA)
	if err != nil {
		t.Fatalf("player A dial failed: %v", err)
	}
	defer connA.Close()

	sendClientEvent(t, connA, contracts.EventJoinRoom, JoinRoomPayload{CafeID: "cafe-cyber-01"})
	joinedRawA := readUntilEventType(t, connA, contracts.EventRoomJoined, 2*time.Second)

	var joinedA RoomJoinedPayload
	if err := json.Unmarshal(joinedRawA, &joinedA); err != nil {
		t.Fatalf("unmarshal ROOM_JOINED A failed: %v", err)
	}
	if joinedA.SelfUserID != "u-pha" || len(joinedA.Players) != 1 || joinedA.MaxCapacity != 100 {
		t.Fatalf("unexpected ROOM_JOINED A: %+v", joinedA)
	}

	// 2. Player B kết nối qua header Authorization: Bearer và JOIN_ROOM cùng tiệm
	wsURL := "ws" + strings.TrimPrefix(h.server.URL, "http") + "/ws"
	headers := http.Header{}
	headers.Set("Authorization", "Bearer "+tokenB)
	connB, _, err := websocket.DefaultDialer.Dial(wsURL, headers)
	if err != nil {
		t.Fatalf("player B dial failed: %v", err)
	}
	defer connB.Close()

	sendClientEvent(t, connB, contracts.EventJoinRoom, JoinRoomPayload{CafeID: "cafe-cyber-01"})
	joinedRawB := readUntilEventType(t, connB, contracts.EventRoomJoined, 2*time.Second)
	var joinedB RoomJoinedPayload
	_ = json.Unmarshal(joinedRawB, &joinedB)
	if len(joinedB.Players) != 2 {
		t.Fatalf("expected 2 players in ROOM_JOINED B, got %d", len(joinedB.Players))
	}

	// Player A nhận thông báo PLAYER_JOINED của Player B
	peerJoinedRaw := readUntilEventType(t, connA, contracts.EventPlayerJoined, 2*time.Second)
	var peerJoined PlayerJoinedPayload
	_ = json.Unmarshal(peerJoinedRaw, &peerJoined)
	if peerJoined.Player.UserID != "u-anh" {
		t.Fatalf("expected PLAYER_JOINED for u-anh, got %+v", peerJoined)
	}

	// 3. Player A di chuyển -> Player B nhận STATE_TICK 20Hz chứa tọa độ mới của A
	sendClientEvent(t, connA, contracts.EventMove, MovePayload{
		X:      14.5,
		Y:      0,
		Z:      7.25,
		RotY:   1.5,
		SentAt: time.Now().UnixMilli(),
	})

	deadline := time.Now().Add(2 * time.Second)
	foundMovedCoords := false
	for time.Now().Before(deadline) && !foundMovedCoords {
		tickRaw := readUntilEventType(t, connB, contracts.EventStateTick, time.Second)
		var tick StateTickPayload
		_ = json.Unmarshal(tickRaw, &tick)
		for _, p := range tick.Players {
			if p.UserID == "u-pha" && p.X == 14.5 && p.Z == 7.25 {
				foundMovedCoords = true
				break
			}
		}
	}
	if !foundMovedCoords {
		t.Fatalf("player B did not receive updated coordinates (14.5, 0, 7.25) for u-pha via STATE_TICK")
	}

	// 4. Kiểm tra PING -> PONG
	sendClientEvent(t, connB, contracts.EventPing, PingPayload{ClientTime: 1735550000123})
	pongRaw := readUntilEventType(t, connB, contracts.EventPong, 2*time.Second)
	var pong PongPayload
	_ = json.Unmarshal(pongRaw, &pong)
	if pong.ClientTime != 1735550000123 || pong.ServerTime <= 0 {
		t.Fatalf("unexpected PONG payload: %+v", pong)
	}

	// 5. Player B ngắt kết nối -> Player A nhận PLAYER_LEFT
	_ = connB.Close()
	leftRaw := readUntilEventType(t, connA, contracts.EventPlayerLeft, 2*time.Second)
	var left PlayerLeftPayload
	_ = json.Unmarshal(leftRaw, &left)
	if left.UserID != "u-anh" {
		t.Fatalf("expected PLAYER_LEFT for u-anh, got %+v", left)
	}
}

func TestHub_RoomFullReturnsWsErrorTo101stClient(t *testing.T) {
	h := startTestHubServer(t)

	rm, _ := h.roomManager.GetOrCreateRoom("cafe-100-full")
	now := time.Now().UTC()
	for i := 1; i <= contracts.MaxRoomCapacity; i++ {
		_, err := rm.Join(contracts.JwtClaims{
			Sub:      fmt.Sprintf("seed-bot-%03d", i),
			Username: fmt.Sprintf("bot_%03d", i),
			Role:     "PLAYER",
		}, now)
		if err != nil {
			t.Fatalf("seed bot %d failed: %v", i, err)
		}
	}

	token101 := issueTestJWT(t, "u-101", "player101", "PLAYER")
	conn101, _, err := dialWSWithQueryToken(t, h.server.URL, token101)
	if err != nil {
		t.Fatalf("client 101 dial failed: %v", err)
	}
	defer conn101.Close()

	sendClientEvent(t, conn101, contracts.EventJoinRoom, JoinRoomPayload{CafeID: "cafe-100-full"})
	errRaw := readUntilEventType(t, conn101, contracts.EventWsError, 2*time.Second)

	var wsErr contracts.WsErrorPayload
	_ = json.Unmarshal(errRaw, &wsErr)
	if wsErr.Code != contracts.ErrCodeRoomFull || wsErr.RefEventType != contracts.EventJoinRoom {
		t.Fatalf("expected WS_ERROR ROOM_FULL, got %+v", wsErr)
	}
}

func TestHub_F5RefreshReplacesOldSocketWithoutDroppingPlayer(t *testing.T) {
	h := startTestHubServer(t)
	token := issueTestJWT(t, "u-f5", "phaf5", "PLAYER")

	conn1, _, err := dialWSWithQueryToken(t, h.server.URL, token)
	if err != nil {
		t.Fatalf("conn1 dial failed: %v", err)
	}
	defer conn1.Close()

	sendClientEvent(t, conn1, contracts.EventJoinRoom, JoinRoomPayload{CafeID: "cafe-f5"})
	_ = readUntilEventType(t, conn1, contracts.EventRoomJoined, 2*time.Second)
	sendClientEvent(t, conn1, contracts.EventMove, MovePayload{X: 6.5, Y: 0, Z: 8.5, SentAt: 1})

	// Tab mới sau khi F5 kết nối trước khi socket cũ hoàn tất đóng TCP
	conn2, _, err := dialWSWithQueryToken(t, h.server.URL, token)
	if err != nil {
		t.Fatalf("conn2 dial failed: %v", err)
	}
	defer conn2.Close()

	sendClientEvent(t, conn2, contracts.EventJoinRoom, JoinRoomPayload{CafeID: "cafe-f5"})
	joined2Raw := readUntilEventType(t, conn2, contracts.EventRoomJoined, 2*time.Second)
	var joined2 RoomJoinedPayload
	_ = json.Unmarshal(joined2Raw, &joined2)
	if !joined2.Reconnected {
		t.Fatalf("expected Reconnected=true on F5 session takeover")
	}

	// Đợi socket cũ (conn1) hoàn tất vòng đóng kết nối và đảm bảo u-f5 không bị xóa nhầm khỏi phòng
	time.Sleep(80 * time.Millisecond)
	rm, ok := h.roomManager.GetRoom("cafe-f5")
	if !ok || rm.PlayerCount() != 1 {
		t.Fatalf("expected u-f5 to remain active in cafe-f5 (count=1), got count=%d", rm.PlayerCount())
	}
}

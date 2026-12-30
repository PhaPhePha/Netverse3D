package ws

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/auth"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/room"
	"github.com/gorilla/websocket"
)

// HubOptions cấu hình tham số vận hành cho WebSocket Hub.
type HubOptions struct {
	TickInterval   time.Duration
	AllowedOrigins []string
	NowFunc        func() time.Time
}

// Hub điều phối toàn bộ kết nối WebSocket, ánh xạ người chơi vào từng phòng tiệm Net
// và vận hành vòng lặp Authoritative Tick 20Hz.
type Hub struct {
	roomManager *room.RoomManager
	verifier    *auth.JwtVerifier
	tickDur     time.Duration
	nowFunc     func() time.Time
	upgrader    websocket.Upgrader

	mu              sync.RWMutex
	clients         map[*Client]struct{}
	roomSubscribers map[string]map[string]*Client // cafeID -> userID -> *Client đang active
}

func NewHub(roomManager *room.RoomManager, verifier *auth.JwtVerifier, opts HubOptions) *Hub {
	tickDur := opts.TickInterval
	if tickDur <= 0 {
		tickDur = time.Second / time.Duration(contracts.ServerTickHz) // 50ms (20Hz)
	}
	nowFn := opts.NowFunc
	if nowFn == nil {
		nowFn = time.Now
	}

	allowedSet := make(map[string]struct{}, len(opts.AllowedOrigins))
	for _, origin := range opts.AllowedOrigins {
		trimmed := strings.TrimSpace(origin)
		if trimmed != "" {
			allowedSet[strings.ToLower(trimmed)] = struct{}{}
		}
	}

	h := &Hub{
		roomManager:     roomManager,
		verifier:        verifier,
		tickDur:         tickDur,
		nowFunc:         nowFn,
		clients:         make(map[*Client]struct{}),
		roomSubscribers: make(map[string]map[string]*Client),
	}

	h.upgrader = websocket.Upgrader{
		ReadBufferSize:  1024,
		WriteBufferSize: 2048,
		CheckOrigin: func(r *http.Request) bool {
			origin := strings.TrimSpace(r.Header.Get("Origin"))
			// Cho phép kết nối từ Go Bot / k6 / Unit Test không gửi header Origin
			if origin == "" {
				return true
			}
			// Nếu cấu hình "*" hoặc không giới hạn, cho phép mọi origin
			if len(allowedSet) == 0 {
				return true
			}
			if _, ok := allowedSet["*"]; ok {
				return true
			}
			_, ok := allowedSet[strings.ToLower(origin)]
			return ok
		},
	}

	return h
}

// Run khởi chạy vòng lặp phát sóng STATE_TICK 20Hz cho tới khi Context kết thúc (Graceful Shutdown).
func (h *Hub) Run(ctx context.Context) {
	ticker := time.NewTicker(h.tickDur)
	defer func() {
		ticker.Stop()
		h.CloseAllClients()
	}()

	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			h.broadcastDirtyRooms()
		}
	}
}

// ServeWS xác thực JWT khi bắt tay HTTP và nâng cấp kết nối lên WebSocket.
func (h *Hub) ServeWS(w http.ResponseWriter, r *http.Request) {
	claims, err := h.verifier.AuthenticateRequest(r)
	if err != nil {
		writeUnauthorizedJSON(w, err, h.nowFunc())
		return
	}

	conn, err := h.upgrader.Upgrade(w, r, nil)
	if err != nil {
		log.Printf("[ws-hub] websocket upgrade failed for user=%s: %v", claims.Sub, err)
		return
	}

	client := newClient(h, conn, *claims)
	h.registerClient(client)

	go client.writePump()
	go client.readPump()
}

func (h *Hub) ConnectedClientsCount() int {
	h.mu.RLock()
	defer h.mu.RUnlock()
	return len(h.clients)
}

func (h *Hub) CloseAllClients() {
	h.mu.Lock()
	snapshot := make([]*Client, 0, len(h.clients))
	for c := range h.clients {
		snapshot = append(snapshot, c)
	}
	h.clients = make(map[*Client]struct{})
	h.roomSubscribers = make(map[string]map[string]*Client)
	h.mu.Unlock()

	for _, c := range snapshot {
		c.Close()
	}
}

func (h *Hub) registerClient(c *Client) {
	h.mu.Lock()
	h.clients[c] = struct{}{}
	h.mu.Unlock()
}

func (h *Hub) handleClientDisconnect(c *Client) {
	h.mu.Lock()
	delete(h.clients, c)
	h.mu.Unlock()

	h.leaveCurrentRoom(c)
}

func (h *Hub) handleClientMessage(c *Client, rawMessage []byte) {
	var env contracts.ClientWsEnvelope
	if err := json.Unmarshal(rawMessage, &env); err != nil || strings.TrimSpace(env.Type) == "" {
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Định dạng gói tin WebSocket không hợp lệ.",
			"",
		))
		return
	}

	switch env.Type {
	case contracts.EventJoinRoom:
		h.handleJoinRoom(c, env.Payload)
	case contracts.EventLeaveRoom:
		h.leaveCurrentRoom(c)
	case contracts.EventMove:
		h.handleMove(c, env.Payload)
	case contracts.EventPing:
		h.handlePing(c, env.Payload)
	default:
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Sự kiện WebSocket không được hỗ trợ hoặc thiếu tham số.",
			env.Type,
		))
	}
}

func (h *Hub) handleJoinRoom(c *Client, rawPayload json.RawMessage) {
	now := h.nowFunc()
	if c.Claims().Exp > 0 && c.Claims().Exp <= now.Unix() {
		c.SendControl(marshalWsError(
			contracts.ErrCodeUnauthorized,
			"Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.",
			contracts.EventJoinRoom,
		))
		c.Close()
		return
	}

	var payload JoinRoomPayload
	if err := json.Unmarshal(rawPayload, &payload); err != nil || strings.TrimSpace(payload.CafeID) == "" {
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Thiếu mã phòng tiệm Net (cafeId).",
			contracts.EventJoinRoom,
		))
		return
	}
	targetCafeID := strings.TrimSpace(payload.CafeID)

	// Nếu client đang ở một phòng khác, rời phòng cũ trước khi chuyển sang phòng mới
	if prevCafeID := c.CurrentCafeID(); prevCafeID != "" && prevCafeID != targetCafeID {
		h.leaveCurrentRoom(c)
	}

	rm, err := h.roomManager.GetOrCreateRoom(targetCafeID)
	if err != nil {
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Mã phòng tiệm Net không hợp lệ.",
			contracts.EventJoinRoom,
		))
		return
	}

	joinRes, err := rm.Join(c.Claims(), now)
	if err != nil {
		if errors.Is(err, room.ErrRoomFull) {
			c.SendControl(marshalWsError(
				contracts.ErrCodeRoomFull,
				"Phòng tiệm Net này đã đạt tối đa 100/100 người chơi. Vui lòng chọn tiệm khác còn chỗ!",
				contracts.EventJoinRoom,
			))
			return
		}
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Không thể tham gia phòng chơi.",
			contracts.EventJoinRoom,
		))
		return
	}

	// Đăng ký subscriber cho phòng; nếu user vừa F5 trình duyệt còn kết nối cũ treo, đóng kết nối cũ sạch sẽ
	var staleClient *Client
	h.mu.Lock()
	subs, ok := h.roomSubscribers[targetCafeID]
	if !ok {
		subs = make(map[string]*Client)
		h.roomSubscribers[targetCafeID] = subs
	}
	if prevConn, exists := subs[c.UserID()]; exists && prevConn != c {
		staleClient = prevConn
	}
	subs[c.UserID()] = c
	h.mu.Unlock()

	c.setCurrentCafeID(targetCafeID)
	if staleClient != nil {
		staleClient.setCurrentCafeID("")
		staleClient.Close()
	}

	seatOwners := joinRes.SeatOwners
	if seatOwners == nil {
		seatOwners = map[string]string{}
	}
	players := joinRes.Players
	if players == nil {
		players = []contracts.PlayerStateSnapshot{}
	}

	joinedBytes, err := marshalServerEvent(contracts.EventRoomJoined, RoomJoinedPayload{
		CafeID:         joinRes.CafeID,
		LayoutVersion:  joinRes.LayoutVersion,
		MaxCapacity:    joinRes.MaxCapacity,
		SelfUserID:     joinRes.Self.UserID,
		Reconnected:    joinRes.Reconnected,
		RestoredSeatID: joinRes.RestoredSeatID,
		Players:        players,
		SeatOwners:     seatOwners,
	})
	if err == nil {
		c.SendControl(joinedBytes)
	}

	peerNotice, err := marshalServerEvent(contracts.EventPlayerJoined, PlayerJoinedPayload{
		Player: joinRes.Self,
	})
	if err == nil {
		h.broadcastControlToRoom(targetCafeID, peerNotice, c.UserID())
	}
}

func (h *Hub) leaveCurrentRoom(c *Client) {
	cafeID := c.CurrentCafeID()
	if cafeID == "" {
		return
	}
	c.setCurrentCafeID("")

	// Chỉ xóa người chơi khỏi RoomState nếu kết nối này vẫn là kết nối active của userID đó (chống lỗi đua khi F5)
	isActiveOwner := false
	h.mu.Lock()
	if subs, ok := h.roomSubscribers[cafeID]; ok {
		if activeClient, exists := subs[c.UserID()]; exists && activeClient == c {
			delete(subs, c.UserID())
			isActiveOwner = true
		}
		if len(subs) == 0 {
			delete(h.roomSubscribers, cafeID)
		}
	}
	h.mu.Unlock()

	if !isActiveOwner {
		return
	}

	rm, ok := h.roomManager.GetRoom(cafeID)
	if !ok {
		return
	}
	releasedSeatID, existed := rm.Leave(c.UserID())
	if !existed {
		return
	}

	leftBytes, err := marshalServerEvent(contracts.EventPlayerLeft, PlayerLeftPayload{
		UserID:         c.UserID(),
		ReleasedSeatID: releasedSeatID,
	})
	if err == nil {
		h.broadcastControlToRoom(cafeID, leftBytes, "")
	}
}

func (h *Hub) handleMove(c *Client, rawPayload json.RawMessage) {
	cafeID := c.CurrentCafeID()
	if cafeID == "" {
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Bạn cần tham gia phòng (JOIN_ROOM) trước khi gửi tọa độ di chuyển.",
			contracts.EventMove,
		))
		return
	}

	var payload MovePayload
	if err := json.Unmarshal(rawPayload, &payload); err != nil {
		c.SendControl(marshalWsError(
			contracts.ErrCodeInvalidPayload,
			"Dữ liệu tọa độ MOVE không hợp lệ.",
			contracts.EventMove,
		))
		return
	}

	rm, ok := h.roomManager.GetRoom(cafeID)
	if !ok {
		return
	}

	_, err := rm.UpdateMove(c.UserID(), room.MoveInput{
		X:      payload.X,
		Y:      payload.Y,
		Z:      payload.Z,
		RotY:   payload.RotY,
		SentAt: payload.SentAt,
	}, h.nowFunc())
	if err != nil {
		if errors.Is(err, room.ErrMoveRateLimited) {
			// Bỏ qua êm gói vượt ngưỡng 15Hz để không dội ngược băng thông WS_ERROR khi người dùng giữ phím
			return
		}
		if errors.Is(err, room.ErrInvalidCoordinates) {
			c.SendControl(marshalWsError(
				contracts.ErrCodeInvalidPayload,
				"Tọa độ di chuyển không hợp lệ.",
				contracts.EventMove,
			))
		}
	}
}

func (h *Hub) handlePing(c *Client, rawPayload json.RawMessage) {
	var payload PingPayload
	if len(rawPayload) > 0 {
		if err := json.Unmarshal(rawPayload, &payload); err != nil {
			c.SendControl(marshalWsError(
				contracts.ErrCodeInvalidPayload,
				"Gói PING không hợp lệ.",
				contracts.EventPing,
			))
			return
		}
	}

	pongBytes, err := marshalServerEvent(contracts.EventPong, PongPayload{
		ClientTime: payload.ClientTime,
		ServerTime: h.nowFunc().UnixMilli(),
	})
	if err == nil {
		c.SendControl(pongBytes)
	}
}

// broadcastDirtyRooms marshal gói STATE_TICK đúng 1 lần duy nhất trên mỗi phòng có thay đổi
// rồi fan-out slice bytes dùng chung tới toàn bộ subscribers trong phòng.
func (h *Hub) broadcastDirtyRooms() {
	now := h.nowFunc()
	activeRooms := h.roomManager.ActiveRooms()

	for _, rm := range activeRooms {
		snap, ok := rm.CollectTickSnapshot(now, false)
		if !ok {
			continue
		}

		tickBytes, err := marshalServerEvent(contracts.EventStateTick, StateTickPayload{
			ServerTime: snap.ServerTime,
			TickSeq:    snap.TickSeq,
			Players:    snap.Players,
		})
		if err != nil {
			continue
		}

		targets := h.snapshotRoomClients(rm.CafeID, "")
		for _, client := range targets {
			client.TrySendTick(tickBytes)
		}
	}
}

func (h *Hub) broadcastControlToRoom(cafeID string, raw []byte, excludeUserID string) {
	targets := h.snapshotRoomClients(cafeID, excludeUserID)
	for _, client := range targets {
		client.SendControl(raw)
	}
}

func (h *Hub) snapshotRoomClients(cafeID, excludeUserID string) []*Client {
	h.mu.RLock()
	defer h.mu.RUnlock()

	subs, ok := h.roomSubscribers[cafeID]
	if !ok || len(subs) == 0 {
		return nil
	}

	targets := make([]*Client, 0, len(subs))
	for uid, client := range subs {
		if excludeUserID != "" && uid == excludeUserID {
			continue
		}
		targets = append(targets, client)
	}
	return targets
}

func writeUnauthorizedJSON(w http.ResponseWriter, authErr error, now time.Time) {
	msg := "Thiếu hoặc sai mã xác thực JWT khi kết nối WebSocket."
	if errors.Is(authErr, auth.ErrExpiredToken) {
		msg = "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."
	}

	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(http.StatusUnauthorized)
	_ = json.NewEncoder(w).Encode(map[string]any{
		"success": false,
		"error": map[string]any{
			"code":    contracts.ErrCodeUnauthorized,
			"message": msg,
		},
		"serverTime": now.UTC().Format(time.RFC3339),
	})
}

package httpapi

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/auth"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/room"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/ws"
)

func TestHandler_HealthAndRoomsStatsEndpoints(t *testing.T) {
	roomMgr := room.NewRoomManager(nil, "embedded:default-cafe-layout.json")
	verifier, _ := auth.NewJwtVerifier("test-http-secret")
	hub := ws.NewHub(roomMgr, verifier, ws.HubOptions{})
	handler := NewHandler(roomMgr, hub)

	// 1. Kiểm tra /health
	reqHealth := httptest.NewRequest(http.MethodGet, "/health", nil)
	recHealth := httptest.NewRecorder()
	handler.ServeHTTP(recHealth, reqHealth)
	if recHealth.Code != http.StatusOK {
		t.Fatalf("expected 200 on /health, got %d", recHealth.Code)
	}

	// 2. Thêm 2 người chơi vào phòng cafe-alpha rồi gọi GET /rooms/stats
	rmAlpha, _ := roomMgr.GetOrCreateRoom("cafe-alpha")
	now := time.Now().UTC()
	_, _ = rmAlpha.Join(contracts.JwtClaims{Sub: "u-1", Username: "pha", Role: "PLAYER"}, now)
	_, _ = rmAlpha.Join(contracts.JwtClaims{Sub: "u-2", Username: "an", Role: "PLAYER"}, now)

	reqAll := httptest.NewRequest(http.MethodGet, "/rooms/stats", nil)
	recAll := httptest.NewRecorder()
	handler.ServeHTTP(recAll, reqAll)
	if recAll.Code != http.StatusOK {
		t.Fatalf("expected 200 on /rooms/stats, got %d", recAll.Code)
	}

	var allResp struct {
		Success bool              `json:"success"`
		Data    RoomsStatsSummary `json:"data"`
	}
	if err := json.Unmarshal(recAll.Body.Bytes(), &allResp); err != nil {
		t.Fatalf("decode /rooms/stats failed: %v", err)
	}
	if !allResp.Success || allResp.Data.TotalOnlinePlayers != 2 || allResp.Data.TotalActiveRooms != 1 {
		t.Fatalf("unexpected /rooms/stats response: %+v", allResp)
	}

	// 3. Truy vấn phòng chưa ai vào GET /rooms/cafe-empty/stats -> trả 0/100 và 12 ghế mẫu
	reqSingle := httptest.NewRequest(http.MethodGet, "/rooms/cafe-empty/stats", nil)
	recSingle := httptest.NewRecorder()
	handler.ServeHTTP(recSingle, reqSingle)
	if recSingle.Code != http.StatusOK {
		t.Fatalf("expected 200 on /rooms/{cafeId}/stats, got %d", recSingle.Code)
	}

	var singleResp struct {
		Success bool           `json:"success"`
		Data    room.RoomStats `json:"data"`
	}
	_ = json.Unmarshal(recSingle.Body.Bytes(), &singleResp)
	if !singleResp.Success || singleResp.Data.CafeID != "cafe-empty" || singleResp.Data.OnlinePlayers != 0 || singleResp.Data.TotalSeats != 12 {
		t.Fatalf("unexpected single room stats: %+v", singleResp)
	}

	// 4. Truy vấn /ws không kèm JWT -> chặn 401
	reqWS := httptest.NewRequest(http.MethodGet, "/ws", nil)
	recWS := httptest.NewRecorder()
	handler.ServeHTTP(recWS, reqWS)
	if recWS.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401 on /ws without token, got %d", recWS.Code)
	}
}

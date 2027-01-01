package httpapi

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/room"
	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/ws"
)

// RoomsStatsSummary trả về tổng hợp sĩ số thời gian thực cho trang Khám phá tiệm Net (Module 3).
type RoomsStatsSummary struct {
	TotalActiveRooms   int              `json:"totalActiveRooms"`
	TotalOnlinePlayers int              `json:"totalOnlinePlayers"`
	MaxRoomCapacity    int              `json:"maxRoomCapacity"`
	Rooms              []room.RoomStats `json:"rooms"`
}

// NewHandler khởi tạo bộ định tuyến HTTP + WebSocket của Game Service (:4000).
// Khớp 100% với Nginx API Gateway (:8080 -> /ws và /api/game/*).
func NewHandler(roomMgr *room.RoomManager, hub *ws.Hub) http.Handler {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		activeRooms := len(roomMgr.ActiveRooms())
		writeJSON(w, http.StatusOK, map[string]any{
			"status":           "ok",
			"service":          "game-service-go",
			"owner":            "Nguyen Hoang Pha",
			"maxRoomCCU":       contracts.MaxRoomCapacity,
			"serverTickHz":     contracts.ServerTickHz,
			"connectedClients": hub.ConnectedClientsCount(),
			"activeRooms":      activeRooms,
			"layoutSource":     roomMgr.DefaultLayoutSource(),
			"serverTime":       time.Now().UTC().Format(time.RFC3339),
		})
	})

	mux.HandleFunc("GET /rooms/stats", func(w http.ResponseWriter, r *http.Request) {
		allRooms := roomMgr.AllRoomStats()
		totalPlayers := 0
		activeCount := 0
		for _, st := range allRooms {
			totalPlayers += st.OnlinePlayers
			if st.OnlinePlayers > 0 {
				activeCount++
			}
		}

		writeSuccessEnvelope(w, http.StatusOK, RoomsStatsSummary{
			TotalActiveRooms:   activeCount,
			TotalOnlinePlayers: totalPlayers,
			MaxRoomCapacity:    contracts.MaxRoomCapacity,
			Rooms:              allRooms,
		})
	})

	mux.HandleFunc("GET /rooms/{cafeId}/stats", func(w http.ResponseWriter, r *http.Request) {
		cafeID := strings.TrimSpace(r.PathValue("cafeId"))
		if cafeID == "" {
			writeErrorEnvelope(w, http.StatusBadRequest, "VALIDATION_ERROR", "Thiếu mã tiệm Net (cafeId).")
			return
		}

		if existingRoom, ok := roomMgr.GetRoom(cafeID); ok {
			writeSuccessEnvelope(w, http.StatusOK, existingRoom.Stats())
			return
		}

		defaultSeats := len(room.MustLoadEmbeddedDefaultLayout().ExtractSeatSet())
		writeSuccessEnvelope(w, http.StatusOK, room.RoomStats{
			CafeID:        cafeID,
			LayoutVersion: room.InitialLayoutVer,
			OnlinePlayers: 0,
			MaxCapacity:   contracts.MaxRoomCapacity,
			TotalSeats:    defaultSeats,
			OccupiedSeats: 0,
		})
	})

	mux.HandleFunc("/ws", hub.ServeWS)

	return withCORS(mux)
}

func withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Request-Id")

		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeSuccessEnvelope(w http.ResponseWriter, status int, data any) {
	writeJSON(w, status, map[string]any{
		"success":    true,
		"data":       data,
		"serverTime": time.Now().UTC().Format(time.RFC3339),
	})
}

func writeErrorEnvelope(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{
		"success": false,
		"error": map[string]any{
			"code":    code,
			"message": message,
		},
		"serverTime": time.Now().UTC().Format(time.RFC3339),
	})
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

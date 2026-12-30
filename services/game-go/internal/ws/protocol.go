package ws

import (
	"encoding/json"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
)

// Client -> Server payloads (khớp 100% với `packages/contracts/ws/ws-protocol.ts`)

type JoinRoomPayload struct {
	CafeID string `json:"cafeId"`
}

type MovePayload struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Z      float64 `json:"z"`
	RotY   float64 `json:"rotY"`
	SentAt int64   `json:"sentAt"`
}

type PingPayload struct {
	ClientTime int64 `json:"clientTime"`
}

// Server -> Client payloads (khớp 100% với `packages/contracts/ws/ws-protocol.ts`)

type RoomJoinedPayload struct {
	CafeID         string                          `json:"cafeId"`
	LayoutVersion  int                             `json:"layoutVersion"`
	MaxCapacity    int                             `json:"maxCapacity"`
	SelfUserID     string                          `json:"selfUserId"`
	Reconnected    bool                            `json:"reconnected"`
	RestoredSeatID *string                         `json:"restoredSeatId"`
	Players        []contracts.PlayerStateSnapshot `json:"players"`
	SeatOwners     map[string]string               `json:"seatOwners"`
}

type PlayerJoinedPayload struct {
	Player contracts.PlayerStateSnapshot `json:"player"`
}

type PlayerLeftPayload struct {
	UserID         string  `json:"userId"`
	ReleasedSeatID *string `json:"releasedSeatId"`
}

type StateTickPayload struct {
	ServerTime int64                           `json:"serverTime"`
	TickSeq    uint64                          `json:"tickSeq"`
	Players    []contracts.PlayerStateSnapshot `json:"players"`
}

type PongPayload struct {
	ClientTime int64 `json:"clientTime"`
	ServerTime int64 `json:"serverTime"`
}

func marshalServerEvent(eventType string, payload any) ([]byte, error) {
	return json.Marshal(contracts.ServerWsEnvelope{
		Type:    eventType,
		Payload: payload,
	})
}

func marshalWsError(code, message, refEventType string) []byte {
	raw, err := marshalServerEvent(contracts.EventWsError, contracts.WsErrorPayload{
		Code:         code,
		Message:      message,
		RefEventType: refEventType,
	})
	if err != nil {
		return []byte(`{"type":"WS_ERROR","payload":{"code":"INVALID_PAYLOAD","message":"Lỗi đóng gói dữ liệu máy chủ"}}`)
	}
	return raw
}

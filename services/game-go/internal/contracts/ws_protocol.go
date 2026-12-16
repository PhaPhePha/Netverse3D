package contracts

import "encoding/json"

// Hằng số vận hành phòng thời gian thực khớp 100% với `packages/contracts/ws/ws-protocol.ts`.
const (
	MaxRoomCapacity        = 100
	ServerTickHz           = 20
	ClientMoveMaxHz        = 15
	SeatLockTTLSec         = 60
	SeatLockRefreshSec     = 20
	ReconnectGraceSec      = 30
	ChatMaxLength          = 256
	ChatRateLimitCount     = 5
	ChatRateLimitWindowSec = 10
)

// Client event types (Client -> Game Service Go)
const (
	EventJoinRoom       = "JOIN_ROOM"
	EventLeaveRoom      = "LEAVE_ROOM"
	EventMove           = "MOVE"
	EventOccupySeat     = "OCCUPY_SEAT"
	EventReleaseSeat    = "RELEASE_SEAT"
	EventOpenVirtualPC  = "OPEN_VIRTUAL_PC"
	EventCloseVirtualPC = "CLOSE_VIRTUAL_PC"
	EventRoomChat       = "ROOM_CHAT"
	EventPing           = "PING"
)

// Server event types (Game Service Go -> Client)
const (
	EventRoomJoined          = "ROOM_JOINED"
	EventPlayerJoined        = "PLAYER_JOINED"
	EventPlayerLeft          = "PLAYER_LEFT"
	EventStateTick           = "STATE_TICK"
	EventSeatUpdated         = "SEAT_UPDATED"
	EventVirtualPCAuthorized = "VIRTUAL_PC_AUTHORIZED"
	EventVirtualPCRevoked    = "VIRTUAL_PC_REVOKED"
	EventRoomChatBroadcast   = "ROOM_CHAT_BROADCAST"
	EventLayoutUpdated       = "LAYOUT_UPDATED"
	EventPong                = "PONG"
	EventWsError             = "WS_ERROR"
)

// Standard WebSocket error codes
const (
	ErrCodeRoomFull            = "ROOM_FULL"
	ErrCodeSeatTaken           = "SEAT_TAKEN"
	ErrCodeSeatNotFound        = "SEAT_NOT_FOUND"
	ErrCodeNotSeatOwner        = "NOT_SEAT_OWNER"
	ErrCodeEntitlementRequired = "ENTITLEMENT_REQUIRED"
	ErrCodeUnauthorized        = "UNAUTHORIZED"
	ErrCodeRateLimited         = "RATE_LIMITED"
	ErrCodeInvalidPayload      = "INVALID_PAYLOAD"
)

// JwtClaims đồng bộ với payload JWT HS256 do Business Service (Module 4) phát hành.
type JwtClaims struct {
	Sub      string `json:"sub"`
	Username string `json:"username"`
	Role     string `json:"role"`
	AvatarID string `json:"avatarId,omitempty"`
	Iat      int64  `json:"iat"`
	Exp      int64  `json:"exp"`
}

type ClientWsEnvelope struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

type ServerWsEnvelope struct {
	Type    string `json:"type"`
	Payload any    `json:"payload"`
}

type PlayerStateSnapshot struct {
	UserID         string  `json:"userId"`
	Username       string  `json:"username"`
	AvatarID       string  `json:"avatarId"`
	X              float64 `json:"x"`
	Y              float64 `json:"y"`
	Z              float64 `json:"z"`
	RotY           float64 `json:"rotY"`
	OccupiedSeatID *string `json:"occupiedSeatId"`
}

type WsErrorPayload struct {
	Code         string `json:"code"`
	Message      string `json:"message"`
	RefEventType string `json:"refEventType,omitempty"`
}

package room

import (
	"errors"
	"sync"
)

const MaxRoomCapacity = 100

var (
	ErrRoomFull  = errors.New("ROOM_FULL: cafe room has reached 100 concurrent players")
	ErrSeatTaken = errors.New("SEAT_TAKEN: seat is already occupied by another player")
)

// RoomState giữ trạng thái authoritative trong RAM của 1 phòng tiệm Net (kết hợp Redis TTL lock).
// Phụ trách: Nguyễn Hoàng Pha (Module 1)
type RoomState struct {
	mu         sync.RWMutex
	CafeID     string
	Players    map[string]struct{} // userID -> active
	SeatOwners map[string]string   // seatID -> userID
}

func NewRoomState(cafeID string) *RoomState {
	return &RoomState{
		CafeID:     cafeID,
		Players:    make(map[string]struct{}),
		SeatOwners: make(map[string]string),
	}
}

func (r *RoomState) Join(userID string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if _, exists := r.Players[userID]; exists {
		return nil // Reconnect idempotent
	}
	if len(r.Players) >= MaxRoomCapacity {
		return ErrRoomFull
	}
	r.Players[userID] = struct{}{}
	return nil
}

func (r *RoomState) OccupySeat(userID, seatID string) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	if owner, taken := r.SeatOwners[seatID]; taken && owner != userID {
		return ErrSeatTaken
	}
	r.SeatOwners[seatID] = userID
	return nil
}

func (r *RoomState) ReleaseSeat(userID, seatID string) {
	r.mu.Lock()
	defer r.mu.Unlock()
	if owner, taken := r.SeatOwners[seatID]; taken && owner == userID {
		delete(r.SeatOwners, seatID)
	}
}

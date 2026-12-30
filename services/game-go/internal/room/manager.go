package room

import (
	"errors"
	"math"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
)

const (
	MaxRoomCapacity   = contracts.MaxRoomCapacity
	DefaultAvatarID   = "avatar_cyber_01"
	MaxAvatarHeightY  = 5.0
	InitialLayoutVer  = 1
)

var (
	ErrRoomFull           = errors.New("ROOM_FULL: cafe room has reached 100 concurrent players")
	ErrSeatTaken          = errors.New("SEAT_TAKEN: seat is already occupied by another player")
	ErrSeatNotFound       = errors.New("SEAT_NOT_FOUND: seat does not exist in current cafe layout")
	ErrNotSeatOwner       = errors.New("NOT_SEAT_OWNER: player does not own this seat")
	ErrPlayerNotInRoom    = errors.New("PLAYER_NOT_IN_ROOM: player has not joined this cafe room")
	ErrInvalidCafeID      = errors.New("INVALID_PAYLOAD: cafeId must not be empty")
	ErrInvalidUserID      = errors.New("INVALID_PAYLOAD: userId must not be empty")
	ErrInvalidCoordinates = errors.New("INVALID_PAYLOAD: movement coordinates must be finite numbers")
	ErrMoveRateLimited    = errors.New("RATE_LIMITED: movement exceeds 15Hz client limit")
)

// MoveInput đại diện cho dữ liệu gói tin MOVE từ trình duyệt hoặc bot gửi lên.
type MoveInput struct {
	X      float64 `json:"x"`
	Y      float64 `json:"y"`
	Z      float64 `json:"z"`
	RotY   float64 `json:"rotY"`
	SentAt int64   `json:"sentAt"`
}

// JoinResult chứa đầy đủ dữ liệu phản hồi cho gói ROOM_JOINED và PLAYER_JOINED.
type JoinResult struct {
	CafeID         string
	LayoutVersion  int
	MaxCapacity    int
	Self           contracts.PlayerStateSnapshot
	Reconnected    bool
	RestoredSeatID *string
	Players        []contracts.PlayerStateSnapshot
	SeatOwners     map[string]string
}

// TickSnapshot chứa dữ liệu đồng bộ vị trí toàn phòng ở chu kỳ 20Hz (STATE_TICK).
type TickSnapshot struct {
	CafeID     string
	ServerTime int64
	TickSeq    uint64
	Players    []contracts.PlayerStateSnapshot
}

// RoomStats cung cấp thống kê sĩ số & ghế ngồi trực tiếp cho trang Khám phá tiệm Net (Module 3).
type RoomStats struct {
	CafeID        string `json:"cafeId"`
	LayoutVersion int    `json:"layoutVersion"`
	OnlinePlayers int    `json:"onlinePlayers"`
	MaxCapacity   int    `json:"maxCapacity"`
	TotalSeats    int    `json:"totalSeats"`
	OccupiedSeats int    `json:"occupiedSeats"`
}

type playerRuntime struct {
	snapshot          contracts.PlayerStateSnapshot
	joinedAt          time.Time
	lastMoveAt        time.Time
	moveWindowStart   time.Time
	moveCountInWindow int
}

// RoomState giữ trạng thái authoritative trong RAM của 1 phòng tiệm Net (tối đa 100 CCU).
// Phụ trách: Nguyễn Hoàng Pha (Module 1)
type RoomState struct {
	mu            sync.RWMutex
	CafeID        string
	layoutVersion int
	layout        contracts.CafeLayoutV1
	validSeats    map[string]contracts.CafeLayoutObjectV1
	players       map[string]*playerRuntime // userID -> runtime state
	seatOwners    map[string]string         // seatID -> userID
	tickSeq       uint64
	dirty         bool
}

// NewRoomState khởi tạo phòng với mặt bằng mặc định 12 máy.
func NewRoomState(cafeID string) *RoomState {
	return NewRoomStateWithLayout(cafeID, MustLoadEmbeddedDefaultLayout(), InitialLayoutVer)
}

// NewRoomStateWithLayout khởi tạo phòng với mặt bằng Layout JSON v1 được truyền vào.
func NewRoomStateWithLayout(cafeID string, layout *contracts.CafeLayoutV1, layoutVersion int) *RoomState {
	if layout == nil {
		layout = MustLoadEmbeddedDefaultLayout()
	}
	if layoutVersion < 1 {
		layoutVersion = InitialLayoutVer
	}
	layoutCopy := cloneLayout(layout)
	return &RoomState{
		CafeID:        strings.TrimSpace(cafeID),
		layoutVersion: layoutVersion,
		layout:        layoutCopy,
		validSeats:    layoutCopy.ExtractSeatSet(),
		players:       make(map[string]*playerRuntime),
		seatOwners:    make(map[string]string),
	}
}

// Join đưa người chơi vào phòng tại tọa độ spawnPoint (hoặc khôi phục vị trí nếu đang hiện diện),
// từ chối người thứ 101 với lỗi ErrRoomFull.
func (r *RoomState) Join(claims contracts.JwtClaims, now time.Time) (*JoinResult, error) {
	userID := strings.TrimSpace(claims.Sub)
	if userID == "" {
		return nil, ErrInvalidUserID
	}
	username := strings.TrimSpace(claims.Username)
	if username == "" {
		username = userID
	}
	avatarID := strings.TrimSpace(claims.AvatarID)
	if avatarID == "" {
		avatarID = DefaultAvatarID
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	if existing, exists := r.players[userID]; exists {
		existing.snapshot.Username = username
		existing.snapshot.AvatarID = avatarID
		r.dirty = true

		selfCopy := clonePlayerSnapshot(existing.snapshot)
		return &JoinResult{
			CafeID:         r.CafeID,
			LayoutVersion:  r.layoutVersion,
			MaxCapacity:    MaxRoomCapacity,
			Self:           selfCopy,
			Reconnected:    true,
			RestoredSeatID: copyStringPtr(existing.snapshot.OccupiedSeatID),
			Players:        r.snapshotPlayersLocked(),
			SeatOwners:     r.snapshotSeatOwnersLocked(),
		}, nil
	}

	if len(r.players) >= MaxRoomCapacity {
		return nil, ErrRoomFull
	}

	spawnX := float64(r.layout.SpawnPoint.GridX)
	spawnZ := float64(r.layout.SpawnPoint.GridZ)
	player := &playerRuntime{
		snapshot: contracts.PlayerStateSnapshot{
			UserID:         userID,
			Username:       username,
			AvatarID:       avatarID,
			X:              spawnX,
			Y:              0,
			Z:              spawnZ,
			RotY:           0,
			OccupiedSeatID: nil,
		},
		joinedAt: now,
	}
	r.players[userID] = player
	r.dirty = true

	return &JoinResult{
		CafeID:         r.CafeID,
		LayoutVersion:  r.layoutVersion,
		MaxCapacity:    MaxRoomCapacity,
		Self:           clonePlayerSnapshot(player.snapshot),
		Reconnected:    false,
		RestoredSeatID: nil,
		Players:        r.snapshotPlayersLocked(),
		SeatOwners:     r.snapshotSeatOwnersLocked(),
	}, nil
}

// Leave xóa người chơi khỏi phòng và tự động nhả ghế nếu người đó đang ngồi.
func (r *RoomState) Leave(userID string) (releasedSeatID *string, existed bool) {
	trimmedID := strings.TrimSpace(userID)
	if trimmedID == "" {
		return nil, false
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	player, ok := r.players[trimmedID]
	if !ok {
		return nil, false
	}

	if player.snapshot.OccupiedSeatID != nil {
		seatID := *player.snapshot.OccupiedSeatID
		if owner, taken := r.seatOwners[seatID]; taken && owner == trimmedID {
			delete(r.seatOwners, seatID)
			releasedSeatID = copyStringPtr(&seatID)
		}
	}

	delete(r.players, trimmedID)
	r.dirty = true
	return releasedSeatID, true
}

// UpdateMove kiểm tra hợp lệ tọa độ, giới hạn tốc độ gửi 15Hz, kẹp biên mặt bằng và cập nhật vị trí nhân vật.
func (r *RoomState) UpdateMove(userID string, move MoveInput, now time.Time) (contracts.PlayerStateSnapshot, error) {
	if !isFinite(move.X) || !isFinite(move.Y) || !isFinite(move.Z) || !isFinite(move.RotY) {
		return contracts.PlayerStateSnapshot{}, ErrInvalidCoordinates
	}

	r.mu.Lock()
	defer r.mu.Unlock()

	player, exists := r.players[strings.TrimSpace(userID)]
	if !exists {
		return contracts.PlayerStateSnapshot{}, ErrPlayerNotInRoom
	}

	if player.moveWindowStart.IsZero() || now.Sub(player.moveWindowStart) >= time.Second {
		player.moveWindowStart = now
		player.moveCountInWindow = 0
	}
	if player.moveCountInWindow >= contracts.ClientMoveMaxHz {
		return contracts.PlayerStateSnapshot{}, ErrMoveRateLimited
	}
	player.moveCountInWindow++
	player.lastMoveAt = now

	player.snapshot.X = clampFloat(move.X, 0, float64(r.layout.GridWidth))
	player.snapshot.Y = clampFloat(move.Y, 0, MaxAvatarHeightY)
	player.snapshot.Z = clampFloat(move.Z, 0, float64(r.layout.GridDepth))
	player.snapshot.RotY = normalizeAngleRad(move.RotY)
	r.dirty = true

	return clonePlayerSnapshot(player.snapshot), nil
}

// OccupySeat gán ghế độc quyền trong RAM (tiền đề cho khóa 2 lớp RAM + Redis ở M3).
func (r *RoomState) OccupySeat(userID, seatID string) error {
	trimmedUser := strings.TrimSpace(userID)
	trimmedSeat := strings.TrimSpace(seatID)

	r.mu.Lock()
	defer r.mu.Unlock()

	player, inRoom := r.players[trimmedUser]
	if !inRoom {
		return ErrPlayerNotInRoom
	}
	if _, valid := r.validSeats[trimmedSeat]; !valid {
		return ErrSeatNotFound
	}
	if owner, taken := r.seatOwners[trimmedSeat]; taken && owner != trimmedUser {
		return ErrSeatTaken
	}

	// Đảm bảo quy tắc 1 người - 1 ghế: tự nhả ghế cũ nếu chuyển sang ghế mới
	if player.snapshot.OccupiedSeatID != nil && *player.snapshot.OccupiedSeatID != trimmedSeat {
		oldSeat := *player.snapshot.OccupiedSeatID
		if r.seatOwners[oldSeat] == trimmedUser {
			delete(r.seatOwners, oldSeat)
		}
	}

	r.seatOwners[trimmedSeat] = trimmedUser
	player.snapshot.OccupiedSeatID = copyStringPtr(&trimmedSeat)
	r.dirty = true
	return nil
}

// ReleaseSeat giải phóng ghế đang ngồi của người chơi.
func (r *RoomState) ReleaseSeat(userID, seatID string) error {
	trimmedUser := strings.TrimSpace(userID)
	trimmedSeat := strings.TrimSpace(seatID)

	r.mu.Lock()
	defer r.mu.Unlock()

	owner, taken := r.seatOwners[trimmedSeat]
	if !taken || owner != trimmedUser {
		return ErrNotSeatOwner
	}
	delete(r.seatOwners, trimmedSeat)
	if player, ok := r.players[trimmedUser]; ok {
		player.snapshot.OccupiedSeatID = nil
	}
	r.dirty = true
	return nil
}

// CollectTickSnapshot gom trạng thái toàn phòng phục vụ vòng lặp broadcast STATE_TICK 20Hz.
// Nếu phòng trống hoặc chưa có thay đổi kể từ tick trước (khi force=false), trả về false để tiết kiệm băng thông.
func (r *RoomState) CollectTickSnapshot(now time.Time, force bool) (*TickSnapshot, bool) {
	r.mu.Lock()
	defer r.mu.Unlock()

	if len(r.players) == 0 {
		r.dirty = false
		return nil, false
	}
	if !r.dirty && !force {
		return nil, false
	}

	r.tickSeq++
	r.dirty = false
	return &TickSnapshot{
		CafeID:     r.CafeID,
		ServerTime: now.UnixMilli(),
		TickSeq:    r.tickSeq,
		Players:    r.snapshotPlayersLocked(),
	}, true
}

func (r *RoomState) PlayerCount() int {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return len(r.players)
}

func (r *RoomState) GetPlayer(userID string) (contracts.PlayerStateSnapshot, bool) {
	r.mu.RLock()
	defer r.mu.RUnlock()
	p, ok := r.players[strings.TrimSpace(userID)]
	if !ok {
		return contracts.PlayerStateSnapshot{}, false
	}
	return clonePlayerSnapshot(p.snapshot), true
}

func (r *RoomState) Layout() contracts.CafeLayoutV1 {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return cloneLayout(&r.layout)
}

func (r *RoomState) Stats() RoomStats {
	r.mu.RLock()
	defer r.mu.RUnlock()
	return RoomStats{
		CafeID:        r.CafeID,
		LayoutVersion: r.layoutVersion,
		OnlinePlayers: len(r.players),
		MaxCapacity:   MaxRoomCapacity,
		TotalSeats:    len(r.validSeats),
		OccupiedSeats: len(r.seatOwners),
	}
}

func (r *RoomState) snapshotPlayersLocked() []contracts.PlayerStateSnapshot {
	out := make([]contracts.PlayerStateSnapshot, 0, len(r.players))
	for _, p := range r.players {
		out = append(out, clonePlayerSnapshot(p.snapshot))
	}
	sort.Slice(out, func(i, j int) bool {
		return out[i].UserID < out[j].UserID
	})
	return out
}

func (r *RoomState) snapshotSeatOwnersLocked() map[string]string {
	out := make(map[string]string, len(r.seatOwners))
	for seatID, ownerID := range r.seatOwners {
		out[seatID] = ownerID
	}
	return out
}

// RoomManager quản lý tập trung toàn bộ các phòng tiệm Net đang hoạt động trên Game Service.
type RoomManager struct {
	mu            sync.RWMutex
	defaultLayout contracts.CafeLayoutV1
	layoutSource  string
	rooms         map[string]*RoomState
}

// NewRoomManager tạo bộ quản lý đa phòng với mặt bằng mẫu mặc định.
func NewRoomManager(defaultLayout *contracts.CafeLayoutV1, layoutSource string) *RoomManager {
	if defaultLayout == nil {
		defaultLayout = MustLoadEmbeddedDefaultLayout()
		if layoutSource == "" {
			layoutSource = "embedded:default-cafe-layout.json"
		}
	}
	return &RoomManager{
		defaultLayout: cloneLayout(defaultLayout),
		layoutSource:  layoutSource,
		rooms:         make(map[string]*RoomState),
	}
}

// NewRoomManagerFromPath nạp file Layout JSON mẫu từ đĩa (hoặc fallback an toàn) và khởi tạo RoomManager.
func NewRoomManagerFromPath(preferredPath string) (*RoomManager, error) {
	layout, source, err := LoadDefaultLayout(preferredPath)
	if err != nil {
		return nil, err
	}
	return NewRoomManager(layout, source), nil
}

func (m *RoomManager) DefaultLayoutSource() string {
	return m.layoutSource
}

// GetOrCreateRoom trả về phòng tương ứng với cafeID (khởi tạo mới từ Layout mẫu nếu chưa tồn tại).
func (m *RoomManager) GetOrCreateRoom(cafeID string) (*RoomState, error) {
	trimmed := strings.TrimSpace(cafeID)
	if trimmed == "" {
		return nil, ErrInvalidCafeID
	}

	m.mu.RLock()
	existing, ok := m.rooms[trimmed]
	m.mu.RUnlock()
	if ok {
		return existing, nil
	}

	m.mu.Lock()
	defer m.mu.Unlock()
	if existing, ok = m.rooms[trimmed]; ok {
		return existing, nil
	}

	created := NewRoomStateWithLayout(trimmed, &m.defaultLayout, InitialLayoutVer)
	m.rooms[trimmed] = created
	return created, nil
}

// GetRoom tra cứu phòng theo cafeID mà không tự tạo mới.
func (m *RoomManager) GetRoom(cafeID string) (*RoomState, bool) {
	m.mu.RLock()
	defer m.mu.RUnlock()
	r, ok := m.rooms[strings.TrimSpace(cafeID)]
	return r, ok
}

// ActiveRooms trả về danh sách các phòng hiện đang có ít nhất 1 người chơi để Tick Loop 20Hz quét.
func (m *RoomManager) ActiveRooms() []*RoomState {
	m.mu.RLock()
	candidates := make([]*RoomState, 0, len(m.rooms))
	for _, r := range m.rooms {
		candidates = append(candidates, r)
	}
	m.mu.RUnlock()

	active := make([]*RoomState, 0, len(candidates))
	for _, r := range candidates {
		if r.PlayerCount() > 0 {
			active = append(active, r)
		}
	}
	return active
}

// AllRoomStats trả về thống kê sĩ số của mọi phòng đã khởi tạo (sắp xếp theo cafeId).
func (m *RoomManager) AllRoomStats() []RoomStats {
	m.mu.RLock()
	rooms := make([]*RoomState, 0, len(m.rooms))
	for _, r := range m.rooms {
		rooms = append(rooms, r)
	}
	m.mu.RUnlock()

	stats := make([]RoomStats, 0, len(rooms))
	for _, r := range rooms {
		stats = append(stats, r.Stats())
	}
	sort.Slice(stats, func(i, j int) bool {
		return stats[i].CafeID < stats[j].CafeID
	})
	return stats
}

func cloneLayout(src *contracts.CafeLayoutV1) contracts.CafeLayoutV1 {
	copied := *src
	if len(src.Objects) > 0 {
		copied.Objects = make([]contracts.CafeLayoutObjectV1, len(src.Objects))
		copy(copied.Objects, src.Objects)
	}
	return copied
}

func clonePlayerSnapshot(src contracts.PlayerStateSnapshot) contracts.PlayerStateSnapshot {
	copied := src
	copied.OccupiedSeatID = copyStringPtr(src.OccupiedSeatID)
	return copied
}

func copyStringPtr(src *string) *string {
	if src == nil {
		return nil
	}
	val := *src
	return &val
}

func isFinite(v float64) bool {
	return !math.IsNaN(v) && !math.IsInf(v, 0)
}

func clampFloat(v, minVal, maxVal float64) float64 {
	if v < minVal {
		return minVal
	}
	if v > maxVal {
		return maxVal
	}
	return v
}

func normalizeAngleRad(rad float64) float64 {
	const twoPi = 2 * math.Pi
	mod := math.Mod(rad, twoPi)
	if mod > math.Pi {
		mod -= twoPi
	} else if mod < -math.Pi {
		mod += twoPi
	}
	return mod
}

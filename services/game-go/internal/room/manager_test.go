package room

import (
	"errors"
	"fmt"
	"math"
	"path/filepath"
	"reflect"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
)

func TestLoadDefaultLayout_SyncWithMonorepoContractAndEmbeddedFallback(t *testing.T) {
	contractPath := filepath.Join("..", "..", "..", "..", "packages", "contracts", "layout", "default-cafe-layout.json")
	fileLayout, err := LoadLayoutFromFile(contractPath)
	if err != nil {
		t.Fatalf("failed loading monorepo default-cafe-layout.json: %v", err)
	}

	embeddedLayout := MustLoadEmbeddedDefaultLayout()
	if !reflect.DeepEqual(fileLayout, embeddedLayout) {
		t.Fatalf("embedded default layout drifted from packages/contracts/layout/default-cafe-layout.json")
	}

	if embeddedLayout.GridWidth != 20 || embeddedLayout.GridDepth != 15 {
		t.Errorf("expected grid 20x15, got %dx%d", embeddedLayout.GridWidth, embeddedLayout.GridDepth)
	}
	if len(embeddedLayout.ExtractSeatSet()) != 12 {
		t.Errorf("expected 12 seats, got %d", len(embeddedLayout.ExtractSeatSet()))
	}

	// Khi truyền đường dẫn không tồn tại và chạy ở thư mục tạm, loader vẫn trả về layout chuẩn không lỗi
	loaded, source, err := LoadDefaultLayout("non-existent-custom-layout.json")
	if err != nil {
		t.Fatalf("expected LoadDefaultLayout to succeed via discovery/fallback, got %v", err)
	}
	if loaded.SpawnPoint.GridX != 10 || loaded.SpawnPoint.GridZ != 13 || source == "" {
		t.Errorf("unexpected loaded layout spawn=%+v source=%q", loaded.SpawnPoint, source)
	}
}

func TestRoomState_JoinSpawnCapacity100AndLeave(t *testing.T) {
	now := time.Date(2026, 12, 30, 12, 0, 0, 0, time.UTC)
	rm := NewRoomState("cafe-cyber-01")

	// 1. Người chơi đầu tiên xuất hiện đúng tọa độ spawnPoint (10, 0, 13)
	firstRes, err := rm.Join(contracts.JwtClaims{
		Sub:      "user-001",
		Username: "hoangpha",
		Role:     "PLAYER",
		AvatarID: "avatar_cyber_01",
	}, now)
	if err != nil {
		t.Fatalf("first player join failed: %v", err)
	}
	if firstRes.Self.X != 10 || firstRes.Self.Y != 0 || firstRes.Self.Z != 13 {
		t.Errorf("expected spawn at (10, 0, 13), got (%.1f, %.1f, %.1f)", firstRes.Self.X, firstRes.Self.Y, firstRes.Self.Z)
	}
	if firstRes.Reconnected {
		t.Errorf("expected Reconnected=false on initial join")
	}

	// 2. Cùng user gọi Join lần nữa -> idempotent reconnect, không tăng sĩ số
	rejoinRes, err := rm.Join(contracts.JwtClaims{
		Sub:      "user-001",
		Username: "hoangpha",
		Role:     "PLAYER",
	}, now)
	if err != nil || !rejoinRes.Reconnected || rm.PlayerCount() != 1 {
		t.Fatalf("expected idempotent rejoin with count=1, got err=%v reconnected=%v count=%d",
			err, rejoinRes.Reconnected, rm.PlayerCount())
	}

	// 3. Lấp đầy tới đúng 100 người chơi
	for i := 2; i <= MaxRoomCapacity; i++ {
		_, err := rm.Join(contracts.JwtClaims{
			Sub:      fmt.Sprintf("user-%03d", i),
			Username: fmt.Sprintf("player_%03d", i),
			Role:     "PLAYER",
		}, now)
		if err != nil {
			t.Fatalf("expected player %d to join, got error: %v", i, err)
		}
	}
	if rm.PlayerCount() != MaxRoomCapacity {
		t.Fatalf("expected %d players, got %d", MaxRoomCapacity, rm.PlayerCount())
	}

	// 4. Người thứ 101 bị chặn với lỗi ROOM_FULL
	_, err = rm.Join(contracts.JwtClaims{
		Sub:      "user-101",
		Username: "overflow_player",
		Role:     "PLAYER",
	}, now)
	if !errors.Is(err, ErrRoomFull) {
		t.Fatalf("expected ErrRoomFull for 101st player, got %v", err)
	}

	// 5. Một người rời phòng -> người thứ 101 vào được ngay
	_, existed := rm.Leave("user-050")
	if !existed || rm.PlayerCount() != 99 {
		t.Fatalf("expected leave to free 1 slot (99), got existed=%v count=%d", existed, rm.PlayerCount())
	}
	if _, err := rm.Join(contracts.JwtClaims{
		Sub:      "user-101",
		Username: "overflow_player",
		Role:     "PLAYER",
	}, now); err != nil {
		t.Fatalf("expected 101st player to join after slot freed, got %v", err)
	}
}

func TestRoomState_Concurrent150GoroutinesJoinContention(t *testing.T) {
	now := time.Now().UTC()
	rm := NewRoomState("cafe-stress-100")

	const totalAttempts = 150
	var joinedCount atomic.Int32
	var fullCount atomic.Int32
	var wg sync.WaitGroup

	startGate := make(chan struct{})
	for i := 1; i <= totalAttempts; i++ {
		wg.Add(1)
		go func(idx int) {
			defer wg.Done()
			<-startGate
			_, err := rm.Join(contracts.JwtClaims{
				Sub:      fmt.Sprintf("bot-%03d", idx),
				Username: fmt.Sprintf("bot_%03d", idx),
				Role:     "PLAYER",
			}, now)
			if err == nil {
				joinedCount.Add(1)
			} else if errors.Is(err, ErrRoomFull) {
				fullCount.Add(1)
			} else {
				t.Errorf("unexpected error on bot %d: %v", idx, err)
			}
		}(i)
	}

	close(startGate)
	wg.Wait()

	if joinedCount.Load() != 100 || fullCount.Load() != 50 || rm.PlayerCount() != 100 {
		t.Fatalf("expected 100 joined & 50 ROOM_FULL, got joined=%d full=%d count=%d",
			joinedCount.Load(), fullCount.Load(), rm.PlayerCount())
	}
}

func TestRoomState_UpdateMoveClampingValidationAnd15HzRateLimit(t *testing.T) {
	baseTime := time.Date(2026, 12, 30, 12, 30, 0, 0, time.UTC)
	rm := NewRoomState("cafe-move-01")

	// Chưa vào phòng mà gửi MOVE -> từ chối
	if _, err := rm.UpdateMove("ghost-user", MoveInput{X: 5, Z: 5}, baseTime); !errors.Is(err, ErrPlayerNotInRoom) {
		t.Fatalf("expected ErrPlayerNotInRoom, got %v", err)
	}

	_, _ = rm.Join(contracts.JwtClaims{Sub: "u-01", Username: "pha", Role: "PLAYER"}, baseTime)

	// Chặn tọa độ NaN / Inf
	if _, err := rm.UpdateMove("u-01", MoveInput{X: math.NaN(), Z: 5}, baseTime); !errors.Is(err, ErrInvalidCoordinates) {
		t.Fatalf("expected ErrInvalidCoordinates for NaN, got %v", err)
	}
	if _, err := rm.UpdateMove("u-01", MoveInput{X: 5, Z: math.Inf(1)}, baseTime); !errors.Is(err, ErrInvalidCoordinates) {
		t.Fatalf("expected ErrInvalidCoordinates for Inf, got %v", err)
	}

	// Kẹp biên tường tiệm (0..20, 0..5, 0..15)
	snap, err := rm.UpdateMove("u-01", MoveInput{X: -4.2, Y: 12.0, Z: 99.5, RotY: math.Pi / 2}, baseTime)
	if err != nil {
		t.Fatalf("expected clamped move to succeed, got %v", err)
	}
	if snap.X != 0 || snap.Y != MaxAvatarHeightY || snap.Z != 15 {
		t.Errorf("expected clamped coordinates (0, %.1f, 15), got (%.1f, %.1f, %.1f)",
			MaxAvatarHeightY, snap.X, snap.Y, snap.Z)
	}

	// Đã gửi 1 gói ở baseTime; gửi tiếp 14 gói nữa trong cùng cửa sổ 1 giây -> đủ 15Hz
	for i := 2; i <= contracts.ClientMoveMaxHz; i++ {
		_, err := rm.UpdateMove("u-01", MoveInput{
			X: float64(i),
			Z: 5,
		}, baseTime.Add(time.Duration(i*20)*time.Millisecond))
		if err != nil {
			t.Fatalf("move #%d within 15Hz window should succeed, got %v", i, err)
		}
	}

	// Gói thứ 16 trong cùng 1 giây -> bị chặn RATE_LIMITED
	if _, err := rm.UpdateMove("u-01", MoveInput{X: 8, Z: 8}, baseTime.Add(500*time.Millisecond)); !errors.Is(err, ErrMoveRateLimited) {
		t.Fatalf("expected ErrMoveRateLimited on 16th move in 1s, got %v", err)
	}

	// Qua giây tiếp theo -> cửa sổ reset, di chuyển bình thường trở lại
	if _, err := rm.UpdateMove("u-01", MoveInput{X: 8, Z: 8}, baseTime.Add(1001*time.Millisecond)); err != nil {
		t.Fatalf("expected move after 1s window reset to succeed, got %v", err)
	}
}

func TestRoomManager_MultiCafeStatsSeatsAndTickSnapshot(t *testing.T) {
	now := time.Now().UTC()
	mgr, err := NewRoomManagerFromPath("")
	if err != nil {
		t.Fatalf("NewRoomManagerFromPath failed: %v", err)
	}

	if _, err := mgr.GetOrCreateRoom("   "); !errors.Is(err, ErrInvalidCafeID) {
		t.Fatalf("expected ErrInvalidCafeID on empty cafeId, got %v", err)
	}

	roomA, _ := mgr.GetOrCreateRoom("cafe-a")
	roomB, _ := mgr.GetOrCreateRoom("cafe-b")

	_, _ = roomA.Join(contracts.JwtClaims{Sub: "u-1", Username: "pha", Role: "PLAYER"}, now)
	_, _ = roomA.Join(contracts.JwtClaims{Sub: "u-2", Username: "anh", Role: "PLAYER"}, now)
	_ = roomA.OccupySeat("u-1", "seat-01")

	// Ghế không tồn tại & ghế đã có người ngồi
	if err := roomA.OccupySeat("u-2", "seat-99"); !errors.Is(err, ErrSeatNotFound) {
		t.Fatalf("expected ErrSeatNotFound, got %v", err)
	}
	if err := roomA.OccupySeat("u-2", "seat-01"); !errors.Is(err, ErrSeatTaken) {
		t.Fatalf("expected ErrSeatTaken, got %v", err)
	}

	// Kiểm tra TickSnapshot chỉ phát khi có thay đổi (dirty)
	tick1, ok := roomA.CollectTickSnapshot(now, false)
	if !ok || tick1.TickSeq != 1 || len(tick1.Players) != 2 {
		t.Fatalf("expected dirty tickSeq=1 with 2 players, got ok=%v tick=%+v", ok, tick1)
	}
	if _, ok := roomA.CollectTickSnapshot(now, false); ok {
		t.Fatalf("expected no tick snapshot when room is clean and force=false")
	}

	// Room B đang trống (0 người) -> ActiveRooms chỉ trả về Room A
	if len(mgr.ActiveRooms()) != 1 || mgr.ActiveRooms()[0].CafeID != "cafe-a" {
		t.Errorf("expected only cafe-a in ActiveRooms")
	}

	// Khi u-1 rời phòng, ghế seat-01 tự động được giải phóng
	released, _ := roomA.Leave("u-1")
	if released == nil || *released != "seat-01" {
		t.Errorf("expected seat-01 auto-released on Leave, got %v", released)
	}

	_ = roomB
	allStats := mgr.AllRoomStats()
	if len(allStats) != 2 || allStats[0].CafeID != "cafe-a" || allStats[0].OnlinePlayers != 1 || allStats[0].OccupiedSeats != 0 || allStats[0].TotalSeats != 12 {
		t.Errorf("unexpected AllRoomStats: %+v", allStats)
	}
}

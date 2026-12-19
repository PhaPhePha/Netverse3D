package contracts

import (
	"bytes"
	"encoding/json"
	"fmt"
	"regexp"
)

const (
	LayoutSchemaVersionV1 = 1
	MinGridDimension      = 8
	MaxGridDimension      = 40
	MaxLayoutObjects      = 250
	MinObjectFootprint    = 1
	MaxObjectFootprint    = 6
)

var (
	validInstanceIDPattern = regexp.MustCompile(`^[a-zA-Z0-9_-]{2,64}$`)
	validAssetKeyPattern   = regexp.MustCompile(`^[a-z0-9_.-]{2,64}$`)
	validSeatIDPattern     = regexp.MustCompile(`^seat-[a-zA-Z0-9_-]{1,48}$`)
)

type GridPoint struct {
	GridX int `json:"gridX"`
	GridZ int `json:"gridZ"`
}

type CafeLayoutObjectV1 struct {
	InstanceID  string `json:"instanceId"`
	AssetKey    string `json:"assetKey"`
	Category    string `json:"category"`
	SeatID      string `json:"seatId,omitempty"`
	GridX       int    `json:"gridX"`
	GridZ       int    `json:"gridZ"`
	RotationDeg int    `json:"rotationDeg"`
	FootprintW  int    `json:"footprintW"`
	FootprintD  int    `json:"footprintD"`
}

type CafeLayoutV1 struct {
	SchemaVersion int                  `json:"schemaVersion"`
	LayoutName    string               `json:"layoutName,omitempty"`
	ThemeKey      string               `json:"themeKey,omitempty"`
	GridWidth     int                  `json:"gridWidth"`
	GridDepth     int                  `json:"gridDepth"`
	SpawnPoint    GridPoint            `json:"spawnPoint"`
	Objects       []CafeLayoutObjectV1 `json:"objects"`
}

// EffectiveFootprint hoán đổi chiều rộng/sâu khi vật thể xoay góc 90 hoặc 270 độ.
func (o CafeLayoutObjectV1) EffectiveFootprint() (effW, effD int) {
	if o.RotationDeg == 90 || o.RotationDeg == 270 {
		return o.FootprintD, o.FootprintW
	}
	return o.FootprintW, o.FootprintD
}

// ExtractSeatSet trích xuất tập hợp các seatId hợp lệ từ mặt bằng để Game Service kiểm tra khóa ghế O(1).
func (l *CafeLayoutV1) ExtractSeatSet() map[string]CafeLayoutObjectV1 {
	seats := make(map[string]CafeLayoutObjectV1)
	for _, obj := range l.Objects {
		if obj.Category == "PC_STATION" && obj.SeatID != "" {
			seats[obj.SeatID] = obj
		}
	}
	return seats
}

// ParseAndValidateLayout giải mã nghiêm ngặt (chặn unknown fields) và kiểm tra toàn bộ ràng buộc Layout Schema v1.
func ParseAndValidateLayout(rawJSON []byte) (*CafeLayoutV1, error) {
	dec := json.NewDecoder(bytes.NewReader(rawJSON))
	dec.DisallowUnknownFields()

	var layout CafeLayoutV1
	if err := dec.Decode(&layout); err != nil {
		return nil, fmt.Errorf("LAYOUT_JSON_DECODE_ERROR: %w", err)
	}

	if err := ValidateLayout(&layout); err != nil {
		return nil, err
	}
	return &layout, nil
}

// ValidateLayout kiểm tra biên lưới, góc xoay, định dạng ID, chống đè ô lưới và chống chặn điểm spawn.
func ValidateLayout(l *CafeLayoutV1) error {
	if l.SchemaVersion != LayoutSchemaVersionV1 {
		return fmt.Errorf("UNSUPPORTED_SCHEMA_VERSION: expected %d, got %d", LayoutSchemaVersionV1, l.SchemaVersion)
	}
	if l.GridWidth < MinGridDimension || l.GridWidth > MaxGridDimension ||
		l.GridDepth < MinGridDimension || l.GridDepth > MaxGridDimension {
		return fmt.Errorf("INVALID_GRID_DIMENSIONS: %dx%d outside [%d..%d]", l.GridWidth, l.GridDepth, MinGridDimension, MaxGridDimension)
	}
	if l.SpawnPoint.GridX < 0 || l.SpawnPoint.GridX >= l.GridWidth ||
		l.SpawnPoint.GridZ < 0 || l.SpawnPoint.GridZ >= l.GridDepth {
		return fmt.Errorf("SPAWN_OUT_OF_BOUNDS: (%d,%d)", l.SpawnPoint.GridX, l.SpawnPoint.GridZ)
	}
	if len(l.Objects) == 0 || len(l.Objects) > MaxLayoutObjects {
		return fmt.Errorf("INVALID_OBJECT_COUNT: %d (allowed 1..%d)", len(l.Objects), MaxLayoutObjects)
	}

	seenInstances := make(map[string]struct{}, len(l.Objects))
	seenSeats := make(map[string]struct{})
	occupiedCells := make(map[[2]int]string)

	for _, obj := range l.Objects {
		if !validInstanceIDPattern.MatchString(obj.InstanceID) {
			return fmt.Errorf("INVALID_INSTANCE_ID: %q", obj.InstanceID)
		}
		if _, dup := seenInstances[obj.InstanceID]; dup {
			return fmt.Errorf("DUPLICATE_INSTANCE_ID: %s", obj.InstanceID)
		}
		seenInstances[obj.InstanceID] = struct{}{}

		if !validAssetKeyPattern.MatchString(obj.AssetKey) {
			return fmt.Errorf("INVALID_ASSET_KEY: %q on %s", obj.AssetKey, obj.InstanceID)
		}

		switch obj.Category {
		case "PC_STATION", "FURNITURE", "COUNTER", "FOOD_DRINK", "DECOR":
		default:
			return fmt.Errorf("INVALID_CATEGORY: %q on %s", obj.Category, obj.InstanceID)
		}

		if obj.Category == "PC_STATION" {
			if !validSeatIDPattern.MatchString(obj.SeatID) {
				return fmt.Errorf("INVALID_OR_MISSING_SEAT_ID: %q on PC_STATION %s", obj.SeatID, obj.InstanceID)
			}
			if _, dup := seenSeats[obj.SeatID]; dup {
				return fmt.Errorf("DUPLICATE_SEAT_ID: %s", obj.SeatID)
			}
			seenSeats[obj.SeatID] = struct{}{}
		} else if obj.SeatID != "" {
			return fmt.Errorf("UNEXPECTED_SEAT_ID: non-PC_STATION %s cannot define seatId", obj.InstanceID)
		}

		switch obj.RotationDeg {
		case 0, 90, 180, 270:
		default:
			return fmt.Errorf("INVALID_ROTATION_DEG: %d on %s", obj.RotationDeg, obj.InstanceID)
		}

		if obj.FootprintW < MinObjectFootprint || obj.FootprintW > MaxObjectFootprint ||
			obj.FootprintD < MinObjectFootprint || obj.FootprintD > MaxObjectFootprint {
			return fmt.Errorf("INVALID_FOOTPRINT: %dx%d on %s", obj.FootprintW, obj.FootprintD, obj.InstanceID)
		}

		effW, effD := obj.EffectiveFootprint()
		if obj.GridX < 0 || obj.GridZ < 0 || obj.GridX+effW > l.GridWidth || obj.GridZ+effD > l.GridDepth {
			return fmt.Errorf("OBJECT_OUT_OF_BOUNDS: %s at (%d,%d) effSize %dx%d exceeds %dx%d",
				obj.InstanceID, obj.GridX, obj.GridZ, effW, effD, l.GridWidth, l.GridDepth)
		}

		for dx := 0; dx < effW; dx++ {
			for dz := 0; dz < effD; dz++ {
				cell := [2]int{obj.GridX + dx, obj.GridZ + dz}
				if cell[0] == l.SpawnPoint.GridX && cell[1] == l.SpawnPoint.GridZ {
					return fmt.Errorf("SPAWN_BLOCKED: %s overlaps spawnPoint (%d,%d)", obj.InstanceID, cell[0], cell[1])
				}
				if prev, exists := occupiedCells[cell]; exists {
					return fmt.Errorf("CELL_OVERLAP: %s overlaps %s at (%d,%d)", obj.InstanceID, prev, cell[0], cell[1])
				}
				occupiedCells[cell] = obj.InstanceID
			}
		}
	}

	return nil
}

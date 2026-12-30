package room

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
)

// embeddedDefaultCafeLayoutJSON là bản sao chuẩn của `packages/contracts/layout/default-cafe-layout.json` (12 máy),
// đảm bảo binary chạy độc lập trong container Alpine vẫn nạp được mặt bằng mẫu khi không mount toàn bộ monorepo.
const embeddedDefaultCafeLayoutJSON = `{
  "schemaVersion": 1,
  "layoutName": "Netverse Cyber Cafe Mẫu 12 Máy",
  "themeKey": "cyber_neon_v1",
  "gridWidth": 20,
  "gridDepth": 15,
  "spawnPoint": { "gridX": 10, "gridZ": 13 },
  "objects": [
    { "instanceId": "counter-01", "assetKey": "cashier_counter_v1", "category": "COUNTER", "gridX": 2, "gridZ": 12, "rotationDeg": 0, "footprintW": 3, "footprintD": 1 },
    { "instanceId": "fridge-01", "assetKey": "drink_fridge_v1", "category": "FOOD_DRINK", "gridX": 6, "gridZ": 12, "rotationDeg": 0, "footprintW": 1, "footprintD": 1 },
    { "instanceId": "snack-01", "assetKey": "snack_shelf_v1", "category": "FOOD_DRINK", "gridX": 7, "gridZ": 12, "rotationDeg": 0, "footprintW": 1, "footprintD": 1 },
    { "instanceId": "sofa-01", "assetKey": "lounge_sofa_v1", "category": "FURNITURE", "gridX": 15, "gridZ": 12, "rotationDeg": 180, "footprintW": 3, "footprintD": 1 },
    { "instanceId": "plant-01", "assetKey": "neon_plant_pot_v1", "category": "DECOR", "gridX": 1, "gridZ": 1, "rotationDeg": 0, "footprintW": 1, "footprintD": 1 },
    { "instanceId": "plant-02", "assetKey": "neon_plant_pot_v1", "category": "DECOR", "gridX": 18, "gridZ": 1, "rotationDeg": 0, "footprintW": 1, "footprintD": 1 },
    { "instanceId": "pc-01", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-01", "gridX": 3, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-02", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-02", "gridX": 6, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-03", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-03", "gridX": 9, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-04", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-04", "gridX": 12, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-05", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-05", "gridX": 15, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-06", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-06", "gridX": 3, "gridZ": 6, "rotationDeg": 180, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-07", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-07", "gridX": 6, "gridZ": 6, "rotationDeg": 180, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-08", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-08", "gridX": 9, "gridZ": 6, "rotationDeg": 180, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-09", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-09", "gridX": 12, "gridZ": 6, "rotationDeg": 180, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-10", "assetKey": "gaming_pc_desk_v1", "category": "PC_STATION", "seatId": "seat-10", "gridX": 15, "gridZ": 6, "rotationDeg": 180, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-11", "assetKey": "vip_pc_pod_v1", "category": "PC_STATION", "seatId": "seat-11", "gridX": 3, "gridZ": 9, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
    { "instanceId": "pc-12", "assetKey": "vip_pc_pod_v1", "category": "PC_STATION", "seatId": "seat-12", "gridX": 15, "gridZ": 9, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 }
  ]
}`

// LoadLayoutFromFile đọc và kiểm tra tính hợp lệ nghiêm ngặt của một file mặt bằng JSON cụ thể.
func LoadLayoutFromFile(path string) (*contracts.CafeLayoutV1, error) {
	trimmed := strings.TrimSpace(path)
	if trimmed == "" {
		return nil, fmt.Errorf("LAYOUT_PATH_EMPTY: layout file path must not be empty")
	}

	raw, err := os.ReadFile(filepath.Clean(trimmed))
	if err != nil {
		return nil, fmt.Errorf("LAYOUT_READ_ERROR: %w", err)
	}
	return contracts.ParseAndValidateLayout(raw)
}

// LoadDefaultLayout ưu tiên đọc mặt bằng mẫu từ đường dẫn cấu hình hoặc cây thư mục monorepo;
// nếu chạy dưới dạng binary đóng gói không kèm thư mục packages/contracts thì dùng bản nhúng chuẩn v1.
func LoadDefaultLayout(preferredPath string) (*contracts.CafeLayoutV1, string, error) {
	candidates := make([]string, 0, 4)
	if strings.TrimSpace(preferredPath) != "" {
		candidates = append(candidates, strings.TrimSpace(preferredPath))
	}
	candidates = append(candidates,
		filepath.Join("..", "..", "packages", "contracts", "layout", "default-cafe-layout.json"),
		filepath.Join("..", "..", "..", "..", "packages", "contracts", "layout", "default-cafe-layout.json"),
		filepath.Join("packages", "contracts", "layout", "default-cafe-layout.json"),
	)

	for _, candidate := range candidates {
		cleaned := filepath.Clean(candidate)
		raw, err := os.ReadFile(cleaned)
		if err != nil {
			continue
		}
		layout, parseErr := contracts.ParseAndValidateLayout(raw)
		if parseErr != nil {
			return nil, cleaned, parseErr
		}
		return layout, cleaned, nil
	}

	layout, err := contracts.ParseAndValidateLayout([]byte(embeddedDefaultCafeLayoutJSON))
	if err != nil {
		return nil, "embedded:default-cafe-layout.json", err
	}
	return layout, "embedded:default-cafe-layout.json", nil
}

// MustLoadEmbeddedDefaultLayout trả về mặt bằng mẫu chuẩn v1 phục vụ khởi tạo nhanh và Unit Test.
func MustLoadEmbeddedDefaultLayout() *contracts.CafeLayoutV1 {
	layout, err := contracts.ParseAndValidateLayout([]byte(embeddedDefaultCafeLayoutJSON))
	if err != nil {
		panic(fmt.Sprintf("invalid embedded default layout contract: %v", err))
	}
	return layout
}

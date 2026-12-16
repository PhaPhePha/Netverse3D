package contracts_test

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/PhaPhePha/Netverse3D/services/game-go/internal/contracts"
)

func TestDefaultCafeLayoutContractValid(t *testing.T) {
	layoutPath := filepath.Join("..", "..", "..", "..", "packages", "contracts", "layout", "default-cafe-layout.json")
	raw, err := os.ReadFile(layoutPath)
	if err != nil {
		t.Fatalf("failed to read default-cafe-layout.json: %v", err)
	}

	layout, err := contracts.ParseAndValidateLayout(raw)
	if err != nil {
		t.Fatalf("default-cafe-layout.json failed contract validation: %v", err)
	}

	seats := layout.ExtractSeatSet()
	if len(seats) != 12 {
		t.Fatalf("expected 12 PC_STATION seats in default layout, got %d", len(seats))
	}
	if _, ok := seats["seat-01"]; !ok {
		t.Fatalf("expected seat-01 to exist in default layout")
	}
}

func TestValidateLayoutRejectsOverlapAndMissingSeatID(t *testing.T) {
	overlappingJSON := []byte(`{
		"schemaVersion": 1,
		"gridWidth": 10,
		"gridDepth": 10,
		"spawnPoint": { "gridX": 5, "gridZ": 9 },
		"objects": [
			{ "instanceId": "pc-01", "assetKey": "pc_v1", "category": "PC_STATION", "seatId": "seat-01", "gridX": 2, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 },
			{ "instanceId": "pc-02", "assetKey": "pc_v1", "category": "PC_STATION", "seatId": "seat-02", "gridX": 3, "gridZ": 3, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 }
		]
	}`)

	_, err := contracts.ParseAndValidateLayout(overlappingJSON)
	if err == nil || !strings.Contains(err.Error(), "CELL_OVERLAP") {
		t.Fatalf("expected CELL_OVERLAP error, got: %v", err)
	}

	missingSeatJSON := []byte(`{
		"schemaVersion": 1,
		"gridWidth": 10,
		"gridDepth": 10,
		"spawnPoint": { "gridX": 5, "gridZ": 9 },
		"objects": [
			{ "instanceId": "pc-01", "assetKey": "pc_v1", "category": "PC_STATION", "gridX": 2, "gridZ": 2, "rotationDeg": 0, "footprintW": 2, "footprintD": 2 }
		]
	}`)

	_, err = contracts.ParseAndValidateLayout(missingSeatJSON)
	if err == nil || !strings.Contains(err.Error(), "INVALID_OR_MISSING_SEAT_ID") {
		t.Fatalf("expected INVALID_OR_MISSING_SEAT_ID error, got: %v", err)
	}
}

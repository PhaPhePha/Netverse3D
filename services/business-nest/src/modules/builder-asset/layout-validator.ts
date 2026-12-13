/**
 * Thuật toán Server-side Grid Layout Validator
 * Phụ trách: Lê Hoàng Anh (Module 2)
 * Nhiệm vụ: Kiểm tra biên mặt bằng, chống đặt vật thể đè tọa độ nhau và chống trùng seatId trước khi Publish.
 */

export interface GridObjectInput {
  instanceId: string;
  assetKey: string;
  category: 'PC_STATION' | 'FURNITURE' | 'COUNTER' | 'FOOD_DRINK' | 'DECOR';
  seatId?: string;
  gridX: number;
  gridZ: number;
  rotationDeg: 0 | 90 | 180 | 270;
  footprintW: number;
  footprintD: number;
}

export class CafeLayoutInput {
  schemaVersion!: 1;
  gridWidth!: number;
  gridDepth!: number;
  spawnPoint!: { gridX: number; gridZ: number };
  objects!: GridObjectInput[];
}

export function validateCafeGridLayout(layout: CafeLayoutInput): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const occupiedCells = new Map<string, string>();
  const seatIds = new Set<string>();

  if (
    layout.spawnPoint.gridX < 0 ||
    layout.spawnPoint.gridX >= layout.gridWidth ||
    layout.spawnPoint.gridZ < 0 ||
    layout.spawnPoint.gridZ >= layout.gridDepth
  ) {
    errors.push('SPAWN_OUT_OF_BOUNDS: Điểm xuất hiện của người chơi nằm ngoài mặt bằng tiệm.');
  }

  for (const obj of layout.objects) {
    const rotated = obj.rotationDeg === 90 || obj.rotationDeg === 270;
    const w = rotated ? obj.footprintD : obj.footprintW;
    const d = rotated ? obj.footprintW : obj.footprintD;

    if (obj.gridX < 0 || obj.gridZ < 0 || obj.gridX + w > layout.gridWidth || obj.gridZ + d > layout.gridDepth) {
      errors.push(`OUT_OF_BOUNDS: Vật thể ${obj.instanceId} vượt ra ngoài tường tiệm.`);
      continue;
    }

    if (obj.category === 'PC_STATION') {
      if (!obj.seatId) {
        errors.push(`MISSING_SEAT_ID: Máy trạm ${obj.instanceId} thiếu mã ghế seatId.`);
      } else if (seatIds.has(obj.seatId)) {
        errors.push(`DUPLICATE_SEAT_ID: Mã ghế ${obj.seatId} bị trùng lặp.`);
      } else {
        seatIds.add(obj.seatId);
      }
    }

    for (let dx = 0; dx < w; dx++) {
      for (let dz = 0; dz < d; dz++) {
        const key = `${obj.gridX + dx}:${obj.gridZ + dz}`;
        const existing = occupiedCells.get(key);
        if (existing) {
          errors.push(`COLLISION_OVERLAP: Vật thể ${obj.instanceId} đè lên ${existing} tại ô (${key}).`);
        } else {
          occupiedCells.set(key, obj.instanceId);
        }
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

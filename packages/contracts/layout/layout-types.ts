/**
 * NETVERSE3D - CAFE LAYOUT TYPES & SPATIAL VALIDATION CONTRACT v1
 * Khớp 100% với `layout.schema.json` (v1).
 * Dùng chung cho 3D World Builder (Frontend) và Server-side Layout Validator (NestJS).
 */

export type LayoutObjectCategory =
  | 'PC_STATION'
  | 'FURNITURE'
  | 'COUNTER'
  | 'FOOD_DRINK'
  | 'DECOR';

export type LayoutRotationDeg = 0 | 90 | 180 | 270;

export interface GridPoint {
  gridX: number;
  gridZ: number;
}

export interface CafeLayoutObjectV1 {
  instanceId: string;
  assetKey: string;
  category: LayoutObjectCategory;
  /** Bắt buộc và duy nhất khi `category === 'PC_STATION'` (mẫu: `seat-01`) */
  seatId?: string;
  gridX: number;
  gridZ: number;
  rotationDeg: LayoutRotationDeg;
  footprintW: number;
  footprintD: number;
}

export interface CafeLayoutV1 {
  schemaVersion: 1;
  layoutName?: string;
  themeKey?: string;
  gridWidth: number;
  gridDepth: number;
  spawnPoint: GridPoint;
  objects: CafeLayoutObjectV1[];
}

export const LAYOUT_LIMITS_V1 = {
  SCHEMA_VERSION: 1,
  MIN_GRID_SIZE: 8,
  MAX_GRID_SIZE: 40,
  MAX_OBJECTS: 250,
  MIN_FOOTPRINT: 1,
  MAX_FOOTPRINT: 6,
} as const;

/**
 * Tính kích thước chiếm ô lưới thực tế theo góc xoay 90 độ.
 */
export function getEffectiveFootprint(
  footprintW: number,
  footprintD: number,
  rotationDeg: LayoutRotationDeg,
): { effW: number; effD: number } {
  if (rotationDeg === 90 || rotationDeg === 270) {
    return { effW: footprintD, effD: footprintW };
  }
  return { effW: footprintW, effD: footprintD };
}

/**
 * Kiểm tra toàn diện các ràng buộc hình học lưới 1m x 1m (biên, trùng ID, đè ô lưới, đè spawnPoint).
 * Trả về danh sách lỗi rỗng `[]` nếu mặt bằng hoàn toàn hợp lệ.
 */
export function validateCafeLayoutSpatial(layout: CafeLayoutV1): string[] {
  const errors: string[] = [];

  if (layout.schemaVersion !== 1) {
    errors.push(`UNSUPPORTED_SCHEMA_VERSION: expected 1, got ${String(layout.schemaVersion)}`);
  }
  if (
    layout.gridWidth < LAYOUT_LIMITS_V1.MIN_GRID_SIZE ||
    layout.gridWidth > LAYOUT_LIMITS_V1.MAX_GRID_SIZE ||
    layout.gridDepth < LAYOUT_LIMITS_V1.MIN_GRID_SIZE ||
    layout.gridDepth > LAYOUT_LIMITS_V1.MAX_GRID_SIZE
  ) {
    errors.push(`INVALID_GRID_DIMENSIONS: ${layout.gridWidth}x${layout.gridDepth} must be within 8..40`);
  }

  if (
    layout.spawnPoint.gridX < 0 ||
    layout.spawnPoint.gridX >= layout.gridWidth ||
    layout.spawnPoint.gridZ < 0 ||
    layout.spawnPoint.gridZ >= layout.gridDepth
  ) {
    errors.push(
      `SPAWN_OUT_OF_BOUNDS: (${layout.spawnPoint.gridX}, ${layout.spawnPoint.gridZ}) outside ${layout.gridWidth}x${layout.gridDepth}`,
    );
  }

  if (layout.objects.length === 0 || layout.objects.length > LAYOUT_LIMITS_V1.MAX_OBJECTS) {
    errors.push(`INVALID_OBJECT_COUNT: ${layout.objects.length} (allowed 1..${LAYOUT_LIMITS_V1.MAX_OBJECTS})`);
  }

  const seenInstanceIds = new Set<string>();
  const seenSeatIds = new Set<string>();
  const occupiedCells = new Map<string, string>(); // "x,z" -> instanceId

  for (const obj of layout.objects) {
    if (seenInstanceIds.has(obj.instanceId)) {
      errors.push(`DUPLICATE_INSTANCE_ID: ${obj.instanceId}`);
    }
    seenInstanceIds.add(obj.instanceId);

    if (obj.category === 'PC_STATION') {
      if (!obj.seatId || !/^seat-[a-zA-Z0-9_-]{1,48}$/.test(obj.seatId)) {
        errors.push(`INVALID_OR_MISSING_SEAT_ID: instance ${obj.instanceId} requires seat-*`);
      } else if (seenSeatIds.has(obj.seatId)) {
        errors.push(`DUPLICATE_SEAT_ID: ${obj.seatId}`);
      } else {
        seenSeatIds.add(obj.seatId);
      }
    } else if (obj.seatId !== undefined) {
      errors.push(`UNEXPECTED_SEAT_ID: non-PC_STATION ${obj.instanceId} cannot define seatId`);
    }

    const { effW, effD } = getEffectiveFootprint(obj.footprintW, obj.footprintD, obj.rotationDeg);
    if (
      obj.gridX < 0 ||
      obj.gridZ < 0 ||
      obj.gridX + effW > layout.gridWidth ||
      obj.gridZ + effD > layout.gridDepth
    ) {
      errors.push(
        `OBJECT_OUT_OF_BOUNDS: ${obj.instanceId} at (${obj.gridX},${obj.gridZ}) size ${effW}x${effD} exceeds ${layout.gridWidth}x${layout.gridDepth}`,
      );
      continue;
    }

    for (let dx = 0; dx < effW; dx++) {
      for (let dz = 0; dz < effD; dz++) {
        const cx = obj.gridX + dx;
        const cz = obj.gridZ + dz;
        if (cx === layout.spawnPoint.gridX && cz === layout.spawnPoint.gridZ) {
          errors.push(`SPAWN_BLOCKED: ${obj.instanceId} overlaps spawnPoint (${cx},${cz})`);
        }
        const cellKey = `${cx},${cz}`;
        const existingOwner = occupiedCells.get(cellKey);
        if (existingOwner) {
          errors.push(`CELL_OVERLAP: ${obj.instanceId} overlaps ${existingOwner} at (${cx},${cz})`);
        } else {
          occupiedCells.set(cellKey, obj.instanceId);
        }
      }
    }
  }

  return errors;
}

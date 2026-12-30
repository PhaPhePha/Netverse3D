import type { Vector3 } from 'three';
export const PLAYER_RADIUS = 0.3;

const DOOR_WIDTH = 2;
type StationData = {
    gridX: number,
    gridZ: number,
    footprintW: number,
    footprintD: number,
    rotationDeg: number,
};
export type StationBounds = {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
};

function clamp(
    value: number,
    min: number,
    max: number,
): number {
    return Math.max(min, Math.min(value, max));
}

export function resolveWallCollision(
    position: Vector3,
    gridWidth: number,
    gridDepth: number,
): void {
    position.x = clamp(
        position.x,
        PLAYER_RADIUS,
        gridWidth - PLAYER_RADIUS,
    );
    const doorCenterX = gridWidth /2;
    const halfDoorWidth = DOOR_WIDTH / 2;

    const distanceToDoorEdge = clamp(
        halfDoorWidth - Math.abs(position.x - doorCenterX),
        0,
        PLAYER_RADIUS,
    );
    const frontClearance = Math.sqrt(
        Math.max(
            0,
            PLAYER_RADIUS * PLAYER_RADIUS -
            distanceToDoorEdge * distanceToDoorEdge,
        ),
    );

    position.z = clamp(
        position.z,
        PLAYER_RADIUS,
        gridDepth - frontClearance,
    );
}

export function createStationBounds(
    station: StationData,
): StationBounds {
    const {
        gridX,
        gridZ,
        footprintW,
        footprintD,
        rotationDeg,
    } = station;

    const swapAxes =
    rotationDeg === 90 || rotationDeg === 270;

    const width = swapAxes
    ? footprintD
    : footprintW;

    const depth = swapAxes
        ? footprintW
        : footprintD;

    return {
        minX: gridX,
        maxX: gridX + width,
        minZ: gridZ,
        maxZ: gridZ + depth,
    };
}

export function collidesWithStation(
    position: Vector3,
    stationBounds: readonly StationBounds[],
): boolean {
    for(const bounds of stationBounds) {
        const closestX = clamp(
            position.x,
            bounds.minX,
            bounds.maxX,
        );

        const closestZ = clamp(
            position.z,
            bounds.minZ,
            bounds.maxZ,
        );

        const dx = position.x - closestX;
        const dz = position.z - closestZ;

        const distanceSquared = dx * dx + dz * dz;

        if(distanceSquared < PLAYER_RADIUS * PLAYER_RADIUS){
            return true;
        }
    }
    return false;
}
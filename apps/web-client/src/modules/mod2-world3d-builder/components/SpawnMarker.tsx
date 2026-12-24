import type { GridPoint } from '../../../../../../packages/contracts/layout/layout-types';

type SpawnMarkerProps = {
    spawnPoint: GridPoint;
};

export function SpawnMarker({
    spawnPoint,
}: SpawnMarkerProps) {
    return (
        <mesh position={[spawnPoint.gridX, 0.02, spawnPoint.gridZ]}>
            <cylinderGeometry args={[0.35, 0.35, 0.04, 32]} />
            <meshBasicMaterial color="#facc15" />
        </mesh>
    );
}
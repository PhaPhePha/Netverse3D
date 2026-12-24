import type { CafeLayoutObjectV1 } from '../../../../../../packages/contracts/layout/layout-types';

type Station = Pick<
    CafeLayoutObjectV1,
    | 'instanceId'
    | 'seatId'
    | 'assetKey'
    | 'gridX'
    | 'gridZ'
    | 'footprintW'
    | 'footprintD'
> & {
    rotationDeg: number;
};

type StationPlaceholdersProps = {
    stations: Station[];
};

export function StationPlaceholders({
    stations,
}: StationPlaceholdersProps) {
    return (
        <group>
            {stations.map((station) => {
                const {
                    gridX,
                    gridZ,
                    footprintW,
                    footprintD,
                    rotationDeg,
                } = station;

                const swapsAxes =
                rotationDeg === 90 || rotationDeg === 270;

                const effectiveWidth = swapsAxes
                ? footprintD
                : footprintW;

                const effectiveDepth = swapsAxes
                ? footprintW
                : footprintD;

                return (
                    <mesh
                        key={station.instanceId}
                        position={[
                            gridX + effectiveWidth / 2,
                            0.5,
                            gridZ + effectiveDepth / 2,
                        ]}
                        rotation={[0, rotationDeg*Math.PI / 180, 0]}
                    >
                        <boxGeometry args={[footprintW, 1, footprintD]} />
                        <meshStandardMaterial color = "#55c2ff" />
                    </mesh>
                );
            })}
        </group>
    );
}
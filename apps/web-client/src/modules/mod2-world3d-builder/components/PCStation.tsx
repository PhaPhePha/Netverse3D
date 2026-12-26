import { FurnitureModel } from './FurnitureModel';

type PCStationProps = {
    deskUrl: string;
    chairUrl: string;
    position: [ number, number, number];
    rotationY?: number;
};

export function PCStation({
    deskUrl,
    chairUrl,
    position,
    rotationY = 0,
}: PCStationProps) {
    return (
        <group
            position={position}
            rotation={[0,rotationY,0]}
        >
            {/* Ban may tinh */}
            <FurnitureModel
                url={deskUrl}
                position={[0, 0, -0.45]}
                scale={1.96}
                rotationY={Math.PI}
            />

            {/* Ghe may tinh */}
            <FurnitureModel
                url={chairUrl}
                position={[0, 0, 0.45]}
                scale={1.0}
                rotationY={Math.PI}
            />
        </group>
    );
}
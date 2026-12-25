type RoomWallsProps = {
    gridWidth: number;
    gridDepth: number;
};

export function RoomWalls({
    gridWidth,
    gridDepth,
}: RoomWallsProps) {
    const wallHeight = 3;
    const wallThickness = 0.1;
    const doorWidth = 2;

    const frontWallWidth = (gridWidth - doorWidth) / 2;
    return (
        <group>
            {/* tuong phia sau */}
            <mesh
                position={[
                    gridWidth / 2,
                    wallHeight / 2,
                    -wallThickness / 2,
                ]}
            >
                <boxGeometry
                    args={[gridWidth, wallHeight, wallThickness]}
                />
                <meshStandardMaterial color="#8293a8" />
            </mesh>
            {/* Tuong trai */}
            <mesh
                position={[
                    -wallThickness / 2,
                    wallHeight / 2,
                    gridDepth / 2,
                ]}
            >
                <boxGeometry
                args={[wallThickness,wallHeight,gridDepth]}
                />
                <meshStandardMaterial color="#8293a8" />
            </mesh>
            <mesh
                position={[
                    gridWidth + wallThickness / 2,
                    wallHeight / 2,
                    gridDepth / 2,
                ]}
            >
                <boxGeometry
                 args={[wallThickness, wallHeight, gridDepth]}
                />
                <meshStandardMaterial color="#8293a8" />
            </mesh>
            {/* tuong truoc ben trai */}
            <mesh
                position = {[
                    frontWallWidth / 2,
                    wallHeight / 2,
                    gridDepth + wallThickness / 2,
                ]}
            >
                <boxGeometry
                 args = {[frontWallWidth, wallHeight, wallThickness]}
                />
                <meshStandardMaterial color="#8293a8" />
            </mesh>

            {/* tuong truoc ben phai */}
            <mesh
                position={[
                    gridWidth - frontWallWidth / 2,
                    wallHeight / 2,
                    gridDepth + wallThickness / 2,
                ]}
            >
                <boxGeometry
                    args={[frontWallWidth, wallHeight, wallThickness]}
                />
                <meshStandardMaterial color="#8293a8" />
            </mesh>
        </group>
    );
}
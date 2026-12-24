type RoomFloorProps = {
    gridWidth: number;
    gridDepth: number;
};

export function RoomFloor({
    gridWidth,
    gridDepth,
}: RoomFloorProps) {
    return (
        <mesh position={[gridWidth / 2, -0.05, gridDepth / 2]}>
            <boxGeometry args={[gridWidth, 0.1, gridDepth]} />
            <meshStandardMaterial color="#607080" />
        </mesh>
    );
}
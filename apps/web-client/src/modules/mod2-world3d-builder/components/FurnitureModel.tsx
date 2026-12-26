import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';

type FurnitureModelProps = {
    url: string;
    position: [number, number, number];
    scale: number;
    rotationY?: number;
};

export function FurnitureModel({
    url,
    position,
    scale,
    rotationY = 0,
}: FurnitureModelProps) {
    const{ scene } = useGLTF(url);

    const model = useMemo(() => {
            const clone = scene.clone(true);

            const box = new Box3().setFromObject(clone);

            if(box.isEmpty()){
                throw new Error('Model GLB khong co hinh hoc');
            }
            const center = new Vector3();

            box.getCenter(center);

            clone.position.x -= center.x;
            clone.position.y -= box.min.y;
            clone.position.z -= center.z;

            return clone;
        }, [scene]
    );

    return (
        <group
            position={position}
            rotation={[0, rotationY,0]}
            scale = {scale}
            dispose={null}
        >
            <primitive object={model} />
        </group>
    );
}
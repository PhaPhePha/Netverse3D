import { useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';

import type { GridPoint } from '../../../../../../packages/contracts/layout/layout-types';
 type PlayerProps = {
    url: string;
    spawnPoint: GridPoint;
    scale?: number;
    rotationY?: number;
 };
  export function Player({
    url,
    spawnPoint,
    scale = 0.36,
    rotationY = Math.PI,
  }: PlayerProps) {
    const{ scene} = useGLTF(url);
     const model = useMemo(() => {
        const clone = scene.clone(true);

        const box = new Box3().setFromObject(clone);

        if(box.isEmpty()) {
            throw new Error('Avatar GLB không có hình học');
        }

        const center = new Vector3();

        box.getCenter(center);

        clone.position.x -= center.x;
        clone.position.y -= box.min.y;
        clone.position.z -= center.z;

        return clone;
     }, [scene]);

     return (
        <group
            position={[
                spawnPoint.gridX,
                0,
                spawnPoint.gridZ,
            ]}
            rotation={[0, rotationY, 0]}
            scale={scale}
            dispose={null}
        >
            <primitive object={model} />
        </group>
     );
  }
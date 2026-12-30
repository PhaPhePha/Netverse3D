import { useEffect, useMemo, useRef } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { PerspectiveCamera } from '@react-three/drei';
import { Vector3 } from 'three';
import type {
    Group,
    PerspectiveCamera as ThreePerspectiveCamera,
} from 'three';
import { PLAYER_RADIUS } from '../utils/collision';

const CAMERA_HEIGHT = 2.5;
const CAMERA_DISTANCE = 1.8;
const LOOK_HEIGHT = 1.0;
const FOLLOW_SPEED = 8;
const MOUSE_SENSITIVITY = 0.005;
const CAMERA_WALL_MARGIN = 0.2;
function getSafeCameraDistance(
    target: Vector3,
    directionX: number,
    directionZ: number,
    gridWidth: number,
    gridDepth: number,
): number {
    let distance = CAMERA_DISTANCE;

    if(directionX > 0) {
        distance = Math.min(
            distance,
            (gridWidth - CAMERA_WALL_MARGIN - target.x)
                / directionX,
        );
    }

    if(directionX < 0) {
        distance = Math.min(
            distance,
            (CAMERA_WALL_MARGIN - target.x)
                / directionX,
        );
    }

    if(directionZ > 0) {
        distance = Math.min(
            distance,
            (gridDepth - CAMERA_WALL_MARGIN - target.z)
                / directionZ,
        );
    }

    if(directionZ < 0) {
        distance = Math.min(
            distance,
            (CAMERA_WALL_MARGIN - target.z)
                / directionZ,
        );
    }
    return Math.max(0, distance);
}
type PlayerCameraProps = {
    playerRef: RefObject<Group | null>;
    cameraYaw: MutableRefObject<number>;
    gridWidth: number;
    gridDepth: number;
};
export function PlayerCamera({
    playerRef,
    cameraYaw,
    gridWidth,
    gridDepth,
}: PlayerCameraProps) {
    const cameraRef = useRef<ThreePerspectiveCamera>(null);

    const gl = useThree((state) => state.gl);

    const dragging = useRef(false);

    const lastMouseX = useRef(0);

    const initialized = useRef(false);

    const cameraPosition = useMemo(() => new Vector3(),[]);

    const lookTarget = useMemo(() => new Vector3(),[]);

    useEffect(() => {
        const canvas = gl.domElement;

        function handleMouseDown(event: MouseEvent) {
            if(event.button !== 0) return;

            dragging.current = true;
            lastMouseX.current = event.clientX;
        }

        function handleMouseMove(event: MouseEvent){
            if(!dragging.current) return;
            if((event.buttons & 1) === 0){
                dragging.current = false;
                return;
            }
            const deltaX = event.clientX - lastMouseX.current;
            lastMouseX.current = event.clientX;

            cameraYaw.current += deltaX * MOUSE_SENSITIVITY;
        }

        function stopDragging(){
            dragging.current = false;
        }

        canvas.addEventListener('mousedown', handleMouseDown);
        window.addEventListener('mousemove', handleMouseMove);
        window.addEventListener('mouseup', stopDragging);
        window.addEventListener('blur', stopDragging);

        return () => {
            canvas.removeEventListener('mousedown', handleMouseDown);
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', stopDragging);
            window.removeEventListener('blur', stopDragging);
        };
    }, [gl, cameraYaw]);

    useFrame((_, delta) => {
        const player = playerRef.current;
        const camera = cameraRef.current;

        if(!player || !camera) return;
        const yaw = cameraYaw.current;

        const sin= Math.sin(yaw);
        const cos= Math.cos(yaw);

        cameraPosition.set(
            player.position.x,
            player.position.y + LOOK_HEIGHT,
            Math.min(
                player.position.z,
                gridDepth - PLAYER_RADIUS,
            )
        );

        if(!initialized.current){
            lookTarget.copy(cameraPosition);
            initialized.current = true;
        }else {
            const alpha = 1 - Math.exp(-FOLLOW_SPEED * delta);

            lookTarget.lerp(cameraPosition, alpha);
        }
        const directionX = -sin;
        const directionZ = cos;

        const safeDistance = getSafeCameraDistance(
            lookTarget,
            directionX,
            directionZ,
            gridWidth,
            gridDepth,
        );
        camera.position.set(
            lookTarget.x + directionX * safeDistance,
            lookTarget.y + CAMERA_HEIGHT - LOOK_HEIGHT,
            lookTarget.z + directionZ * safeDistance,
        );
        camera.lookAt(lookTarget);
    });

    return (
        <PerspectiveCamera
            ref={cameraRef}
            makeDefault
            fov={55}
            near={0.1}
            far={100}
        />
    );
}
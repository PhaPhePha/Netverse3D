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
import { listenForInputReset } from '../hooks/useKeyboardControls';
import { useUiStore } from '@/shared/stores';

const CAMERA_HEIGHT = 2.5;
const CAMERA_DISTANCE = 1.8;
const LOOK_HEIGHT = 1.0;
const FOLLOW_SPEED = 8;
const POINTER_SENSITIVITY = 0.005;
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

    const initialized = useRef(false);

    const cameraPosition = useMemo(() => new Vector3(),[]);

    const lookTarget = useMemo(() => new Vector3(),[]);

    useEffect(() => {
        const canvas = gl.domElement;

        const previousTouchAction = canvas.style.touchAction;

        canvas.style.touchAction = 'none';

        let activePointerId: number | null = null;
        let lastPointerX = 0;

        function stopDragging() {
            const id = activePointerId;

            activePointerId = null;

            if(id !== null && canvas.hasPointerCapture(id)) {
                canvas.releasePointerCapture(id);
            }
        }

        function isCameraInputBlocked(): boolean {
            const activeElement = document.activeElement;

            return(
                document.hidden ||
                useUiStore.getState().activeModal !== null ||
                document.querySelector(
                    '[role="dialog"][aria-modal="true"]',
                ) !== null ||
                (activeElement instanceof HTMLElement &&
                    (
                        activeElement.tagName === 'INPUT' ||
                        activeElement.tagName === 'TEXTAREA' ||
                        activeElement.tagName === 'SELECT' ||
                        activeElement.isContentEditable
                    )
                )
            );
        }

        function handlePointerDown(event: PointerEvent) {
            if(event.button !== 0 || activePointerId !== null){
                return;
            }
            if (isCameraInputBlocked()) {
                return;
            }
            if(event.pointerType === 'touch'){
                const rect = canvas.getBoundingClientRect();

                const localX = event.clientX - rect.left;

                if(localX < rect.width / 2) {
                    return;
                }
            }
            canvas.setPointerCapture(event.pointerId);

            activePointerId = event.pointerId;

            lastPointerX = event.clientX;
        }

        function handlePointerMove(event: PointerEvent) {
            if(event.pointerId !== activePointerId) return;
            if (isCameraInputBlocked()) {
                stopDragging();
                return;
            }

            if (
                event.pointerType === 'mouse' &&
                (event.buttons & 1) === 0
            ){
                stopDragging();
                return;
            }

            const deltaX = event.clientX - lastPointerX;

            lastPointerX = event.clientX;

            cameraYaw.current += deltaX * POINTER_SENSITIVITY;
        }
        function handlePointerEnd(event: PointerEvent) {
            if(event.pointerId === activePointerId) {
                stopDragging();
            }
        }

        canvas.addEventListener('pointerdown', handlePointerDown);
        canvas.addEventListener('pointermove', handlePointerMove);
        canvas.addEventListener('pointerup', handlePointerEnd);
        canvas.addEventListener('pointercancel', handlePointerEnd);
        canvas.addEventListener('lostpointercapture', handlePointerEnd);

        const stopListening = listenForInputReset(stopDragging);
        return () => {
            canvas.removeEventListener('pointerdown', handlePointerDown);
            canvas.removeEventListener('pointermove', handlePointerMove);
            canvas.removeEventListener('pointerup', handlePointerEnd);
            canvas.removeEventListener('pointercancel', handlePointerEnd);
            canvas.removeEventListener('lostpointercapture', handlePointerEnd);

            stopListening();

            stopDragging();

            canvas.style.touchAction = previousTouchAction;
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
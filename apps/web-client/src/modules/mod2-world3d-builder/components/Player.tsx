import { useLayoutEffect, useMemo, useRef } from 'react';
import type { MutableRefObject } from 'react';
import { useGLTF } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { Box3, Vector3 } from 'three';
import type { Group } from 'three';

import { useKeyboardControls } from '../hooks/useKeyboardControls';
import { PlayerCamera } from './PlayerCamera';
import type { JoystickInput } from './MobileJoystick';
import { useUiStore } from '@/shared/stores';
import {
    resolveWallCollision,
    collidesWithStation,
    type StationBounds,
} from '../utils/collision';

import type { GridPoint } from '../../../../../../packages/contracts/layout/layout-types';
const MOVE_SPEED = 3;
const MAX_MOVE_STEP = 0.05;
 type PlayerProps = {
    url: string;
    spawnPoint: GridPoint;
    gridWidth: number;
    gridDepth: number;
    stationBounds: readonly StationBounds[];
    joystickRef: MutableRefObject<JoystickInput>;
    scale?: number;
    rotationY?: number;
 };
  export function Player({
    url,
    spawnPoint,
    gridWidth,
    gridDepth,
    stationBounds,
    joystickRef,
    scale = 0.36,
    rotationY = Math.PI,
  }: PlayerProps) {
    const{ scene} = useGLTF(url);

    const playerRef = useRef<Group>(null);
    const cameraYaw = useRef(0);

    const keys = useKeyboardControls();

    const direction = useMemo(() => new Vector3(), []);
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
     useLayoutEffect(() => {
            const player = playerRef.current;

            if(!player) return;

            player.position.set(
                spawnPoint.gridX,
                0,
                spawnPoint.gridZ,
            );
        },[spawnPoint.gridX,spawnPoint.gridZ]);

     useFrame((_,delta) =>{
        const player = playerRef.current;

        if(!player) return;

        const pressedKeys = keys.current;
        const stick = joystickRef.current;

        const useStick = stick.x !== 0 || stick.z !== 0;

        if(pressedKeys.size === 0 && !useStick) return;
        if (
            document.hidden ||
            useUiStore.getState().activeModal !== null ||
            document.querySelector('[role="dialog"][aria-modal="true"]')
        ) {
            pressedKeys.clear();

            joystickRef.current = {
                x: 0,
                z: 0,
            };

            return;
        }

        const keyX =
            Number(pressedKeys.has('KeyD')) -
            Number(pressedKeys.has('KeyA'));

        const keyZ =
            Number(pressedKeys.has('KeyS')) -
            Number(pressedKeys.has('KeyW'));

        const x = useStick ? stick.x : keyX;
        const z = useStick ? stick.z : keyZ;

            const yaw = cameraYaw.current;

            const sin = Math.sin(yaw);
            const cos = Math.cos(yaw);

            direction.set(
                x * cos - z * sin,
                0,
                x * sin + z * cos,
            );

            if( direction.lengthSq() === 0) return;

            direction.clampLength(0, 1);

            player.rotation.y = Math.atan2(direction.x, direction.z);

            const safeDelta = Math.min(delta, 0.1);

            const distance = MOVE_SPEED * safeDelta;

            const steps = Math.max(
                1,
                Math.ceil(distance / MAX_MOVE_STEP),
            );

            const stepX = direction.x * distance / steps;
            const stepZ = direction.z * distance / steps;

            for(let i = 0; i < steps; i++) {
                const previousX = player.position.x;

                player.position.x += stepX;

                if (collidesWithStation(player.position, stationBounds)){
                    player.position.x = previousX;
                }

                const previousZ = player.position.z;

                player.position.z += stepZ;

                if(collidesWithStation(player.position, stationBounds)){
                    player.position.z = previousZ;
                }

                resolveWallCollision(
                    player.position,
                    gridWidth,
                    gridDepth,
                );
            }
     }, -1);
     return (
        <>
            <group
                ref={playerRef}
                rotation={[0, rotationY, 0]}
                scale={scale}
                dispose={null}
                >
                <primitive object={model} />
            </group>
            <PlayerCamera
            playerRef={playerRef}
            cameraYaw={cameraYaw}
            gridWidth={gridWidth}
            gridDepth={gridDepth}
            />
        </>
     );
  }
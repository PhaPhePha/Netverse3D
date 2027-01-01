import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import type {
    MutableRefObject,
    PointerEvent,
} from 'react';
import { listenForInputReset } from '../hooks/useKeyboardControls';
import { useUiStore } from '@/shared/stores';
const BASE_SIZE = 120;
const KNOB_SIZE = 48;
const MAX_DISTANCE = (BASE_SIZE - KNOB_SIZE) / 2;
const DEAD_ZONE = MAX_DISTANCE * 15 / 100;
export type JoystickInput = {
    x: number,
    z: number,
}

type MobileJoystickProps = {
    joystickRef: MutableRefObject<JoystickInput>;
};
function calculateJoystickInput(
    offsetX: number,
    offsetY: number,
): JoystickInput {
    const distance = Math.hypot(offsetX, offsetY);

    if(distance <= DEAD_ZONE) {
        return {
            x: 0,
            z: 0,
        };
    }

    const strength = Math.min(
        1,
        (distance - DEAD_ZONE) / (MAX_DISTANCE - DEAD_ZONE),
    );

    const directionX = offsetX / distance;
    const directionY = offsetY / distance;

    return {
        x: directionX * strength,
        z: directionY * strength,
    }
}
export function MobileJoystick({
     joystickRef,
    }: MobileJoystickProps) {
    const activePointerID = useRef<number | null>(null);
    const baseRef = useRef<HTMLDivElement>(null);
    const [offset, setOffset] = useState({
        x: 0,
        y: 0,
    });
    const joystickInput = calculateJoystickInput(
        offset.x,
        offset.y
    );

    const inputStrength = Math.hypot(
        joystickInput.x,
        joystickInput.z
    );
    const resetJoystick = useCallback(() => {
        const pointerId = activePointerID.current;
        const base = baseRef.current;

        activePointerID.current = null;

        if (
            pointerId !== null &&
            base?.hasPointerCapture(pointerId)
        ) {
            base.releasePointerCapture(pointerId);
        }

        joystickRef.current = {
            x: 0,
            z: 0,
        };

        setOffset({
            x: 0,
            y: 0,
        });
    }, [joystickRef]);
    useEffect(() => {
        joystickRef.current = {
            x: joystickInput.x,
            z: joystickInput.z,
        };
    }, [joystickRef, joystickInput.x, joystickInput.z]);

    useEffect(() => {
        return () => {
            joystickRef.current = {
                x: 0,
                z: 0,
            };
        };
    }, [joystickRef]);
    useEffect(() => {
        const stopListening = listenForInputReset(resetJoystick);

        return () => {
            stopListening();
        };
    },[resetJoystick]);
    function updateJoystick(event: PointerEvent<HTMLDivElement>) {
        const rect = event.currentTarget.getBoundingClientRect();

        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        const dx = event.clientX - centerX;
        const dy = event.clientY - centerY;

        const distance = Math.hypot(dx, dy);

        const scale = distance > MAX_DISTANCE
        ? MAX_DISTANCE / distance
        : 1;

        setOffset({
            x: dx * scale,
            y: dy * scale,
        });
    }

    function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
        if(event.button !== 0) return;

        if (
            document.hidden ||
            useUiStore.getState().activeModal !== null ||
            document.querySelector('[role="dialog"][aria-modal="true"]')
        ) {
            return;
        }

        if(activePointerID.current !== null) return;

        activePointerID.current = event.pointerId;

        event.currentTarget.setPointerCapture(event.pointerId);

        updateJoystick(event);
    }
    function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
        if(activePointerID.current !== event.pointerId) return;

        updateJoystick(event);
    }

    function handlePointerEnd(
        event: PointerEvent<HTMLDivElement>,
    ) {
        if (activePointerID.current !== event.pointerId) return;

        resetJoystick();
    }
    return (
        <div
            ref={baseRef}
            aria-hidden="true"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onLostPointerCapture={handlePointerEnd}
            style={{
                position: 'absolute',
                left: 24,
                bottom: 96,

                width: BASE_SIZE,
                height: BASE_SIZE,
                boxSizing: 'border-box',

                borderRadius: '50%',
                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                border: '2px solid rgba(255, 255, 255, 0.35)',

                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',

                userSelect: 'none',
                pointerEvents: 'auto',
                touchAction: 'none',
                cursor: 'grab',
                zIndex: 10,
            }}
        >
        {import.meta.env.DEV && (
            <div
                style={{
                    position: 'absolute',
                    bottom: '100%',
                    left: 0,
                    marginBottom: 8,
                    padding: '6px 10px',

                    borderRadius: 8,
                    backgroundColor: 'rgba(0, 0, 0, 0.7)',
                    color: '#ffffff',

                    fontSize: 12,
                    fontFamily: 'monospace',
                    whiteSpace: 'nowrap',
                    pointerEvents: 'none',
                }}
            >
                <div>
                    X: {joystickInput.x.toFixed(2)}
                    {' '}
                    Z: {joystickInput.z.toFixed(2)}
                </div>

                <div>
                    Power: {(inputStrength * 100).toFixed(0)}%
                </div>
            </div>
        )}
            <div
            style={{
                width: KNOB_SIZE,
                height: KNOB_SIZE,
                boxSizing: 'border-box',

                borderRadius: '50%',
                backgroundColor: 'rgba(123, 140, 255, 0.9)',
                border: '2px solid rgba(255, 255, 255, 0.7)',

                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                transform: `translate(${offset.x}px, ${offset.y}px)`,
                pointerEvents: 'none',
            }}
            />
        </div>
    );
}
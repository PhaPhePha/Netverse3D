import { useEffect, useRef } from 'react';
import { useUiStore } from '@/shared/stores';
const MOVEMENT_KEYS = new Set([
    'KeyW',
    'KeyA',
    'KeyS',
    'KeyD',
]);

function isTyping(target: EventTarget | null){
    if(!(target instanceof HTMLElement)){
        return false;
    }

    return (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
    )
}

export function listenForInputReset(
    reset: () => void,
) {
    function handleFocusIn(event: FocusEvent) {
        if(isTyping(event.target)) {
            reset();
        }
    }

    function handleVisibilityChange() {
        if(document.hidden) {
            reset();
        }
    }

    function handleWindowBlur() {
        reset();
    }

    const unsubscribe = useUiStore.subscribe(
        (state, previousState) => {
            if (
                state.activeModal !== previousState.activeModal &&
                state.activeModal !== null
            ) {
                reset();
            }
        },
    );

    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('resize', reset);

    document.addEventListener('visibilitychange', handleVisibilityChange);

    document.addEventListener('focusin', handleFocusIn);
    return () => {
        window.removeEventListener('blur', handleWindowBlur);
        window.removeEventListener('resize', reset);

        document.removeEventListener('visibilitychange', handleVisibilityChange);

        document.removeEventListener('focusin', handleFocusIn);
        unsubscribe();
    }
}

export function useKeyboardControls(){
    const keys = useRef(new Set<string>());
    useEffect(() =>{
        const pressedKeys = keys.current;

        function handleKeyDown(event: KeyboardEvent){
            if(!MOVEMENT_KEYS.has(event.code)) return;
            if(event.repeat) return;

            if(
                isTyping(event.target) ||
                event.ctrlKey ||
                event.altKey ||
                event.metaKey ||
                event.isComposing ||
                document.hidden ||
                useUiStore.getState().activeModal !== null ||
                document.querySelector('[role="dialog"][aria-modal="true"]')
            ){
                return;
            }

            pressedKeys.add(event.code);
        }

        function handleKeyUp(event: KeyboardEvent) {
            pressedKeys.delete(event.code);
        }

        function resetKeys(){
            pressedKeys.clear();
        }

        const stopListening = listenForInputReset(resetKeys);

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);

            stopListening();

            resetKeys();
        };
            }, []);

        return keys;
    }
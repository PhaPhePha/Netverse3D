import { useEffect, useRef } from 'react';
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

export function useKeyboardControls(){
    const keys = useRef(new Set<string>());
    useEffect(() =>{
        const pressedKeys = keys.current;

        function handleKeyDown(event: KeyboardEvent){
            if(!MOVEMENT_KEYS.has(event.code)) return;

            if(
                isTyping(event.target) ||
                event.ctrlKey ||
                event.altKey ||
                event.metaKey ||
                event.isComposing ||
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

        function handleFocusIn(event: FocusEvent){
            if(isTyping(event.target)){
                resetKeys();
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        window.addEventListener('keyup', handleKeyUp);
        window.addEventListener('blur', resetKeys);
        document.addEventListener('focusin', handleFocusIn);
        document.addEventListener('visibilitychange', resetKeys);

        return () => {
            window.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('keyup', handleKeyUp);
            window.removeEventListener('blur', resetKeys);
            document.removeEventListener('focusin', handleFocusIn);
            document.removeEventListener('visibilitychange', resetKeys);

            resetKeys();
        };
    }, []);
    return keys;
}
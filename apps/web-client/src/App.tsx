// Component goc ket noi AppRouter, khung thong bao Toast va thanh doi vai tro dev
import { DevRoleSwitcher } from '@/app/components/DevRoleSwitcher';
import { AppRouter } from '@/app/router';
import { ToastViewport } from '@/shared/components/ui';
import { useUiStore } from '@/shared/stores';

export function App() {
  const toasts = useUiStore((s) => s.toasts);
  const removeToast = useUiStore((s) => s.removeToast);

  return (
    <>
      <AppRouter />
      <ToastViewport toasts={toasts} onDismiss={removeToast} />
      <DevRoleSwitcher />
    </>
  );
}

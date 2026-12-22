// Store quan ly trang thai giao dien dung chung: do hoa, toast, modal va menu
import { create } from 'zustand';
import type { ToastItem, ToastType } from '@/shared/components/ui';

export type GraphicsQuality = 'high' | 'low';
export type ActiveModalType = 'virtual-pc' | 'payos-checkout' | 'report' | null;

export interface UiState {
  graphicsQuality: GraphicsQuality;
  toasts: ToastItem[];
  activeModal: ActiveModalType;
  isMobileNavOpen: boolean;
  isRoomChatOpen: boolean;
  setGraphicsQuality: (quality: GraphicsQuality) => void;
  toggleGraphicsQuality: () => void;
  addToast: (
    toast: { type: ToastType; title: string; description?: string },
    durationMs?: number,
  ) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;
  openModal: (modal: Exclude<ActiveModalType, null>) => void;
  closeModal: () => void;
  setMobileNavOpen: (open: boolean) => void;
  setRoomChatOpen: (open: boolean) => void;
  toggleRoomChat: () => void;
}

const GRAPHICS_STORAGE_KEY = 'netverse3d-graphics-quality';
const MAX_VISIBLE_TOASTS = 5;
const toastTimers = new Map<string, ReturnType<typeof setTimeout>>();

// Doc muc do hoa da luu, mac dinh chon muc thap neu man hinh nho (Mobile)
function readInitialGraphicsQuality(): GraphicsQuality {
  if (typeof window === 'undefined') return 'high';
  try {
    const saved = window.localStorage.getItem(GRAPHICS_STORAGE_KEY);
    if (saved === 'high' || saved === 'low') return saved;
  } catch {
    // Bo qua neu trinh duyet chan truy cap localStorage
  }
  return window.innerWidth < 768 ? 'low' : 'high';
}

// Mac dinh mo khung chat phong 3D tren man hinh rong va an tren man hinh nho
function readInitialRoomChatOpen(): boolean {
  if (typeof window === 'undefined') return true;
  return window.innerWidth >= 1024;
}

export const useUiStore = create<UiState>()((set, get) => ({
  graphicsQuality: readInitialGraphicsQuality(),
  toasts: [],
  activeModal: null,
  isMobileNavOpen: false,
  isRoomChatOpen: readInitialRoomChatOpen(),

  setGraphicsQuality: (quality) => {
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(GRAPHICS_STORAGE_KEY, quality);
      } catch {
        // Bo qua loi ghi storage khi trinh duyet o che do rieng tu
      }
    }
    set({ graphicsQuality: quality });
  },

  toggleGraphicsQuality: () => {
    const next: GraphicsQuality = get().graphicsQuality === 'high' ? 'low' : 'high';
    get().setGraphicsQuality(next);
  },

  // Them thong bao moi, gioi han toi da 5 thong bao va tu dong xoa sau durationMs
  addToast: (toast, durationMs = 4000) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    set((state) => {
      const nextToasts = [...state.toasts, { ...toast, id }];
      // Don dep timer cua cac thong bao cu bi day ra khoi hang doi
      if (nextToasts.length > MAX_VISIBLE_TOASTS) {
        const evicted = nextToasts.slice(0, nextToasts.length - MAX_VISIBLE_TOASTS);
        evicted.forEach((item) => {
          const oldTimer = toastTimers.get(item.id);
          if (oldTimer) {
            clearTimeout(oldTimer);
            toastTimers.delete(item.id);
          }
        });
      }
      return { toasts: nextToasts.slice(-MAX_VISIBLE_TOASTS) };
    });

    if (durationMs > 0) {
      const timer = setTimeout(() => {
        toastTimers.delete(id);
        set((state) => ({
          toasts: state.toasts.filter((t) => t.id !== id),
        }));
      }, durationMs);
      toastTimers.set(id, timer);
    }

    return id;
  },

  // Xoa 1 thong bao cu the va huy timer hen gio cua no
  removeToast: (id) => {
    const timer = toastTimers.get(id);
    if (timer) {
      clearTimeout(timer);
      toastTimers.delete(id);
    }
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },

  clearToasts: () => {
    toastTimers.forEach((timer) => clearTimeout(timer));
    toastTimers.clear();
    set({ toasts: [] });
  },

  openModal: (modal) => set({ activeModal: modal }),
  closeModal: () => set({ activeModal: null }),
  setMobileNavOpen: (open) => set({ isMobileNavOpen: open }),
  setRoomChatOpen: (open) => set({ isRoomChatOpen: open }),
  toggleRoomChat: () => set((state) => ({ isRoomChatOpen: !state.isRoomChatOpen })),
}));

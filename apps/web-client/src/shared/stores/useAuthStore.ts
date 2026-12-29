// Store quan ly phien dang nhap, thong tin nguoi dung va token xac thuc
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AuthUser, UserRole } from '@/shared/types/contracts';

export interface AuthState {
  user: AuthUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  setAuth: (payload: {
    user: AuthUser;
    accessToken: string;
    refreshToken?: string | null;
  }) => void;
  updateAvatar: (
    avatarId: string,
    avatarPhotoUrl?: string | null,
    displayName?: string | null,
  ) => void;
  logout: () => void;
  // Chi dung khi chay dev de chuyen vai tro test giao dien va phan quyen
  setDevMockRole: (role: UserRole | null) => void;
}

// Du lieu tai khoan mau cho moi truong dev
const DEV_MOCK_USERS: Record<UserRole, AuthUser> = {
  PLAYER: {
    id: 'dev-player-001',
    username: 'phucan',
    email: 'player@netverse3d.local',
    displayName: 'Phúc An',
    role: 'PLAYER',
    avatarId: 'avatar_cyber_01',
    avatarPhotoUrl: null,
  },
  OWNER: {
    id: 'dev-owner-001',
    username: 'owner01',
    email: 'owner@netverse3d.local',
    displayName: 'Chủ tiệm 01',
    role: 'OWNER',
    avatarId: 'avatar_owner_06',
    avatarPhotoUrl: null,
  },
  ADMIN: {
    id: 'dev-admin-001',
    username: 'quochuy',
    email: 'admin@netverse3d.local',
    displayName: 'Quốc Huy',
    role: 'ADMIN',
    avatarId: 'avatar_cyber_01',
    avatarPhotoUrl: null,
  },
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,

      // Luu thong tin user va cap token sau khi dang nhap thanh cong
      setAuth: ({ user, accessToken, refreshToken = null }) =>
        set({
          user,
          accessToken,
          refreshToken,
          isAuthenticated: Boolean(user && accessToken),
        }),

      // Cap nhat ma nhan vat 3D, anh dai dien ho so va ten hien thi cua nguoi dung
      updateAvatar: (avatarId, avatarPhotoUrl, displayName) =>
        set((state) => {
          if (!state.user) return state;
          return {
            user: {
              ...state.user,
              avatarId,
              avatarPhotoUrl:
                avatarPhotoUrl !== undefined ? avatarPhotoUrl : state.user.avatarPhotoUrl,
              displayName: displayName !== undefined ? displayName : state.user.displayName,
            },
          };
        }),

      // Xoa toan bo thong tin phien dang nhap khi dang xuat
      logout: () =>
        set({
          user: null,
          accessToken: null,
          refreshToken: null,
          isAuthenticated: false,
        }),

      // Chan khong cho chay gia lap vai tro o ban build production
      setDevMockRole: (role) => {
        if (!import.meta.env.DEV) return;
        if (!role) {
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            isAuthenticated: false,
          });
          return;
        }
        set({
          user: DEV_MOCK_USERS[role],
          accessToken: `dev-mock-jwt-${role.toLowerCase()}`,
          refreshToken: null,
          isAuthenticated: true,
        });
      },
    }),
    {
      // Luu phien dang nhap vao localStorage de giu trang thai khi tai lai trang
      // Luu y: token trong localStorage co the bi doc neu trang dinh XSS, can can nhac khi lam auth that o Mod 4
      name: 'netverse3d-auth',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
        isAuthenticated: state.isAuthenticated,
      }),
    },
  ),
);

// Danh muc preset avatar 3D hop le dung chung cho API chon avatar (Mod 3)
export interface AvatarPresetItem {
  id: string;
  name: string;
  styleLabel: string;
  accentColor: string;
  modelKey: string;
  isDefault: boolean;
}

export const DEFAULT_AVATAR_ID = 'avatar-default-01';

// Bo preset co dinh theo dung pham vi SRS (chon avatar tu mau co san)
export const AVATAR_PRESETS: readonly AvatarPresetItem[] = [
  {
    id: 'avatar-default-01',
    name: 'Classic Player',
    styleLabel: 'Trang phục mặc định',
    accentColor: '#7B8CFF',
    modelKey: 'avatars/classic_player.glb',
    isDefault: true,
  },
  {
    id: 'avatar_cyber_01',
    name: 'Cyber Runner',
    styleLabel: 'Áo khoác tối màu',
    accentColor: '#7B8CFF',
    modelKey: 'avatars/cyber_runner.glb',
    isDefault: false,
  },
  {
    id: 'avatar_street_02',
    name: 'Street Casual',
    styleLabel: 'Phong cách sinh viên',
    accentColor: '#34D399',
    modelKey: 'avatars/street_casual.glb',
    isDefault: false,
  },
  {
    id: 'avatar_tech_03',
    name: 'Tech Hoodie',
    styleLabel: 'Tai nghe Gaming',
    accentColor: '#A78BFA',
    modelKey: 'avatars/tech_hoodie.glb',
    isDefault: false,
  },
  {
    id: 'avatar_retro_05',
    name: 'Night Gamer',
    styleLabel: 'Phong cách tối giản',
    accentColor: '#FBBF24',
    modelKey: 'avatars/night_gamer.glb',
    isDefault: false,
  },
  {
    id: 'avatar_owner_06',
    name: 'Cafe Host',
    styleLabel: 'Đồng phục quản lý',
    accentColor: '#CBD5E1',
    modelKey: 'avatars/cafe_host.glb',
    isDefault: false,
  },
];

const AVATAR_PRESET_MAP = new Map<string, AvatarPresetItem>(
  AVATAR_PRESETS.map((preset) => [preset.id, preset]),
);

// Kiem tra ma avatar co nam trong danh sach preset duoc phep hay khong
export function isValidAvatarPresetId(avatarId: string): boolean {
  return AVATAR_PRESET_MAP.has(avatarId);
}

// Tra ve thong tin preset theo ma, fallback ve preset mac dinh neu chua khop
export function findAvatarPresetById(avatarId: string): AvatarPresetItem {
  return AVATAR_PRESET_MAP.get(avatarId) ?? AVATAR_PRESETS[0];
}

// Du lieu mau cho giao dien Mod 3 (dung lam fallback khi chua ket noi API)
import type {
  AvatarPresetDto,
  CafeSummaryDto,
  RentalPackageDto,
} from '@/shared/types/contracts';

export interface PresetAvatarPhoto {
  id: string;
  label: string;
  url: string;
}

export interface FriendItem {
  id: string;
  username: string;
  status: 'online' | 'in_room' | 'offline';
  cafeId?: string;
  cafeName?: string;
}

export interface SeatHistoryItem {
  id: string;
  cafeName: string;
  seatLabel: string;
  packageName: string;
  durationMinutes: number;
  dateLabel: string;
}

export type OwnerPcStatus = 'occupied' | 'available' | 'disconnected';

export interface OwnerPcSlot {
  id: string;
  label: string;
  status: OwnerPcStatus;
  packageName?: string;
  playerName?: string;
  elapsedLabel?: string;
}

// Ham tao anh dai dien SVG toi gian dang data URI de hoat dong on dinh ke ca khi offline PWA
function makePresetSvg(bg: string, accent: string, monogram: string): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 96'><rect width='96' height='96' rx='20' fill='${bg}'/><circle cx='48' cy='38' r='16' fill='${accent}' fill-opacity='0.24'/><path d='M22 82c4-15 14-22 26-22s22 7 26 22' fill='${accent}' fill-opacity='0.24'/><text x='48' y='55' text-anchor='middle' font-family='sans-serif' font-size='22' font-weight='600' fill='${accent}'>${monogram}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// Danh sach tiem Net mau cho trang Kham pha
export const MOCK_CAFES: CafeSummaryDto[] = [
  {
    id: 'cyberzone-q1',
    slug: 'cyberzone-q1',
    name: 'CyberZone Quận 1',
    ownerId: 'owner-01',
    ownerUsername: 'owner01',
    description: 'Phòng máy cấu hình cao, không gian tối giản, có khu góc yên tĩnh dùng trợ lý AI.',
    status: 'PUBLISHED',
    isOpen: true,
    onlinePlayers: 42,
    maxCapacity: 100,
    totalSeats: 40,
    occupiedSeats: 26,
    canJoin: true,
  },
  {
    id: 'nexus-hub',
    slug: 'nexus-hub',
    name: 'Nexus Gaming Hub',
    ownerId: 'owner-02',
    ownerUsername: 'minhkhoa',
    description: 'Khu vực máy nhóm 5 người, phòng chat sôi động và nhiều gói thuê linh hoạt.',
    status: 'PUBLISHED',
    isOpen: true,
    onlinePlayers: 68,
    maxCapacity: 100,
    totalSeats: 50,
    occupiedSeats: 41,
    canJoin: true,
  },
  {
    id: 'nightowl-cafe',
    slug: 'nightowl-cafe',
    name: 'NightOwl 24/7',
    ownerId: 'owner-03',
    ownerUsername: 'thanhdat',
    description: 'Tiệm mở xuyên đêm, chuyên gói dài giờ và giao lưu mini-game 2D.',
    status: 'PUBLISHED',
    isOpen: true,
    onlinePlayers: 100,
    maxCapacity: 100,
    totalSeats: 32,
    occupiedSeats: 32,
    canJoin: false,
  },
  {
    id: 'indigo-lounge',
    slug: 'indigo-lounge',
    name: 'Indigo Study & Net',
    ownerId: 'owner-04',
    ownerUsername: 'hoangnam',
    description: 'Không gian học tập kết hợp máy ảo tích hợp hỏi đáp AI và giọng đọc tiếng Việt.',
    status: 'PUBLISHED',
    isOpen: true,
    onlinePlayers: 19,
    maxCapacity: 80,
    totalSeats: 30,
    occupiedSeats: 11,
    canJoin: true,
  },
  {
    id: 'pixel-station',
    slug: 'pixel-station',
    name: 'Pixel Station Thủ Đức',
    ownerId: 'owner-05',
    ownerUsername: 'quanghuy',
    description: 'Phòng máy gần làng đại học, phù hợp lập đội giao lưu cuối tuần.',
    status: 'PUBLISHED',
    isOpen: true,
    onlinePlayers: 54,
    maxCapacity: 100,
    totalSeats: 48,
    occupiedSeats: 33,
    canJoin: true,
  },
  {
    id: 'orbit-arena',
    slug: 'orbit-arena',
    name: 'Orbit Arena (Bảo trì)',
    ownerId: 'owner-06',
    ownerUsername: 'duykhanh',
    description: 'Đang cập nhật mặt bằng tiệm 3D mới qua World Builder.',
    status: 'CLOSED',
    isOpen: false,
    onlinePlayers: 0,
    maxCapacity: 60,
    totalSeats: 24,
    occupiedSeats: 0,
    canJoin: false,
  },
];

// 6 anh dai dien ho so mau chon nhanh
export const PRESET_AVATAR_PHOTOS: PresetAvatarPhoto[] = [
  { id: 'photo-01', label: 'Indigo', url: makePresetSvg('#191A24', '#7B8CFF', 'N1') },
  { id: 'photo-02', label: 'Emerald', url: makePresetSvg('#131E1B', '#34D399', 'N2') },
  { id: 'photo-03', label: 'Violet', url: makePresetSvg('#1B1626', '#A78BFA', 'N3') },
  { id: 'photo-04', label: 'Amber', url: makePresetSvg('#211B14', '#FBBF24', 'N4') },
  { id: 'photo-05', label: 'Slate', url: makePresetSvg('#1A1D24', '#CBD5E1', 'N5') },
  { id: 'photo-06', label: 'Coral', url: makePresetSvg('#24171A', '#F87171', 'N6') },
];

// 6 mau nhan vat 3D khop danh sach preset cua backend cafe-social-package
export const PRESET_3D_AVATARS: AvatarPresetDto[] = [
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

// Danh sach ban be mau
export const MOCK_FRIENDS: FriendItem[] = [
  { id: 'f-1', username: 'hoangpha', status: 'in_room', cafeId: 'cyberzone-q1', cafeName: 'CyberZone Quận 1' },
  { id: 'f-2', username: 'hoanganh', status: 'in_room', cafeId: 'nexus-hub', cafeName: 'Nexus Gaming Hub' },
  { id: 'f-3', username: 'quochuy', status: 'online' },
  { id: 'f-4', username: 'nguyenkhai', status: 'online' },
  { id: 'f-5', username: 'giahuy', status: 'offline' },
];

// Lich su phien ngoi may mau
export const MOCK_SEAT_HISTORY: SeatHistoryItem[] = [
  {
    id: 'sh-1',
    cafeName: 'CyberZone Quận 1',
    seatLabel: 'PC 04',
    packageName: 'Gói 1 giờ',
    durationMinutes: 60,
    dateLabel: 'Hôm nay, 14:20',
  },
  {
    id: 'sh-2',
    cafeName: 'Indigo Study & Net',
    seatLabel: 'PC 12',
    packageName: 'Gói 30 phút',
    durationMinutes: 30,
    dateLabel: 'Hôm qua, 20:05',
  },
  {
    id: 'sh-3',
    cafeName: 'Nexus Gaming Hub',
    seatLabel: 'PC 07',
    packageName: 'Gói 3 giờ',
    durationMinutes: 180,
    dateLabel: '18/12/2026, 16:40',
  },
];

// So do 8 may PC mau cho Dashboard Chu tiem
export const MOCK_OWNER_PCS: OwnerPcSlot[] = [
  { id: 'pc-1', label: 'PC 1', status: 'occupied', packageName: 'Gói 1 giờ', playerName: 'phucan', elapsedLabel: '35 phút' },
  { id: 'pc-2', label: 'PC 2', status: 'occupied', packageName: 'Gói 30 phút', playerName: 'hoangpha', elapsedLabel: '18 phút' },
  { id: 'pc-3', label: 'PC 3', status: 'available' },
  { id: 'pc-4', label: 'PC 4', status: 'occupied', packageName: 'Gói 3 giờ', playerName: 'hoanganh', elapsedLabel: '1 giờ 12 phút' },
  { id: 'pc-5', label: 'PC 5', status: 'available' },
  { id: 'pc-6', label: 'PC 6', status: 'occupied', packageName: 'Gói 1 giờ', playerName: 'giahuy', elapsedLabel: '44 phút' },
  { id: 'pc-7', label: 'PC 7', status: 'disconnected', packageName: 'Gói 1 giờ', playerName: 'minhvu', elapsedLabel: 'Mất kết nối' },
  { id: 'pc-8', label: 'PC 8', status: 'occupied', packageName: 'Gói 2 giờ', playerName: 'quochuy', elapsedLabel: '50 phút' },
];

// Danh sach goi thue may ao mau cua tiem
export const MOCK_RENTAL_PACKAGES: RentalPackageDto[] = [
  { id: 'pkg-30m', cafeId: 'cyberzone-q1', name: 'Gói 30 phút', priceVnd: 1000, durationMinutes: 30, isActive: true },
  { id: 'pkg-1h', cafeId: 'cyberzone-q1', name: 'Gói 1 giờ', priceVnd: 2000, durationMinutes: 60, isActive: true },
  { id: 'pkg-3h', cafeId: 'cyberzone-q1', name: 'Gói 3 giờ', priceVnd: 5000, durationMinutes: 180, isActive: true },
  { id: 'pkg-night', cafeId: 'cyberzone-q1', name: 'Gói xuyên đêm', priceVnd: 10000, durationMinutes: 360, isActive: false },
];

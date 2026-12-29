// Trang chon anh dai dien ho so, ten hien thi va preset nhan vat 3D (D02 / M02)
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, Check, Cuboid, ImagePlus, Trash2, User } from 'lucide-react';
import {
  PRESET_3D_AVATARS,
  PRESET_AVATAR_PHOTOS,
} from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
import {
  extractApiErrorMessage,
  isAbortError,
  mod3Api,
} from '@/modules/mod3-cafe-social-virtualpc/services/mod3Api';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import { useAuthStore, useUiStore } from '@/shared/stores';
import type { AvatarPresetDto } from '@/shared/types/contracts';

const MAX_AVATAR_FILE_BYTES = 2 * 1024 * 1024;

export function AvatarProfilePage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, accessToken, isAuthenticated, updateAvatar } = useAuthStore();
  const addToast = useUiStore((s) => s.addToast);

  const isDevMockSession = Boolean(accessToken?.startsWith('dev-mock-jwt-'));

  const [presets, setPresets] = useState<AvatarPresetDto[]>(PRESET_3D_AVATARS);
  const [isLoadingPresets, setIsLoadingPresets] = useState(true);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isOfflinePresets, setIsOfflinePresets] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState<string>(user?.displayName ?? user?.username ?? '');
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(user?.avatarPhotoUrl ?? null);
  const [selected3DId, setSelected3DId] = useState<string>(
    user?.avatarId ?? PRESET_3D_AVATARS[0].id,
  );

  // Dong bo lai state cuc bo khi doi tai khoan trong store
  useEffect(() => {
    setDisplayName(user?.displayName ?? user?.username ?? '');
    setSelectedPhoto(user?.avatarPhotoUrl ?? null);
    setSelected3DId(user?.avatarId ?? PRESET_3D_AVATARS[0].id);
  }, [user?.id, user?.avatarId, user?.avatarPhotoUrl, user?.displayName, user?.username]);

  // Tai danh muc preset avatar cong khai va ho so avatar that (neu khong phai phien DEV)
  useEffect(() => {
    const controller = new AbortController();
    setIsLoadingPresets(true);
    setIsOfflinePresets(false);

    mod3Api
      .listAvatarPresets(controller.signal)
      .then((items) => {
        if (items.length > 0) {
          setPresets(items);
        }
      })
      .catch((error: unknown) => {
        if (isAbortError(error)) return;
        setPresets(PRESET_3D_AVATARS);
        setIsOfflinePresets(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingPresets(false);
        }
      });

    if (isAuthenticated && !isDevMockSession) {
      setIsLoadingProfile(true);
      mod3Api
        .getMyAvatar(controller.signal)
        .then((profile) => {
          setSelected3DId(profile.avatarId);
          setDisplayName(profile.displayName ?? profile.username);
          updateAvatar(profile.avatarId, undefined, profile.displayName);
          setApiError(null);
        })
        .catch((error: unknown) => {
          if (isAbortError(error)) return;
          setApiError(extractApiErrorMessage(error, 'Không thể tải hồ sơ avatar từ máy chủ.'));
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoadingProfile(false);
          }
        });
    }

    return () => controller.abort();
  }, [isAuthenticated, isDevMockSession, updateAvatar]);

  // Kiem tra dinh dang, dung luong va doc anh dai dien nguoi dung tai len
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast({
        type: 'error',
        title: 'Tệp không hợp lệ',
        description: 'Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP).',
      });
      event.target.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_FILE_BYTES) {
      addToast({
        type: 'error',
        title: 'Ảnh quá lớn',
        description: 'Vui lòng chọn ảnh có dung lượng tối đa 2MB.',
      });
      event.target.value = '';
      return;
    }

    // shortcut: anh ho so tai len tam luu local base64 trong useAuthStore, avatarId va displayName luu PostgreSQL
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  // Luu preset avatar 3D va ten hien thi (goi API that khi dang nhap bang JWT, nguoc lai luu cuc bo DEV)
  const handleSaveProfile = async () => {
    const trimmedDisplayName = displayName.trim();
    if (trimmedDisplayName && trimmedDisplayName.length < 2) {
      const msg = 'Tên hiển thị cần ít nhất 2 ký tự.';
      setApiError(msg);
      addToast({ type: 'error', title: 'Chưa lưu được hồ sơ', description: msg });
      return;
    }

    setApiError(null);

    if (!isAuthenticated || isDevMockSession) {
      updateAvatar(selected3DId, selectedPhoto, trimmedDisplayName || null);
      addToast({
        type: 'success',
        title: 'Đã lưu hồ sơ (chế độ DEV)',
        description: 'Thay đổi đang được lưu cục bộ trên trình duyệt.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const updated = await mod3Api.updateMyAvatar({
        avatarId: selected3DId,
        displayName: trimmedDisplayName || undefined,
      });
      updateAvatar(updated.avatarId, selectedPhoto, updated.displayName);
      setDisplayName(updated.displayName ?? updated.username);
      addToast({
        type: 'success',
        title: 'Đã lưu hồ sơ Avatar',
        description: 'Mẫu nhân vật 3D và tên hiển thị đã được cập nhật.',
      });
    } catch (error: unknown) {
      const msg = extractApiErrorMessage(error, 'Không thể lưu thay đổi hồ sơ lên máy chủ.');
      setApiError(msg);
      addToast({ type: 'error', title: 'Không thể lưu hồ sơ', description: msg });
    } finally {
      setIsSaving(false);
    }
  };

  const active3DAvatar =
    presets.find((item) => item.id === selected3DId) ?? presets[0] ?? PRESET_3D_AVATARS[0];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">
            Avatar &amp; Hồ sơ
          </h1>
          <p className="mt-1 text-xs text-text-secondary">
            Chọn ảnh đại diện, tên hiển thị và mẫu nhân vật dùng trong phòng 3D.
          </p>
        </div>

        <Button isLoading={isSaving} disabled={isLoadingProfile} onClick={() => void handleSaveProfile()}>
          Lưu thay đổi
        </Button>
      </div>

      {apiError && (
        <div className="flex items-start gap-2.5 rounded-[12px] border border-danger/35 bg-bg-surface px-4 py-3 text-xs text-text-secondary">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          <span>{apiError}</span>
        </div>
      )}

      {isOfflinePresets && (
        <div className="rounded-[12px] border border-border-strong bg-bg-surface px-4 py-2.5 text-xs text-text-secondary">
          Không kết nối được API danh mục avatar, đang hiển thị bộ mẫu mặc định.
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Cot trai: Anh dai dien ho so va thong tin tai khoan */}
        <Card>
          <CardHeader>
            <CardTitle>Ảnh đại diện hồ sơ</CardTitle>
            <CardDescription>Tải ảnh từ máy (tối đa 2MB) hoặc chọn nhanh mẫu bên dưới.</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-5">
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[16px] border border-border-strong bg-bg-elevated">
                {selectedPhoto ? (
                  <img
                    src={selectedPhoto}
                    alt="Ảnh đại diện hiện tại"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-8 w-8 text-text-muted" />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  leftIcon={<ImagePlus className="h-4 w-4" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Tải ảnh lên
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!selectedPhoto}
                  leftIcon={<Trash2 className="h-4 w-4" />}
                  onClick={() => setSelectedPhoto(null)}
                >
                  Xóa ảnh
                </Button>
              </div>
            </div>

            {/* Luoi 6 anh mau chon nhanh */}
            <div>
              <p className="mb-2.5 text-xs font-medium text-text-secondary">Ảnh mẫu chọn nhanh</p>
              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
                {PRESET_AVATAR_PHOTOS.map((preset) => {
                  const isSelected = selectedPhoto === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setSelectedPhoto(preset.url)}
                      aria-label={`Chọn ảnh mẫu ${preset.label}`}
                      className={cn(
                        'relative overflow-hidden rounded-[12px] border p-1 transition-colors cursor-pointer',
                        isSelected
                          ? 'border-accent bg-brand'
                          : 'border-border bg-bg-elevated hover:border-border-strong',
                      )}
                    >
                      <img src={preset.url} alt={preset.label} className="aspect-square w-full rounded-[8px]" />
                      {isSelected && (
                        <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-text-primary">
                          <Check className="h-2.5 w-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-4">
              <Input
                label="Tên hiển thị"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Nhập tên hiển thị trong phòng 3D"
                maxLength={100}
              />
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Input label="Tên đăng nhập" value={user?.username ?? 'phucan'} readOnly />
                <Input label="Email" value={user?.email ?? 'player@netverse3d.local'} readOnly />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cot phai: Xem truoc va danh sach 6 preset nhan vat 3D */}
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Nhân vật trong phòng 3D</CardTitle>
              <Badge variant="accent">{active3DAvatar.name}</Badge>
            </div>
            <CardDescription>
              Xem trước mẫu nhân vật sẽ hiển thị khi bạn vào phòng 3D.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <div className="flex min-h-[196px] flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-border-strong bg-bg-base/60 p-6 text-center">
              <div
                className="flex h-12 w-12 items-center justify-center rounded-[14px] border bg-bg-elevated"
                style={{
                  borderColor: `${active3DAvatar.accentColor}66`,
                  boxShadow: `0 0 0 4px ${active3DAvatar.accentColor}1A`,
                }}
              >
                <Cuboid className="h-5 w-5" style={{ color: active3DAvatar.accentColor }} />
              </div>
              <p className="text-sm font-medium text-text-primary">{active3DAvatar.name}</p>
              <p className="text-xs text-text-muted">{active3DAvatar.styleLabel}</p>
            </div>

            {isLoadingPresets ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                  <Skeleton key={index} className="h-16 w-full rounded-[10px]" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {presets.map((avatar) => {
                  const isSelected = avatar.id === selected3DId;
                  return (
                    <button
                      key={avatar.id}
                      type="button"
                      onClick={() => setSelected3DId(avatar.id)}
                      className={cn(
                        'flex flex-col items-start gap-1 rounded-[10px] border px-3 py-2.5 text-left transition-colors cursor-pointer',
                        isSelected
                          ? 'border-accent bg-brand text-text-primary'
                          : 'border-border bg-bg-elevated/60 text-text-secondary hover:border-border-strong hover:text-text-primary',
                      )}
                    >
                      <span className="flex w-full items-center gap-1.5 text-xs font-medium">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: avatar.accentColor }}
                          aria-hidden="true"
                        />
                        <span className="truncate">{avatar.name}</span>
                      </span>
                      <span className="line-clamp-1 text-[11px] text-text-muted">
                        {avatar.styleLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>

          <CardFooter>
            <span className="truncate text-xs text-text-muted">
              Đang chọn: {active3DAvatar.name}
            </span>
            <span className="text-xs text-text-muted">
              {isDevMockSession ? 'Lưu cục bộ (DEV)' : 'Đồng bộ máy chủ'}
            </span>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

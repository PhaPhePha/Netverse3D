// Trang chon anh dai dien ho so va nhan vat 3D (D02 Desktop / M02 Mobile)
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Check, Cuboid, ImagePlus, Trash2, User } from 'lucide-react';
import {
  PRESET_3D_AVATARS,
  PRESET_AVATAR_PHOTOS,
} from '@/modules/mod3-cafe-social-virtualpc/data/mockMod3Data';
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
} from '@/shared/components/ui';
import { cn } from '@/shared/lib/cn';
import { useAuthStore, useUiStore } from '@/shared/stores';

const MAX_AVATAR_FILE_BYTES = 2 * 1024 * 1024;

export function AvatarProfilePage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { user, updateAvatar } = useAuthStore();
  const addToast = useUiStore((s) => s.addToast);

  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(user?.avatarPhotoUrl ?? null);
  const [selected3DId, setSelected3DId] = useState<string>(user?.avatarId ?? PRESET_3D_AVATARS[0].id);

  // Dat lai lua chon dang xem khi doi tai khoan hoac avatar trong store thay doi
  useEffect(() => {
    setSelectedPhoto(user?.avatarPhotoUrl ?? null);
    setSelected3DId(user?.avatarId ?? PRESET_3D_AVATARS[0].id);
  }, [user?.id, user?.avatarId, user?.avatarPhotoUrl]);

  // Kiem tra dinh dang, dung luong va doc anh dai dien nguoi dung tai len
  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast({ type: 'error', title: 'Tệp không hợp lệ', description: 'Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP).' });
      event.target.value = '';
      return;
    }

    if (file.size > MAX_AVATAR_FILE_BYTES) {
      addToast({ type: 'error', title: 'Ảnh quá lớn', description: 'Vui lòng chọn ảnh có dung lượng tối đa 2MB.' });
      event.target.value = '';
      return;
    }

    // Doc anh thanh data URL de xem truoc ngay; Sprint 2 se doi sang upload len server va luu URL
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setSelectedPhoto(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  // Luu lua chon anh ho so va ma nhan vat 3D vao useAuthStore
  const handleSaveProfile = () => {
    // Luu y: anh base64 se nam trong localStorage (persist cua useAuthStore) nen moi gioi han 2MB
    updateAvatar(selected3DId, selectedPhoto);
    addToast({
      type: 'success',
      title: 'Đã lưu hồ sơ Avatar',
      description: 'Ảnh đại diện và mẫu nhân vật 3D của bạn đã được cập nhật.',
    });
  };

  const active3DAvatar =
    PRESET_3D_AVATARS.find((item) => item.id === selected3DId) ?? PRESET_3D_AVATARS[0];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-text-primary">
            Avatar & Hồ sơ
          </h1>
          <p className="mt-1 text-xs text-text-secondary">
            Chọn ảnh đại diện hồ sơ và mẫu nhân vật sử dụng trong phòng 3D.
          </p>
        </div>

        <Button onClick={handleSaveProfile}>Lưu thay đổi</Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Cot trai: Khung chon anh dai dien ho so va thong tin co ban */}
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

            <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-2">
              <Input label="Tên hiển thị" value={user?.username ?? 'phucan'} readOnly />
              <Input label="Email" value={user?.email ?? 'player@netverse3d.local'} readOnly />
            </div>
          </CardContent>
        </Card>

        {/* Cot phai: Khung trong dat cho xem truoc nhan vat 3D va 4 mau chon nhanh */}
        <Card className="flex flex-col justify-between">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Nhân vật trong phòng 3D</CardTitle>
              <Badge variant="accent">{active3DAvatar.name}</Badge>
            </div>
            <CardDescription>Khung trống đặt chỗ cho model 3D (gắn từ Mod 2 ở Sprint 2).</CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <div className="flex min-h-[210px] flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-border-strong bg-bg-base/60 p-6 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-[12px] border border-border bg-bg-elevated text-text-secondary">
                <Cuboid className="h-5 w-5 text-accent" />
              </div>
              <p className="text-sm font-medium text-text-primary">{active3DAvatar.name}</p>
              <p className="text-xs text-text-muted">{active3DAvatar.styleLabel}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {PRESET_3D_AVATARS.map((avatar) => {
                const isSelected = avatar.id === selected3DId;
                return (
                  <button
                    key={avatar.id}
                    type="button"
                    onClick={() => setSelected3DId(avatar.id)}
                    className={cn(
                      'flex flex-col items-start gap-0.5 rounded-[10px] border px-3 py-2.5 text-left transition-colors cursor-pointer',
                      isSelected
                        ? 'border-accent bg-brand text-text-primary'
                        : 'border-border bg-bg-elevated/60 text-text-secondary hover:border-border-strong hover:text-text-primary',
                    )}
                  >
                    <span className="text-xs font-medium">{avatar.name}</span>
                    <span className="text-[11px] text-text-muted">{avatar.styleLabel}</span>
                  </button>
                );
              })}
            </div>
          </CardContent>

          <CardFooter>
            <span className="text-xs text-text-muted">Mã nhân vật: {selected3DId}</span>
            <Button size="sm" onClick={handleSaveProfile}>
              Áp dụng
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

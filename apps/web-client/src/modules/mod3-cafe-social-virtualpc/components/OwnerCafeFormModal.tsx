// Modal form tao moi hoac cap nhat ho so tiem Net co ban cho Chu tiem
import { useEffect, useId, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import { extractApiErrorMessage } from '@/modules/mod3-cafe-social-virtualpc/services/mod3Api';
import { Button, Input, Modal } from '@/shared/components/ui';
import type {
  CafeSummaryDto,
  CreateCafePayload,
  UpdateCafePayload,
} from '@/shared/types/contracts';

export interface OwnerCafeFormModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialCafe: CafeSummaryDto | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmitCreate: (payload: CreateCafePayload) => Promise<void>;
  onSubmitEdit: (cafeId: string, payload: UpdateCafePayload) => Promise<void>;
}

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function isValidHttpUrl(value: string): boolean {
  return value.startsWith('http://') || value.startsWith('https://');
}

export function OwnerCafeFormModal({
  open,
  mode,
  initialCafe,
  isSubmitting,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: OwnerCafeFormModalProps) {
  const formId = useId();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [maxCapacity, setMaxCapacity] = useState('100');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [description, setDescription] = useState('');
  const [isOpen, setIsOpen] = useState(true);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const isSuspendedEdit = mode === 'edit' && initialCafe?.status === 'SUSPENDED';

  // Nap lai gia tri form moi khi mo modal hoac doi tiem dang sua
  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialCafe) {
      setName(initialCafe.name);
      setSlug(initialCafe.slug);
      setMaxCapacity(String(initialCafe.maxCapacity));
      setThumbnailUrl(initialCafe.thumbnailUrl ?? '');
      setDescription(initialCafe.description ?? '');
      setIsOpen(initialCafe.isOpen);
    } else {
      setName('');
      setSlug('');
      setMaxCapacity('100');
      setThumbnailUrl('');
      setDescription('');
      setIsOpen(true);
    }
    setFieldErrors({});
    setSubmitError(null);
  }, [open, mode, initialCafe]);

  // Kiem tra du lieu o client khop rang buoc DTO backend truoc khi gui request
  const validate = (): boolean => {
    const errors: Record<string, string> = {};
    const trimmedName = name.trim();
    const trimmedSlug = slug.trim();
    const trimmedThumb = thumbnailUrl.trim();
    const trimmedDesc = description.trim();
    const parsedCap = Number.parseInt(maxCapacity, 10);

    if (trimmedName.length < 3 || trimmedName.length > 120) {
      errors.name = 'Tên tiệm cần từ 3 đến 120 ký tự.';
    }

    if (mode === 'create' && trimmedSlug) {
      if (trimmedSlug.length > 140 || !SLUG_REGEX.test(trimmedSlug)) {
        errors.slug = 'Slug chỉ gồm chữ thường không dấu, số và dấu gạch ngang.';
      }
    }

    if (!Number.isFinite(parsedCap) || parsedCap < 10 || parsedCap > 100) {
      errors.maxCapacity = 'Sức chứa phải là số nguyên từ 10 đến 100.';
    }

    if (trimmedThumb && (trimmedThumb.length > 512 || !isValidHttpUrl(trimmedThumb))) {
      errors.thumbnailUrl = 'Đường dẫn ảnh phải bắt đầu bằng http:// hoặc https://.';
    }

    if (trimmedDesc.length > 1000) {
      errors.description = 'Mô tả không vượt quá 1000 ký tự.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    if (!validate()) return;

    const parsedCap = Number.parseInt(maxCapacity, 10);
    try {
      if (mode === 'create') {
        await onSubmitCreate({
          name: name.trim(),
          slug: slug.trim() || undefined,
          maxCapacity: parsedCap,
          thumbnailUrl: thumbnailUrl.trim() || undefined,
          description: description.trim() || undefined,
          isOpen,
        });
      } else if (initialCafe) {
        await onSubmitEdit(initialCafe.id, {
          name: name.trim(),
          maxCapacity: parsedCap,
          thumbnailUrl: thumbnailUrl.trim() || undefined,
          description: description.trim() || undefined,
          isOpen: isSuspendedEdit ? undefined : isOpen,
        });
      }
    } catch (error: unknown) {
      setSubmitError(extractApiErrorMessage(error, 'Không thể lưu thông tin tiệm Net.'));
    }
  };

  return (
    <Modal
      open={open}
      onClose={isSubmitting ? () => undefined : onClose}
      closeOnBackdrop={!isSubmitting}
      size="md"
      title={mode === 'create' ? 'Tạo tiệm Net mới' : 'Chỉnh sửa thông tin tiệm Net'}
      description={
        mode === 'create'
          ? 'Hồ sơ tiệm mới sẽ ở trạng thái chờ quản trị viên duyệt trước khi hiển thị công khai.'
          : 'Cập nhật tên, sức chứa, mô tả và trạng thái mở cửa của tiệm.'
      }
      footer={
        <>
          <Button variant="ghost" disabled={isSubmitting} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" form={formId} isLoading={isSubmitting}>
            {mode === 'create' ? 'Tạo tiệm Net' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
        {submitError && (
          <div className="flex items-start gap-2 rounded-[10px] border border-danger/35 bg-danger/10 px-3.5 py-2.5 text-xs text-text-primary">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
            <span>{submitError}</span>
          </div>
        )}

        <Input
          label="Tên tiệm Net"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ví dụ: CyberZone Quận 1"
          maxLength={120}
          error={fieldErrors.name}
          required
        />

        {mode === 'create' && (
          <Input
            label="Đường dẫn slug (tùy chọn)"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder="cyberzone-quan-1"
            maxLength={140}
            error={fieldErrors.slug}
            helperText="Bỏ trống để hệ thống tự tạo từ tên tiệm."
          />
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            label="Sức chứa tối đa (người)"
            type="number"
            min={10}
            max={100}
            value={maxCapacity}
            onChange={(e) => setMaxCapacity(e.target.value)}
            error={fieldErrors.maxCapacity}
            helperText="Giới hạn 10 đến 100 người/phòng."
            required
          />

          <Input
            label="Ảnh bìa URL (tùy chọn)"
            value={thumbnailUrl}
            onChange={(e) => setThumbnailUrl(e.target.value)}
            placeholder="https://..."
            maxLength={512}
            error={fieldErrors.thumbnailUrl}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${formId}-desc`} className="text-xs font-medium text-text-secondary">
            Mô tả ngắn
          </label>
          <textarea
            id={`${formId}-desc`}
            rows={3}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Giới thiệu không gian phòng máy, khu AI hoặc tiện ích của tiệm..."
            className="w-full resize-none rounded-[10px] border border-border bg-bg-elevated px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors hover:border-border-strong focus:border-accent focus:outline-none"
          />
          {fieldErrors.description && (
            <p role="alert" className="text-xs text-danger">
              {fieldErrors.description}
            </p>
          )}
        </div>

        <label className="flex items-start gap-2.5 rounded-[10px] border border-border bg-bg-elevated/60 px-3.5 py-3 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={isOpen}
            disabled={isSuspendedEdit}
            onChange={(e) => setIsOpen(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#7B8CFF]"
          />
          <span className="flex flex-col gap-0.5">
            <span className="font-medium text-text-primary">Mở cửa tiếp khách</span>
            <span className="text-text-muted">
              {isSuspendedEdit
                ? 'Tiệm đang bị tạm khóa bởi quản trị viên.'
                : 'Tắt mục này nếu bạn muốn tạm đóng cửa để bảo trì hoặc sửa mặt bằng.'}
            </span>
          </span>
        </label>
      </form>
    </Modal>
  );
}

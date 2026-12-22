// Trang hien thi loi 403 (khong du quyen) va 404 (khong tim thay duong dan)
import { ShieldAlert, Compass } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/shared/components/ui';

export interface ErrorPageProps {
  code: 403 | 404;
}

export function ErrorPage({ code }: ErrorPageProps) {
  const navigate = useNavigate();
  const isForbidden = code === 403;

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-[14px] border border-border bg-bg-surface text-text-secondary">
        {isForbidden ? <ShieldAlert className="h-5 w-5 text-danger" /> : <Compass className="h-5 w-5 text-accent" />}
      </div>

      <p className="mt-4 text-xs font-medium uppercase tracking-wider text-text-muted">
        Mã lỗi {code}
      </p>

      <h1 className="mt-1.5 text-xl font-semibold text-text-primary">
        {isForbidden ? 'Không có quyền truy cập' : 'Không tìm thấy trang'}
      </h1>

      <p className="mt-2 max-w-sm text-sm text-text-secondary">
        {isForbidden
          ? 'Tài khoản hiện tại của bạn chưa được cấp quyền mở khu vực này.'
          : 'Đường dẫn bạn truy cập không tồn tại hoặc đã được thay đổi.'}
      </p>

      <div className="mt-6 flex items-center gap-2.5">
        <Button variant="secondary" onClick={() => navigate(-1)}>
          Quay lại
        </Button>
        <Button onClick={() => navigate('/')}>Về trang Khám phá</Button>
      </div>
    </div>
  );
}

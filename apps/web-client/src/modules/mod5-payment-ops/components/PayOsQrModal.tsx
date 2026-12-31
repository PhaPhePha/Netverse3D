// Modal hien thi ma QR PayOS Sandbox, thong tin chuyen khoan, dem nguoc & gia lap webhook
import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  QrCode,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Badge, Button, Modal } from '@/shared/components/ui';
import { useUiStore } from '@/shared/stores';
import { paymentApi, type PaymentOrderDto } from '../services/payment-api';
import { generateQrMatrix } from '../utils/qr-svg';

interface PayOsQrModalProps {
  order: PaymentOrderDto | null;
  open: boolean;
  onClose: () => void;
  onOrderUpdated: (updated: PaymentOrderDto) => void;
}

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

function formatCountdown(expiresAtIso: string, nowMs: number): string {
  const diffSec = Math.max(0, Math.floor((Date.parse(expiresAtIso) - nowMs) / 1000));
  const min = Math.floor(diffSec / 60);
  const sec = diffSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function PayOsQrModal({ order, open, onClose, onOrderUpdated }: PayOsQrModalProps) {
  const addToast = useUiStore((s) => s.addToast);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isSimulating, setIsSimulating] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);

  const qrMatrix = useMemo(() => {
    if (!order?.qrCode) return [];
    return generateQrMatrix(order.qrCode);
  }, [order?.qrCode]);

  // Dem nguoc thoi gian het han don hang
  useEffect(() => {
    if (!open || !order || order.status !== 'PENDING') return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, order]);

  // Tu dong polling trang thai don hang moi 3 giay khi dang PENDING
  useEffect(() => {
    if (!open || !order || order.status !== 'PENDING') return;
    const poller = window.setInterval(async () => {
      try {
        const latest = await paymentApi.getOrder(order.orderCode);
        if (latest.status !== order.status) {
          onOrderUpdated(latest);
        }
      } catch {
        // Bo qua loi tam thoi khi polling
      }
    }, 3000);

    return () => window.clearInterval(poller);
  }, [open, order, onOrderUpdated]);

  if (!order) return null;

  const isPending = order.status === 'PENDING';
  const isPaid = order.status === 'PAID';
  const isCancelled = order.status === 'CANCELLED';

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      addToast({ type: 'info', title: `Đã sao chép ${label}` });
    } catch {
      addToast({ type: 'warning', title: 'Trình duyệt chặn sao chép tự động' });
    }
  };

  const handleSimulatePayment = async () => {
    setIsSimulating(true);
    try {
      const result = await paymentApi.simulateSandboxPayment(order.orderCode);
      onOrderUpdated(result.order);
      addToast({
        type: 'success',
        title: 'Thanh toán Sandbox thành công!',
        description: result.webhook.kafkaPublished.paymentVerified
          ? 'Đã xác thực HMAC, cấp Rental Entitlement & phát sự kiện lên Redpanda/Kafka.'
          : 'Đã xác thực HMAC & cấp Rental Entitlement (Order -> Entitlement).',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Giả lập thanh toán thất bại',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setIsSimulating(false);
    }
  };

  const handleCancelOrder = async () => {
    setIsCancelling(true);
    try {
      const cancelled = await paymentApi.cancelOrder(order.orderCode);
      onOrderUpdated(cancelled);
      addToast({ type: 'warning', title: `Đã hủy đơn #${order.orderCode}` });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Không thể hủy đơn hàng',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setIsCancelling(false);
    }
  };

  const quietZone = 4;
  const viewBoxSize = qrMatrix.length + quietZone * 2;

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={`Thanh toán QR PayOS — Đơn #${order.orderCode}`}
      description="Quyền dùng máy ảo (Entitlement) chỉ được mở khóa sau khi server xác thực chữ ký HMAC từ PayOS Webhook."
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isPending && (
              <Button
                variant="danger"
                size="sm"
                isLoading={isCancelling}
                onClick={handleCancelOrder}
              >
                Hủy đơn
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            {isPending && (
              <Button
                variant="primary"
                size="sm"
                isLoading={isSimulating}
                leftIcon={<ShieldCheck className="h-4 w-4" />}
                onClick={handleSimulatePayment}
              >
                Giả lập Webhook PayOS (Sandbox)
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={onClose}>
              Đóng
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-5 md:grid-cols-[240px_1fr]">
        {/* Khung ma QR VietQR / PayOS */}
        <div className="flex flex-col items-center gap-3 rounded-[14px] border border-border bg-bg-base/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-medium text-text-secondary">
            <QrCode className="h-4 w-4 text-accent" />
            <span>VietQR / PayOS</span>
          </div>

          <div className="relative rounded-[12px] bg-white p-2.5 shadow-md">
            {qrMatrix.length > 0 && (
              <svg
                width={196}
                height={196}
                viewBox={`0 0 ${viewBoxSize} ${viewBoxSize}`}
                shapeRendering="crispEdges"
                role="img"
                aria-label={`Mã QR PayOS cho đơn ${order.orderCode}`}
              >
                <rect width={viewBoxSize} height={viewBoxSize} fill="#ffffff" />
                {qrMatrix.map((row, rIdx) =>
                  row.map((dark, cIdx) =>
                    dark ? (
                      <rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx + quietZone}
                        y={rIdx + quietZone}
                        width={1}
                        height={1}
                        fill="#0f172a"
                      />
                    ) : null,
                  ),
                )}
              </svg>
            )}

            {isPaid && (
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[12px] bg-bg-base/90 text-success">
                <CheckCircle2 className="h-12 w-12" />
                <span className="mt-1 text-xs font-semibold">ĐÃ THANH TOÁN</span>
              </div>
            )}
            {isCancelled && (
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-[12px] bg-bg-base/90 text-danger">
                <XCircle className="h-12 w-12" />
                <span className="mt-1 text-xs font-semibold">ĐÃ HỦY ĐƠN</span>
              </div>
            )}
          </div>

          <Badge
            variant={order.providerMode === 'payos-sandbox-live' ? 'success' : 'accent'}
            dot
          >
            {order.providerMode === 'payos-sandbox-live'
              ? 'PayOS Sandbox Live'
              : 'PayOS Sandbox Simulator'}
          </Badge>

          {isPending && (
            <div className="flex items-center gap-1.5 text-xs text-warning tabular-nums">
              <Clock className="h-3.5 w-3.5" />
              <span>Hết hạn sau: {formatCountdown(order.expiresAt, nowMs)}</span>
            </div>
          )}
        </div>

        {/* Chi tiet don hang & thong tin chuyen khoan */}
        <div className="flex flex-col gap-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-border bg-bg-elevated/60 px-3.5 py-2.5">
            <div>
              <p className="text-text-muted">Số tiền thanh toán</p>
              <p className="text-lg font-bold text-text-primary tabular-nums">
                {formatVnd(order.amountVnd)}
              </p>
            </div>
            <Badge
              variant={isPaid ? 'success' : isCancelled ? 'danger' : 'warning'}
              dot
            >
              {isPaid ? 'ĐÃ THANH TOÁN' : isCancelled ? 'ĐÃ HỦY' : 'CHỜ QUÉT QR'}
            </Badge>
          </div>

          <dl className="grid grid-cols-[120px_1fr] gap-y-2 rounded-[12px] border border-border bg-bg-base/40 p-3.5">
            <dt className="text-text-muted">Gói thuê</dt>
            <dd className="font-medium text-text-primary">
              {order.packageName} ({order.durationMinutes} phút)
            </dd>

            <dt className="text-text-muted">Tiệm Net 3D</dt>
            <dd className="font-medium text-text-primary">{order.cafeId}</dd>

            <dt className="text-text-muted">Ngân hàng</dt>
            <dd className="text-text-primary">{order.bankInfo.bankName}</dd>

            <dt className="text-text-muted">Số tài khoản</dt>
            <dd className="font-mono text-text-primary">{order.bankInfo.accountNumber}</dd>

            <dt className="text-text-muted">Chủ tài khoản</dt>
            <dd className="text-text-primary">{order.bankInfo.accountName}</dd>

            <dt className="text-text-muted">Nội dung CK</dt>
            <dd className="font-mono font-semibold text-accent">
              {order.bankInfo.transferContent}
            </dd>
          </dl>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Copy className="h-3.5 w-3.5" />}
              onClick={() => handleCopyText(order.qrCode, 'chuỗi VietQR')}
            >
              Chép chuỗi VietQR
            </Button>
            <a
              href={order.checkoutUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-border px-3 text-xs font-medium text-text-primary transition-colors hover:bg-bg-elevated"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Mở trang PayOS Checkout
            </a>
          </div>
        </div>
      </div>
    </Modal>
  );
}

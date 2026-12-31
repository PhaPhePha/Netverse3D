/**
 * MODULE 5 (PayOS QR Checkout, Order History & Reconciliation UI): Tô Nguyễn Khải - 080206006982
 * Phụ trách: Giao diện mua gói thuê máy ảo qua QR PayOS Sandbox, lịch sử đơn hàng &
 *            Tab Giám sát API Gateway, Redpanda/Kafka Bus và Đối soát (Order != Entitlement).
 */
import { useCallback, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  History,
  QrCode,
  Radio,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Spinner,
  Tabs,
} from '@/shared/components/ui';
import { useAuthStore, useUiStore } from '@/shared/stores';
import { PayOsQrModal } from './components/PayOsQrModal';
import {
  paymentApi,
  type EntitlementCheckResponseDto,
  type GatewayHealthDto,
  type KafkaBusStatusDto,
  type PaymentHealthDto,
  type PaymentOrderDto,
  type ReconciliationSummaryDto,
} from './services/payment-api';

interface PresetPackage {
  id: string;
  name: string;
  durationMinutes: number;
  priceVnd: number;
  highlight?: string;
}

const SANDBOX_CAFES = [
  { id: 'cyberzone-q1', name: 'CyberZone Quận 1' },
  { id: 'nexus-hub', name: 'Nexus Gaming Hub' },
  { id: 'indigo-lounge', name: 'Indigo Study & Net' },
  { id: 'pixel-station', name: 'Pixel Station Thủ Đức' },
];

const SANDBOX_PACKAGES: PresetPackage[] = [
  { id: 'pkg-30m', name: 'Gói 30 phút', durationMinutes: 30, priceVnd: 1000 },
  { id: 'pkg-1h', name: 'Gói 1 giờ', durationMinutes: 60, priceVnd: 2000, highlight: 'Phổ biến' },
  { id: 'pkg-3h', name: 'Gói 3 giờ', durationMinutes: 180, priceVnd: 5000 },
];

function formatVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} đ`;
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('vi-VN');
  } catch {
    return iso;
  }
}

export function PayOsCheckoutModalDemo() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const addToast = useUiStore((s) => s.addToast);

  const initialTab = location.pathname.startsWith('/admin') ? 'ops' : 'checkout';
  const [activeTab, setActiveTab] = useState<string>(initialTab);

  // Checkout state
  const [selectedCafeId, setSelectedCafeId] = useState<string>(SANDBOX_CAFES[0].id);
  const [selectedPkgId, setSelectedPkgId] = useState<string>(SANDBOX_PACKAGES[1].id);
  const [customAmountVnd, setCustomAmountVnd] = useState<string>('');
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);

  // Active QR modal
  const [activeOrder, setActiveOrder] = useState<PaymentOrderDto | null>(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);

  // Orders & Entitlement state
  const [orders, setOrders] = useState<PaymentOrderDto[]>([]);
  const [entitlementCheck, setEntitlementCheck] = useState<EntitlementCheckResponseDto | null>(null);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  // Ops / Gateway / Kafka / Reconciliation state
  const [gatewayHealth, setGatewayHealth] = useState<GatewayHealthDto | null>(null);
  const [paymentHealth, setPaymentHealth] = useState<PaymentHealthDto | null>(null);
  const [kafkaStatus, setKafkaStatus] = useState<KafkaBusStatusDto | null>(null);
  const [reconciliation, setReconciliation] = useState<ReconciliationSummaryDto | null>(null);
  const [isLoadingOps, setIsLoadingOps] = useState(false);
  const [isPingingKafka, setIsPingingKafka] = useState(false);

  const currentUserId = user?.id ?? 'dev-player-001';
  const selectedPkg = SANDBOX_PACKAGES.find((p) => p.id === selectedPkgId) ?? SANDBOX_PACKAGES[1];

  const loadOrdersAndEntitlement = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const [orderItems, ent] = await Promise.all([
        paymentApi.listOrders(currentUserId),
        paymentApi.checkEntitlement(currentUserId, selectedCafeId),
      ]);
      setOrders(orderItems);
      setEntitlementCheck(ent);
    } catch {
      // Khong chan UI khi Payment Service chua bat
    } finally {
      setIsLoadingOrders(false);
    }
  }, [currentUserId, selectedCafeId]);

  const loadOpsMetrics = useCallback(async () => {
    setIsLoadingOps(true);
    try {
      const [gw, pay, kafka, rec] = await Promise.allSettled([
        paymentApi.getGatewayHealth(),
        paymentApi.getPaymentHealth(),
        paymentApi.getKafkaStatus(),
        paymentApi.getReconciliationSummary(),
      ]);

      setGatewayHealth(gw.status === 'fulfilled' ? gw.value : null);
      setPaymentHealth(pay.status === 'fulfilled' ? pay.value : null);
      setKafkaStatus(kafka.status === 'fulfilled' ? kafka.value : null);
      setReconciliation(rec.status === 'fulfilled' ? rec.value : null);
    } finally {
      setIsLoadingOps(false);
    }
  }, []);

  useEffect(() => {
    void loadOrdersAndEntitlement();
  }, [loadOrdersAndEntitlement]);

  useEffect(() => {
    if (activeTab === 'ops') {
      void loadOpsMetrics();
    }
  }, [activeTab, loadOpsMetrics]);

  const handleCreateOrder = async () => {
    const parsedCustom = customAmountVnd.trim() ? Number(customAmountVnd) : selectedPkg.priceVnd;
    if (!Number.isInteger(parsedCustom) || parsedCustom < 1000 || parsedCustom > 5000000) {
      addToast({
        type: 'warning',
        title: 'Số tiền không hợp lệ',
        description: 'Vui lòng nhập số tiền nguyên từ 1.000 đ đến 5.000.000 đ.',
      });
      return;
    }

    setIsCreatingOrder(true);
    try {
      const created = await paymentApi.createOrder({
        userId: currentUserId,
        cafeId: selectedCafeId,
        packageId: selectedPkg.id,
        packageName: selectedPkg.name,
        amountVnd: parsedCustom,
        durationMinutes: selectedPkg.durationMinutes,
      });

      setActiveOrder(created);
      setQrModalOpen(true);
      setOrders((prev) => [created, ...prev]);

      addToast({
        type: 'success',
        title: `Đã tạo đơn PayOS #${created.orderCode}`,
        description: 'Quét mã QR hoặc bấm nút giả lập Webhook Sandbox để kiểm thử.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Không tạo được đơn PayOS',
        description:
          err instanceof Error
            ? err.message
            : 'Kiểm tra API Gateway (:8080) và Payment Service (:4002) đã khởi chạy chưa.',
      });
    } finally {
      setIsCreatingOrder(false);
    }
  };

  const handleOrderUpdated = (updated: PaymentOrderDto) => {
    setActiveOrder(updated);
    setOrders((prev) => prev.map((o) => (o.orderCode === updated.orderCode ? updated : o)));
    void loadOrdersAndEntitlement();
    if (activeTab === 'ops') {
      void loadOpsMetrics();
    }
  };

  const handlePingKafka = async () => {
    setIsPingingKafka(true);
    try {
      const res = await paymentApi.pingKafka();
      setKafkaStatus(res.bus);
      addToast({
        type: res.published ? 'success' : 'warning',
        title: res.published
          ? `Đã gửi sự kiện lên topic ${res.topic}`
          : 'Redpanda/Kafka chưa kết nối',
        description: res.published
          ? `Event ID: ${res.eventId}`
          : 'Hãy chắc chắn bạn đã chạy `docker compose up -d`.',
      });
    } catch (err) {
      addToast({
        type: 'error',
        title: 'Lỗi kiểm tra Kafka Bus',
        description: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setIsPingingKafka(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
      {/* Tieu de trang & Trang thai Entitlement hien tai */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-text-primary">
              Thanh toán QR PayOS & Hạ tầng Ops
            </h1>
            <Badge variant="accent">MOD-5</Badge>
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            Tô Nguyễn Khải — Tách biệt tuyệt đối 3 thực thể: Order ≠ Rental Entitlement ≠ Seat Occupancy.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant={entitlementCheck?.authorized ? 'success' : 'neutral'} dot>
            {entitlementCheck?.authorized
              ? `Máy ảo đang mở khóa (${Math.ceil(entitlementCheck.remainingSeconds / 60)} phút còn lại)`
              : `Chưa có gói hiệu lực tại ${selectedCafeId}`}
          </Badge>
        </div>
      </div>

      {/* Thanh chuyen tab */}
      <Tabs
        activeId={activeTab}
        onChange={setActiveTab}
        items={[
          {
            id: 'checkout',
            label: 'Mua gói & Tạo QR PayOS',
            icon: <QrCode className="h-4 w-4" />,
          },
          {
            id: 'history',
            label: 'Lịch sử đơn hàng',
            icon: <History className="h-4 w-4" />,
            badge: orders.length,
          },
          {
            id: 'ops',
            label: 'Gateway, Kafka & Đối soát',
            icon: <Activity className="h-4 w-4" />,
          },
        ]}
      />

      {/* TAB 1: TAO DON & MA QR PAYOS SANDBOX */}
      {activeTab === 'checkout' && (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader>
              <CardTitle>Chọn tiệm Net & Gói thuê máy ảo</CardTitle>
              <CardDescription>
                Tạo đơn hàng qua API Gateway (<code>/api/payments/orders</code>) để nhận link và mã VietQR PayOS Sandbox.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-5">
              {/* Chon tiem Net */}
              <div>
                <p className="mb-2 text-xs font-medium text-text-secondary">1. Tiệm Net áp dụng</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {SANDBOX_CAFES.map((cafe) => {
                    const active = cafe.id === selectedCafeId;
                    return (
                      <button
                        key={cafe.id}
                        type="button"
                        onClick={() => setSelectedCafeId(cafe.id)}
                        className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'border-accent bg-accent/15 text-text-primary'
                            : 'border-border bg-bg-elevated/40 text-text-secondary hover:border-border-strong'
                        }`}
                      >
                        <span className="font-medium">{cafe.name}</span>
                        <span className="font-mono text-[11px] opacity-75">{cafe.id}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chon goi thue */}
              <div>
                <p className="mb-2 text-xs font-medium text-text-secondary">2. Gói thuê máy ảo (Giá Sandbox)</p>
                <div className="grid gap-3 sm:grid-cols-3">
                  {SANDBOX_PACKAGES.map((pkg) => {
                    const active = pkg.id === selectedPkgId;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => {
                          setSelectedPkgId(pkg.id);
                          setCustomAmountVnd('');
                        }}
                        className={`flex flex-col gap-1.5 rounded-[12px] border p-3.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-accent bg-accent/15'
                            : 'border-border bg-bg-elevated/40 hover:border-border-strong'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-text-primary">{pkg.name}</span>
                          {pkg.highlight && <Badge variant="accent">{pkg.highlight}</Badge>}
                        </div>
                        <span className="text-base font-bold text-accent tabular-nums">
                          {formatVnd(pkg.priceVnd)}
                        </span>
                        <span className="text-[11px] text-text-muted">
                          Thời lượng sử dụng: {pkg.durationMinutes} phút
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* So tien tuy chinh de test PayOS */}
              <Input
                label="Hoặc nhập số tiền tùy chỉnh test PayOS Sandbox (VNĐ, tùy chọn)"
                type="number"
                min={1000}
                max={5000000}
                step={1000}
                placeholder={`Mặc định theo gói: ${selectedPkg.priceVnd}`}
                value={customAmountVnd}
                onChange={(e) => setCustomAmountVnd(e.target.value)}
                helperText="Khuyến nghị dùng 1.000đ – 2.000đ khi kiểm thử PayOS Sandbox thật."
              />
            </CardContent>
          </Card>

          {/* Tom tat thanh toan */}
          <Card variant="elevated" className="h-fit">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4 text-accent" />
                Tóm tắt đơn hàng
              </CardTitle>
              <CardDescription>Người chơi: {user?.username ?? currentUserId}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 text-xs">
              <div className="flex justify-between">
                <span className="text-text-muted">Tiệm Net</span>
                <span className="font-medium text-text-primary">{selectedCafeId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Gói đã chọn</span>
                <span className="font-medium text-text-primary">{selectedPkg.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Thời lượng máy ảo</span>
                <span className="font-medium text-text-primary">{selectedPkg.durationMinutes} phút</span>
              </div>
              <div className="my-1 border-t border-border" />
              <div className="flex items-baseline justify-between">
                <span className="text-text-secondary font-medium">Tổng thanh toán</span>
                <span className="text-lg font-bold text-text-primary tabular-nums">
                  {formatVnd(
                    customAmountVnd.trim() ? Number(customAmountVnd) || 0 : selectedPkg.priceVnd,
                  )}
                </span>
              </div>

              <Button
                className="mt-2 w-full"
                size="lg"
                isLoading={isCreatingOrder}
                leftIcon={<QrCode className="h-4 w-4" />}
                onClick={handleCreateOrder}
              >
                Tạo đơn & Hiển thị mã QR PayOS
              </Button>

              <p className="text-[11px] leading-relaxed text-text-muted">
                Không tin tưởng URL redirect từ trình duyệt — quyền sử dụng máy ảo chỉ kích hoạt sau khi Payment Service xác thực HMAC-SHA256 từ PayOS Webhook.
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: LICH SU DON HANG */}
      {activeTab === 'history' && (
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Lịch sử đơn thanh toán PayOS</CardTitle>
              <CardDescription>Tài khoản: {currentUserId}</CardDescription>
            </div>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              isLoading={isLoadingOrders}
              onClick={() => void loadOrdersAndEntitlement()}
            >
              Làm mới
            </Button>
          </CardHeader>
          <CardContent>
            {isLoadingOrders && orders.length === 0 ? (
              <div className="flex justify-center py-8">
                <Spinner />
              </div>
            ) : orders.length === 0 ? (
              <EmptyState
                title="Chưa có đơn hàng PayOS nào"
                description="Hãy sang tab 'Mua gói & Tạo QR PayOS' để tạo đơn hàng thử nghiệm đầu tiên."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-y border-border bg-bg-base/50 text-text-muted">
                      <th className="px-3 py-2.5 font-medium">Mã đơn</th>
                      <th className="px-3 py-2.5 font-medium">Tiệm / Gói</th>
                      <th className="px-3 py-2.5 font-medium">Số tiền</th>
                      <th className="px-3 py-2.5 font-medium">Chế độ</th>
                      <th className="px-3 py-2.5 font-medium">Trạng thái</th>
                      <th className="px-3 py-2.5 font-medium">Tạo lúc</th>
                      <th className="px-3 py-2.5 text-right font-medium">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border tabular-nums">
                    {orders.map((order) => (
                      <tr key={order.id} className="hover:bg-bg-elevated/40">
                        <td className="px-3 py-3 font-mono font-medium text-text-primary">
                          #{order.orderCode}
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-text-primary">{order.packageName}</div>
                          <div className="text-[11px] text-text-muted">{order.cafeId}</div>
                        </td>
                        <td className="px-3 py-3 font-semibold text-text-primary">
                          {formatVnd(order.amountVnd)}
                        </td>
                        <td className="px-3 py-3">
                          <Badge
                            variant={
                              order.providerMode === 'payos-sandbox-live' ? 'success' : 'accent'
                            }
                          >
                            {order.providerMode === 'payos-sandbox-live' ? 'Live Sandbox' : 'Simulator'}
                          </Badge>
                        </td>
                        <td className="px-3 py-3">
                          <Badge
                            variant={
                              order.status === 'PAID'
                                ? 'success'
                                : order.status === 'CANCELLED'
                                  ? 'danger'
                                  : 'warning'
                            }
                            dot
                          >
                            {order.status}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 text-text-secondary">
                          {formatDateTime(order.createdAt)}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setActiveOrder(order);
                              setQrModalOpen(true);
                            }}
                          >
                            Xem QR
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 3: API GATEWAY, KAFKA BUS & DOI SOAT */}
      {activeTab === 'ops' && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <p className="text-xs text-text-secondary">
              Trạng thái thời gian thực của API Gateway (:8080), Payment Service (:4002) và Redpanda/Kafka Event Bus (:19092).
            </p>
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              isLoading={isLoadingOps}
              onClick={() => void loadOpsMetrics()}
            >
              Cập nhật trạng thái
            </Button>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {/* Gateway Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-sm">
                  <span>API Gateway (Nginx)</span>
                  <Badge variant={gatewayHealth?.status === 'ok' ? 'success' : 'danger'} dot>
                    {gatewayHealth?.status === 'ok' ? 'Online' : 'Offline'}
                  </Badge>
                </CardTitle>
                <CardDescription>Định tuyến 5 services + WS /ws + Rate Limit</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-1.5 text-xs">
                {gatewayHealth?.rateLimits ? (
                  Object.entries(gatewayHealth.rateLimits).map(([zone, rate]) => (
                    <div key={zone} className="flex justify-between">
                      <span className="font-mono text-text-muted">{zone}</span>
                      <span className="font-medium text-text-primary">{rate}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-text-muted">Chạy `docker compose up -d` để bật Gateway :8080.</p>
                )}
              </CardContent>
            </Card>

            {/* Kafka Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5">
                    <Radio className="h-4 w-4 text-accent" />
                    Redpanda / Kafka Bus
                  </span>
                  <Badge variant={kafkaStatus?.connected ? 'success' : 'warning'} dot>
                    {kafkaStatus?.connected ? 'Connected' : 'Disconnected'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Brokers: {kafkaStatus?.brokers?.join(', ') || 'localhost:19092'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {(kafkaStatus?.requiredTopics ?? [
                    'payment.order.verified',
                    'rental.entitlement.updated',
                    'cafe.layout.published',
                    'system.audit.logged',
                  ]).map((topic) => {
                    const ready = kafkaStatus?.existingTopics?.includes(topic);
                    return (
                      <Badge key={topic} variant={ready ? 'success' : 'neutral'}>
                        {topic}
                      </Badge>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-text-muted">
                    Sự kiện đã phát: <strong>{kafkaStatus?.publishedCount ?? 0}</strong>
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={isPingingKafka}
                    leftIcon={<Send className="h-3.5 w-3.5" />}
                    onClick={handlePingKafka}
                  >
                    Ping Kafka
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Reconciliation Card */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-success" />
                    Đối soát Order ↔ Entitlement
                  </span>
                  <Badge variant={reconciliation?.consistent ? 'success' : 'warning'} dot>
                    {reconciliation?.consistent ? 'Khớp 100%' : 'Chờ dữ liệu'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  PayOS Mode: {paymentHealth?.payosMode ?? 'unknown'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-1.5 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-text-muted">Đơn PAID / Tổng đơn</span>
                  <span className="font-medium text-text-primary">
                    {reconciliation?.orders.paid ?? 0} / {reconciliation?.orders.total ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Entitlements ACTIVE / Tổng</span>
                  <span className="font-medium text-text-primary">
                    {reconciliation?.entitlements.active ?? 0} /{' '}
                    {reconciliation?.entitlements.total ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Webhook replay bị chặn</span>
                  <span className="font-medium text-success">
                    {reconciliation?.webhooks.duplicateReplaysBlocked ?? 0}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-muted">Tổng doanh thu (VNĐ)</span>
                  <span className="font-semibold text-accent">
                    {formatVnd(reconciliation?.orders.totalPaidAmountVnd ?? 0)}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {gatewayHealth?.routes && !Array.isArray(gatewayHealth.routes) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <CheckCircle2 className="h-4 w-4 text-success" />
                  Bản đồ định tuyến API Gateway (5 Services + WebSocket)
                </CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2 text-xs">
                {Object.entries(gatewayHealth.routes).map(([name, mapping]) => (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-[8px] border border-border bg-bg-base/50 px-3 py-2"
                  >
                    <span className="font-semibold text-text-primary">{name}</span>
                    <span className="font-mono text-[11px] text-text-secondary">{mapping}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Modal QR PayOS */}
      <PayOsQrModal
        order={activeOrder}
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onOrderUpdated={handleOrderUpdated}
      />
    </div>
  );
}

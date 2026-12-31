// Dich vu goi API Payment Service & Gateway qua Nginx API Gateway (/api/payments/*)
import { apiClient } from '@/shared/lib/api-client';
import type { EntitlementStatus, PaymentOrderStatus } from '@/shared/types/contracts';

export type PayOsProviderMode = 'payos-sandbox-live' | 'sandbox-simulator';

export interface PayOsBankTransferInfo {
  bin: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  transferContent: string;
}

export interface PaymentOrderDto {
  id: string;
  orderCode: number;
  userId: string;
  cafeId: string;
  packageId: string;
  packageName: string;
  amountVnd: number;
  durationMinutes: number;
  status: PaymentOrderStatus;
  providerMode: PayOsProviderMode;
  payosPaymentLinkId: string;
  checkoutUrl: string;
  qrCode: string;
  bankInfo: PayOsBankTransferInfo;
  expiresAt: string;
  paidAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrderRequestDto {
  userId: string;
  cafeId: string;
  packageId: string;
  packageName?: string;
  amountVnd: number;
  durationMinutes: number;
}

export interface EntitlementCheckResponseDto {
  authorized: boolean;
  remainingSeconds: number;
  entitlement: {
    id: string;
    orderId: string;
    userId: string;
    cafeId: string;
    status: EntitlementStatus;
    startsAt: string;
    expiresAt: string;
  } | null;
}

export interface KafkaBusStatusDto {
  enabled: boolean;
  connected: boolean;
  brokers: string[];
  requiredTopics: string[];
  existingTopics: string[];
  publishedCount: number;
  lastPublishedAt: string | null;
  lastError: string | null;
}

export interface GatewayHealthDto {
  status: string;
  service: string;
  version?: string;
  owner?: string;
  routes?: Record<string, string> | string[];
  rateLimits?: Record<string, string>;
}

export interface PaymentHealthDto {
  status: string;
  service: string;
  owner: string;
  payosMode: PayOsProviderMode;
  kafka: {
    enabled: boolean;
    connected: boolean;
    brokers: string[];
    topicsReady: boolean;
    publishedCount: number;
  };
  uptimeSec: number;
}

export interface ReconciliationSummaryDto {
  generatedAt: string;
  orders: {
    total: number;
    paid: number;
    pending: number;
    cancelled: number;
    totalPaidAmountVnd: number;
  };
  entitlements: {
    total: number;
    active: number;
    expired: number;
  };
  webhooks: {
    totalReceived: number;
    duplicateReplaysBlocked: number;
    invalidSignaturesBlocked: number;
  };
  kafka: {
    connected: boolean;
    publishedCount: number;
    topicsReady: boolean;
  };
  consistent: boolean;
}

export interface SimulatePaymentResponseDto {
  simulated: boolean;
  order: PaymentOrderDto;
  webhook: {
    status: string;
    entitlementGranted: boolean;
    entitlementId: string | null;
    kafkaPublished: {
      paymentVerified: boolean;
      entitlementUpdated: boolean;
    };
  };
}

export const paymentApi = {
  async createOrder(dto: CreateOrderRequestDto): Promise<PaymentOrderDto> {
    const res = await apiClient.post<PaymentOrderDto>(`${apiClient.routes.PAYMENTS}/orders`, dto);
    return res.data;
  },

  async listOrders(userId?: string): Promise<PaymentOrderDto[]> {
    const qs = userId ? `?userId=${encodeURIComponent(userId)}` : '';
    const res = await apiClient.get<{ items: PaymentOrderDto[] }>(
      `${apiClient.routes.PAYMENTS}/orders${qs}`,
    );
    return res.data.items;
  },

  async getOrder(orderCode: number): Promise<PaymentOrderDto> {
    const res = await apiClient.get<PaymentOrderDto>(
      `${apiClient.routes.PAYMENTS}/orders/${orderCode}`,
    );
    return res.data;
  },

  async cancelOrder(orderCode: number): Promise<PaymentOrderDto> {
    const res = await apiClient.post<PaymentOrderDto>(
      `${apiClient.routes.PAYMENTS}/orders/${orderCode}/cancel`,
      { reason: 'Người dùng hủy từ giao diện PayOS Sandbox' },
    );
    return res.data;
  },

  async simulateSandboxPayment(orderCode: number): Promise<SimulatePaymentResponseDto> {
    const res = await apiClient.post<SimulatePaymentResponseDto>(
      `${apiClient.routes.PAYMENTS}/orders/${orderCode}/simulate-sandbox-payment`,
      {},
    );
    return res.data;
  },

  async checkEntitlement(userId: string, cafeId: string): Promise<EntitlementCheckResponseDto> {
    const qs = `?userId=${encodeURIComponent(userId)}&cafeId=${encodeURIComponent(cafeId)}`;
    const res = await apiClient.get<EntitlementCheckResponseDto>(
      `${apiClient.routes.PAYMENTS}/entitlements/check${qs}`,
    );
    return res.data;
  },

  async getPaymentHealth(): Promise<PaymentHealthDto> {
    const res = await apiClient.get<PaymentHealthDto>(`${apiClient.routes.PAYMENTS}/health`, {
      skipAuth: true,
    });
    return res.data;
  },

  async getGatewayHealth(): Promise<GatewayHealthDto> {
    const res = await apiClient.get<GatewayHealthDto>(apiClient.routes.HEALTH, {
      skipAuth: true,
    });
    return res.data;
  },

  async getKafkaStatus(): Promise<KafkaBusStatusDto> {
    const res = await apiClient.get<KafkaBusStatusDto>(
      `${apiClient.routes.PAYMENTS}/kafka/status`,
    );
    return res.data;
  },

  async pingKafka(): Promise<{ published: boolean; topic: string; eventId: string; bus: KafkaBusStatusDto }> {
    const res = await apiClient.post<{
      published: boolean;
      topic: string;
      eventId: string;
      bus: KafkaBusStatusDto;
    }>(`${apiClient.routes.PAYMENTS}/kafka/ping`, {
      message: 'Kiểm tra kết nối Kafka Bus từ giao diện Mod 5',
    });
    return res.data;
  },

  async getReconciliationSummary(): Promise<ReconciliationSummaryDto> {
    const res = await apiClient.get<ReconciliationSummaryDto>(
      `${apiClient.routes.PAYMENTS}/reconciliation/summary`,
    );
    return res.data;
  },
};

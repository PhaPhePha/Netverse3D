import { Injectable, Logger } from '@nestjs/common';
import PayOS from '@payos/node';
import {
  hasRealPayOsCredentials,
  loadPaymentConfig,
} from '../config/payment.config';
import {
  PayOsBankTransferInfo,
  PayOsProviderMode,
} from '../domain/payment.types';
import { buildVietQrPayload } from './vietqr.util';

export interface CreatePayOsLinkInput {
  orderCode: number;
  amountVnd: number;
  description: string;
  itemName: string;
  expiresAtUnix: number;
}

export interface CreatePayOsLinkResult {
  providerMode: PayOsProviderMode;
  payosPaymentLinkId: string;
  checkoutUrl: string;
  qrCode: string;
  bankInfo: PayOsBankTransferInfo;
}

const VIET_BANK_NAMES: Record<string, string> = {
  '970422': 'MB Bank (Quân Đội)',
  '970436': 'Vietcombank',
  '970415': 'VietinBank',
  '970418': 'BIDV',
  '970407': 'Techcombank',
  '970416': 'ACB',
  '970423': 'TPBank',
  '970432': 'VPBank',
};

/**
 * Wraps official `@payos/node` SDK for Sandbox & Production checkout link/QR generation.
 * Falls back cleanly to a standards-compliant VietQR Sandbox Simulator when keys are placeholders.
 */
@Injectable()
export class PayOsClientService {
  private readonly logger = new Logger(PayOsClientService.name);
  private sdkClient: PayOS | null = null;
  private initializedForKey = '';

  private getSdkClient(): PayOS | null {
    const cfg = loadPaymentConfig();
    if (!hasRealPayOsCredentials(cfg)) {
      return null;
    }

    const fingerprint = `${cfg.payosClientId}:${cfg.payosApiKey}:${cfg.payosChecksumKey}`;
    if (!this.sdkClient || this.initializedForKey !== fingerprint) {
      this.sdkClient = new PayOS(
        cfg.payosClientId,
        cfg.payosApiKey,
        cfg.payosChecksumKey,
      );
      this.initializedForKey = fingerprint;
    }

    return this.sdkClient;
  }

  getProviderMode(): PayOsProviderMode {
    return hasRealPayOsCredentials(loadPaymentConfig())
      ? 'payos-sandbox-live'
      : 'sandbox-simulator';
  }

  async createPaymentLink(input: CreatePayOsLinkInput): Promise<CreatePayOsLinkResult> {
    const cfg = loadPaymentConfig();
    const safeDesc = input.description.slice(0, 25);
    const client = this.getSdkClient();

    if (client) {
      try {
        const response = await client.createPaymentLink({
          orderCode: input.orderCode,
          amount: input.amountVnd,
          description: safeDesc,
          returnUrl: cfg.payosReturnUrl,
          cancelUrl: cfg.payosCancelUrl,
          expiredAt: input.expiresAtUnix,
          items: [
            {
              name: input.itemName,
              quantity: 1,
              price: input.amountVnd,
            },
          ],
        });

        return {
          providerMode: 'payos-sandbox-live',
          payosPaymentLinkId: response.paymentLinkId,
          checkoutUrl: response.checkoutUrl,
          qrCode: response.qrCode,
          bankInfo: {
            bin: response.bin,
            bankName: VIET_BANK_NAMES[response.bin] || `VietQR BIN ${response.bin}`,
            accountNumber: response.accountNumber,
            accountName: response.accountName,
            transferContent: response.description,
          },
        };
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `PayOS Sandbox API call failed (${message}); falling back to sandbox-simulator QR.`,
        );
      }
    }

    return this.buildSimulatorPaymentLink(input.orderCode, input.amountVnd, safeDesc);
  }

  async cancelPaymentLink(orderCode: number, reason = 'Cancelled by user'): Promise<void> {
    const client = this.getSdkClient();
    if (!client) {
      return;
    }
    try {
      await client.cancelPaymentLink(orderCode, reason);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.logger.warn(`PayOS cancelPaymentLink(${orderCode}) warning: ${message}`);
    }
  }

  private buildSimulatorPaymentLink(
    orderCode: number,
    amountVnd: number,
    description: string,
  ): CreatePayOsLinkResult {
    const bin = '970422';
    const accountNumber = '080206006982';
    const accountName = 'NETVERSE3D PAYOS SANDBOX';
    const transferContent = description || `NV3D ${orderCode}`;

    const qrCode = buildVietQrPayload({
      bin,
      accountNumber,
      amountVnd,
      description: transferContent,
    });

    return {
      providerMode: 'sandbox-simulator',
      payosPaymentLinkId: `sandbox-link-${orderCode}`,
      checkoutUrl: `https://pay.payos.vn/web/sandbox-${orderCode}`,
      qrCode,
      bankInfo: {
        bin,
        bankName: VIET_BANK_NAMES[bin],
        accountNumber,
        accountName,
        transferContent,
      },
    };
  }
}

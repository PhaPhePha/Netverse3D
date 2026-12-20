import { Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import * as Minio from 'minio';
import { Readable } from 'stream';
import { BusinessMinioConfig } from '../config/business.config';

export const MINIO_CLIENT = 'NETVERSE_MINIO_CLIENT';
export const MINIO_CONFIG = 'NETVERSE_MINIO_CONFIG';

export interface MinioUploadResult {
  bucket: string;
  objectKey: string;
  etag: string;
  publicUrl: string;
}

export interface MinioHealthStatus {
  connected: boolean;
  endpoint: string;
  assetsBucket: string;
  assetsBucketReady: boolean;
  error?: string;
}

@Injectable()
export class MinioStorageService implements OnModuleInit {
  private readonly logger = new Logger(MinioStorageService.name);

  constructor(
    @Inject(MINIO_CLIENT) private readonly client: Minio.Client,
    @Inject(MINIO_CONFIG) private readonly config: BusinessMinioConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    if ((process.env.MINIO_AUTO_INIT ?? 'true').toLowerCase() === 'false') {
      return;
    }

    try {
      await this.ensureBucket(this.config.assetsBucket);
      this.logger.log(
        `MinIO connected (${this.config.endPoint}:${this.config.port}), bucket '${this.config.assetsBucket}' ready.`,
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown MinIO error';
      this.logger.warn(
        `MinIO unavailable at startup (${this.config.endPoint}:${this.config.port}): ${message}`,
      );
    }
  }

  getDefaultAssetsBucket(): string {
    return this.config.assetsBucket;
  }

  getTtsBucket(): string {
    return this.config.ttsBucket;
  }

  async ensureBucket(bucketName: string = this.config.assetsBucket): Promise<boolean> {
    const exists = await this.client.bucketExists(bucketName);
    if (!exists) {
      await this.client.makeBucket(bucketName, 'us-east-1');
    }
    return true;
  }

  async uploadObject(
    objectKey: string,
    payload: Buffer | Readable,
    contentType = 'application/octet-stream',
    bucketName: string = this.config.assetsBucket,
  ): Promise<MinioUploadResult> {
    await this.ensureBucket(bucketName);

    const size = Buffer.isBuffer(payload) ? payload.length : undefined;
    const result = await this.client.putObject(bucketName, objectKey, payload, size, {
      'Content-Type': contentType,
    });

    return {
      bucket: bucketName,
      objectKey,
      etag: result.etag,
      publicUrl: this.getPublicObjectUrl(objectKey, bucketName),
    };
  }

  async getPresignedDownloadUrl(
    objectKey: string,
    expirySec = 3600,
    bucketName: string = this.config.assetsBucket,
  ): Promise<string> {
    return this.client.presignedGetObject(bucketName, objectKey, expirySec);
  }

  async getPresignedUploadUrl(
    objectKey: string,
    expirySec = 900,
    bucketName: string = this.config.assetsBucket,
  ): Promise<string> {
    await this.ensureBucket(bucketName);
    return this.client.presignedPutObject(bucketName, objectKey, expirySec);
  }

  async statObject(
    objectKey: string,
    bucketName: string = this.config.assetsBucket,
  ): Promise<Minio.BucketItemStat> {
    return this.client.statObject(bucketName, objectKey);
  }

  async deleteObject(
    objectKey: string,
    bucketName: string = this.config.assetsBucket,
  ): Promise<void> {
    await this.client.removeObject(bucketName, objectKey);
  }

  getPublicObjectUrl(
    objectKey: string,
    bucketName: string = this.config.assetsBucket,
  ): string {
    const base = this.config.publicBaseUrl.replace(/\/+$/, '');
    const normalizedKey = objectKey.replace(/^\/+/, '');
    return `${base}/${bucketName}/${normalizedKey}`;
  }

  async checkHealth(): Promise<MinioHealthStatus> {
    const endpoint = `${this.config.endPoint}:${this.config.port}`;
    try {
      const assetsBucketReady = await this.client.bucketExists(this.config.assetsBucket);
      return {
        connected: true,
        endpoint,
        assetsBucket: this.config.assetsBucket,
        assetsBucketReady,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown MinIO error';
      return {
        connected: false,
        endpoint,
        assetsBucket: this.config.assetsBucket,
        assetsBucketReady: false,
        error: message,
      };
    }
  }
}

import { Global, Module } from '@nestjs/common';
import * as Minio from 'minio';
import { loadBusinessConfig } from '../config/business.config';
import {
  MINIO_CLIENT,
  MINIO_CONFIG,
  MinioStorageService,
} from './minio.service';

@Global()
@Module({
  providers: [
    {
      provide: MINIO_CONFIG,
      useFactory: () => loadBusinessConfig().minio,
    },
    {
      provide: MINIO_CLIENT,
      useFactory: () => {
        const config = loadBusinessConfig().minio;
        return new Minio.Client({
          endPoint: config.endPoint,
          port: config.port,
          useSSL: config.useSSL,
          accessKey: config.accessKey,
          secretKey: config.secretKey,
        });
      },
    },
    MinioStorageService,
  ],
  exports: [MINIO_CLIENT, MINIO_CONFIG, MinioStorageService],
})
export class MinioStorageModule {}

import * as Minio from 'minio';
import { BusinessMinioConfig } from '../config/business.config';
import { MinioStorageService } from './minio.service';

describe('MinioStorageService', () => {
  const config: BusinessMinioConfig = {
    endPoint: 'localhost',
    port: 9000,
    useSSL: false,
    accessKey: 'netverse_minio',
    secretKey: 'netverse_minio_pass',
    assetsBucket: 'netverse-assets',
    ttsBucket: 'netverse-tts-audio',
    publicBaseUrl: 'http://localhost:9000',
  };

  function createMockMinioClient() {
    return {
      bucketExists: jest.fn(),
      makeBucket: jest.fn(),
      putObject: jest.fn(),
      presignedGetObject: jest.fn(),
      presignedPutObject: jest.fn(),
      statObject: jest.fn(),
      removeObject: jest.fn(),
    } as unknown as jest.Mocked<Minio.Client>;
  }

  it('creates missing bucket on ensureBucket and uploads GLB buffer', async () => {
    const client = createMockMinioClient();
    client.bucketExists.mockResolvedValue(false);
    client.makeBucket.mockResolvedValue(undefined);
    client.putObject.mockResolvedValue({ etag: 'etag-123', versionId: null });

    const service = new MinioStorageService(client, config);
    const buffer = Buffer.from('glTF-binary-mock');
    const result = await service.uploadObject(
      'models/pc-station.glb',
      buffer,
      'model/gltf-binary',
    );

    expect(client.makeBucket).toHaveBeenCalledWith('netverse-assets', 'us-east-1');
    expect(client.putObject).toHaveBeenCalledWith(
      'netverse-assets',
      'models/pc-station.glb',
      buffer,
      buffer.length,
      { 'Content-Type': 'model/gltf-binary' },
    );
    expect(result).toEqual({
      bucket: 'netverse-assets',
      objectKey: 'models/pc-station.glb',
      etag: 'etag-123',
      publicUrl: 'http://localhost:9000/netverse-assets/models/pc-station.glb',
    });
  });

  it('generates presigned download URL and reports healthy bucket status', async () => {
    const client = createMockMinioClient();
    client.bucketExists.mockResolvedValue(true);
    client.presignedGetObject.mockResolvedValue(
      'http://localhost:9000/netverse-assets/models/desk.glb?sig=abc',
    );

    const service = new MinioStorageService(client, config);
    const url = await service.getPresignedDownloadUrl('models/desk.glb', 600);
    const health = await service.checkHealth();

    expect(url).toContain('models/desk.glb');
    expect(health).toEqual({
      connected: true,
      endpoint: 'localhost:9000',
      assetsBucket: 'netverse-assets',
      assetsBucketReady: true,
    });
  });
});

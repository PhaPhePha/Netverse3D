// Module NestJS cua Mod 3: gom cac controller va service quan ly Avatar, Tiem Net va Social
import { Module } from '@nestjs/common';
import { AvatarsController } from './controllers/avatars.controller';
import { CafesController } from './controllers/cafes.controller';
import { AvatarsService } from './services/avatars.service';

@Module({
  controllers: [AvatarsController, CafesController],
  providers: [AvatarsService],
  exports: [AvatarsService],
})
export class CafeSocialPackageModule {}

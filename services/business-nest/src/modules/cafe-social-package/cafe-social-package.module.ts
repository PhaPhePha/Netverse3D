// Module NestJS cua Mod 3: gom cac controller va service quan ly Avatar, Tiem Net va Presence
import { Module } from '@nestjs/common';
import { AvatarsController } from './controllers/avatars.controller';
import { CafesController } from './controllers/cafes.controller';
import { AvatarsService } from './services/avatars.service';
import { CafesService } from './services/cafes.service';
import { RoomPresenceService } from './services/room-presence.service';

@Module({
  controllers: [AvatarsController, CafesController],
  providers: [AvatarsService, CafesService, RoomPresenceService],
  exports: [AvatarsService, CafesService, RoomPresenceService],
})
export class CafeSocialPackageModule {}

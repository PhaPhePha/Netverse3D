// Service xu ly danh sach preset avatar va luu lua chon avatar cua nguoi choi
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UserEntity } from '../../../database/entities/user.entity';
import {
  AVATAR_PRESETS,
  AvatarPresetItem,
  findAvatarPresetById,
  isValidAvatarPresetId,
} from '../constants/avatar-presets';
import { UpdateAvatarDto } from '../dto/update-avatar.dto';

export interface UserAvatarProfileResult {
  userId: string;
  username: string;
  email: string;
  displayName: string | null;
  role: string;
  avatarId: string;
  preset: AvatarPresetItem;
  updatedAt: string;
}

@Injectable()
export class AvatarsService {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
  ) {}

  // Tra ve toan bo danh muc preset avatar 3D duoc phe duyet
  listPresets(): readonly AvatarPresetItem[] {
    return AVATAR_PRESETS;
  }

  // Lay thong tin avatar hien tai cua nguoi dung tu bang business.users
  async getMyAvatar(userId: string): Promise<UserAvatarProfileResult> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy thông tin tài khoản người dùng.',
      });
    }

    return this.toProfileResult(user);
  }

  // Kiem tra preset hop le roi cap nhat avatar_id va display_name (neu co)
  async updateMyAvatar(
    userId: string,
    dto: UpdateAvatarDto,
  ): Promise<UserAvatarProfileResult> {
    const normalizedAvatarId = dto.avatarId.trim();
    if (!isValidAvatarPresetId(normalizedAvatarId)) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: `Mẫu avatar "${normalizedAvatarId}" không nằm trong danh sách preset hợp lệ.`,
      });
    }

    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy thông tin tài khoản người dùng.',
      });
    }

    user.avatarId = normalizedAvatarId;
    if (dto.displayName !== undefined) {
      user.displayName = dto.displayName.trim();
    }

    const saved = await this.userRepository.save(user);
    return this.toProfileResult(saved);
  }

  private toProfileResult(user: UserEntity): UserAvatarProfileResult {
    return {
      userId: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      role: user.role?.code ?? 'PLAYER',
      avatarId: user.avatarId,
      preset: findAvatarPresetById(user.avatarId),
      updatedAt: user.updatedAt ? user.updatedAt.toISOString() : new Date().toISOString(),
    };
  }
}

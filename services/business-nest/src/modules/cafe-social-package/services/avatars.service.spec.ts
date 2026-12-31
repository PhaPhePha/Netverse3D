// Unit test cho AvatarsService: lay danh sach preset, xem va cap nhat avatar
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Repository } from 'typeorm';
import { UserEntity } from '../../../database/entities/user.entity';
import { AVATAR_PRESETS } from '../constants/avatar-presets';
import { AvatarsService } from './avatars.service';

function createMockUser(overrides: Partial<UserEntity> = {}): UserEntity {
  const now = new Date('2026-12-27T10:00:00.000Z');
  return {
    id: 'user-uuid-001',
    username: 'phucan',
    email: 'phucan@netverse3d.local',
    passwordHash: 'hashed',
    displayName: 'Phúc An',
    avatarId: 'avatar-default-01',
    roleId: 'role-uuid-player',
    role: { id: 'role-uuid-player', code: 'PLAYER', description: 'Player' },
    status: 'ACTIVE',
    suspendedReason: null,
    lastLoginAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  } as UserEntity;
}

describe('AvatarsService (Mod 3 - KAN-19)', () => {
  let service: AvatarsService;
  let userRepo: jest.Mocked<Pick<Repository<UserEntity>, 'findOne' | 'save'>>;

  beforeEach(() => {
    userRepo = {
      findOne: jest.fn(),
      save: jest.fn(),
    };
    service = new AvatarsService(userRepo as unknown as Repository<UserEntity>);
  });

  it('tra ve danh sach preset avatar co it nhat 4 mau va co mau mac dinh', () => {
    const presets = service.listPresets();
    expect(presets.length).toBeGreaterThanOrEqual(4);
    expect(presets.some((item) => item.isDefault)).toBe(true);
    expect(presets).toEqual(AVATAR_PRESETS);
  });

  it('lay thanh cong thong tin avatar hien tai cua nguoi dung', async () => {
    userRepo.findOne.mockResolvedValue(createMockUser({ avatarId: 'avatar_cyber_01' }));

    const result = await service.getMyAvatar('user-uuid-001');

    expect(result.userId).toBe('user-uuid-001');
    expect(result.avatarId).toBe('avatar_cyber_01');
    expect(result.preset.name).toBe('Cyber Runner');
  });

  it('bao loi RESOURCE_NOT_FOUND khi khong tim thay nguoi dung', async () => {
    userRepo.findOne.mockResolvedValue(null);

    await expect(service.getMyAvatar('missing-user')).rejects.toThrow(NotFoundException);
  });

  it('cap nhat avatarId hop le va displayName moi vao repository', async () => {
    const existing = createMockUser();
    userRepo.findOne.mockResolvedValue(existing);
    userRepo.save.mockImplementation(async (entity) => entity as UserEntity);

    const updated = await service.updateMyAvatar('user-uuid-001', {
      avatarId: 'avatar_tech_03',
      displayName: '  An Dev  ',
    });

    expect(userRepo.save).toHaveBeenCalledTimes(1);
    expect(updated.avatarId).toBe('avatar_tech_03');
    expect(updated.displayName).toBe('An Dev');
    expect(updated.preset.id).toBe('avatar_tech_03');
  });

  it('tu choi ma preset avatar khong hop le voi BadRequestException', async () => {
    await expect(
      service.updateMyAvatar('user-uuid-001', { avatarId: 'custom-hack-avatar' }),
    ).rejects.toThrow(BadRequestException);

    expect(userRepo.findOne).not.toHaveBeenCalled();
    expect(userRepo.save).not.toHaveBeenCalled();
  });
});

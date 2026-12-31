// Unit test cho CafesService va QueryCafesDto (KAN-19)
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { JwtClaims } from '../../../common/contracts/jwt-claims.interface';
import { CafeLayoutEntity } from '../../../database/entities/cafe-layout.entity';
import { CafeEntity } from '../../../database/entities/cafe.entity';
import { UserEntity } from '../../../database/entities/user.entity';
import { QueryCafesDto } from '../dto/query-cafes.dto';
import { UpdateCafeDto } from '../dto/update-cafe.dto';
import { CafesService, slugifyCafeName } from './cafes.service';
import { RoomPresenceService } from './room-presence.service';

const CAFE_UUID_1 = '11111111-1111-4111-8111-111111111111';
const CAFE_UUID_2 = '22222222-2222-4222-8222-222222222222';
const OWNER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_OWNER_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

function createClaims(overrides: Partial<JwtClaims> = {}): JwtClaims {
  return {
    sub: OWNER_ID,
    username: 'owner01',
    role: 'OWNER',
    ...overrides,
  };
}

function createMockCafe(overrides: Partial<CafeEntity> = {}): CafeEntity {
  const now = new Date('2026-12-27T10:00:00.000Z');
  return {
    id: CAFE_UUID_1,
    ownerId: OWNER_ID,
    owner: { id: OWNER_ID, username: 'owner01' } as UserEntity,
    name: 'CyberZone Quận 1',
    slug: 'cyberzone-q1',
    description: 'Tiệm net demo',
    thumbnailUrl: null,
    maxCapacity: 100,
    status: 'PUBLISHED',
    isOpen: true,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  } as CafeEntity;
}

function createMockQueryBuilder(rows: CafeEntity[], total: number) {
  const qb = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([rows, total]),
    getMany: jest.fn().mockResolvedValue(rows),
  };
  return qb;
}

describe('QueryCafesDto & CafesService (Mod 3 - KAN-19)', () => {
  let service: CafesService;
  let cafeRepo: {
    createQueryBuilder: jest.Mock;
    find: jest.Mock;
    findOne: jest.Mock;
    create: jest.Mock;
    save: jest.Mock;
    delete: jest.Mock;
  };
  let layoutRepo: { find: jest.Mock };
  let presenceService: { getPresenceMap: jest.Mock; getPresence: jest.Mock };

  beforeEach(() => {
    cafeRepo = {
      createQueryBuilder: jest.fn(),
      find: jest.fn(),
      findOne: jest.fn(),
      create: jest.fn((input: Partial<CafeEntity>) => input as CafeEntity),
      save: jest.fn(async (entity: CafeEntity) => entity),
      delete: jest.fn(),
    };
    layoutRepo = {
      find: jest.fn().mockResolvedValue([]),
    };
    presenceService = {
      getPresenceMap: jest.fn().mockResolvedValue(new Map()),
      getPresence: jest.fn().mockResolvedValue({ onlinePlayers: 0, occupiedSeats: 0 }),
    };

    service = new CafesService(
      cafeRepo as unknown as Repository<CafeEntity>,
      layoutRepo as unknown as Repository<CafeLayoutEntity>,
      presenceService as unknown as RoomPresenceService,
    );
  });

  describe('QueryCafesDto boolean transforms', () => {
    it('giu nguyen undefined khi khong truyen includeClosed hoac availableOnly', () => {
      const dto = plainToInstance(QueryCafesDto, {});
      expect(dto.includeClosed).toBeUndefined();
      expect(dto.availableOnly).toBeUndefined();

      const emptyDto = plainToInstance(QueryCafesDto, { includeClosed: '', availableOnly: '' });
      expect(emptyDto.includeClosed).toBeUndefined();
      expect(emptyDto.availableOnly).toBeUndefined();
    });

    it('chuyen dung chuoi true/false/1/0 sang boolean', () => {
      expect(plainToInstance(QueryCafesDto, { includeClosed: 'false' }).includeClosed).toBe(false);
      expect(plainToInstance(QueryCafesDto, { includeClosed: '0' }).includeClosed).toBe(false);
      expect(plainToInstance(QueryCafesDto, { includeClosed: 'true' }).includeClosed).toBe(true);
      expect(plainToInstance(QueryCafesDto, { availableOnly: '1' }).availableOnly).toBe(true);
    });
  });

  describe('slugifyCafeName', () => {
    it('chuyen ten tieng Viet co dau thanh slug kebab-case khong dau', () => {
      expect(slugifyCafeName('Tiệm Net Đêm Quận 1!')).toBe('tiem-net-dem-quan-1');
      expect(slugifyCafeName('***')).toBe('netverse-cafe');
    });
  });

  describe('discoverCafes', () => {
    it('phan trang o muc DB va ghep du lieu Redis + totalSeats (fallback 12)', async () => {
      const cafeOpen = createMockCafe({ id: CAFE_UUID_1, slug: 'cyberzone-q1' });
      const cafeClosed = createMockCafe({
        id: CAFE_UUID_2,
        slug: 'orbit-arena',
        status: 'CLOSED',
        isOpen: false,
      });
      const qb = createMockQueryBuilder([cafeOpen, cafeClosed], 15);
      cafeRepo.createQueryBuilder.mockReturnValue(
        qb as unknown as SelectQueryBuilder<CafeEntity>,
      );
      presenceService.getPresenceMap.mockResolvedValue(
        new Map([
          [CAFE_UUID_1, { onlinePlayers: 10, occupiedSeats: 4 }],
          [CAFE_UUID_2, { onlinePlayers: 0, occupiedSeats: 0 }],
        ]),
      );
      layoutRepo.find.mockResolvedValue([
        { cafeId: CAFE_UUID_1, totalSeats: 24, status: 'PUBLISHED', version: 2 } as CafeLayoutEntity,
      ]);

      const query = plainToInstance(QueryCafesDto, { page: '2', limit: '5', search: '  net  ' });
      const result = await service.discoverCafes(query);

      expect(qb.where).toHaveBeenCalledWith('cafe.status IN (:...statuses)', {
        statuses: ['PUBLISHED', 'CLOSED'],
      });
      expect(qb.andWhere).toHaveBeenCalledWith(
        '(cafe.name ILIKE :kw OR cafe.slug ILIKE :kw OR cafe.description ILIKE :kw)',
        { kw: '%net%' },
      );
      expect(qb.skip).toHaveBeenCalledWith(5);
      expect(qb.take).toHaveBeenCalledWith(5);
      expect(qb.getManyAndCount).toHaveBeenCalledTimes(1);
      expect(result.meta).toEqual({ page: 2, limit: 5, totalItems: 15, totalPages: 3 });
      expect(result.data[0].onlinePlayers).toBe(10);
      expect(result.data[0].totalSeats).toBe(24);
      expect(result.data[0].canJoin).toBe(true);
      expect(result.data[1].totalSeats).toBe(12);
      expect(result.data[1].canJoin).toBe(false);
    });

    it('loc chi PUBLISHED khi includeClosed=false', async () => {
      const qb = createMockQueryBuilder([], 0);
      cafeRepo.createQueryBuilder.mockReturnValue(
        qb as unknown as SelectQueryBuilder<CafeEntity>,
      );

      await service.discoverCafes(plainToInstance(QueryCafesDto, { includeClosed: 'false' }));

      expect(qb.where).toHaveBeenCalledWith('cafe.status IN (:...statuses)', {
        statuses: ['PUBLISHED'],
      });
    });

    it('loc bo tiem day phong khi availableOnly=true', async () => {
      const fullCafe = createMockCafe({ id: CAFE_UUID_1, maxCapacity: 20 });
      const freeCafe = createMockCafe({ id: CAFE_UUID_2, slug: 'free-cafe', maxCapacity: 20 });
      const qb = createMockQueryBuilder([fullCafe, freeCafe], 2);
      cafeRepo.createQueryBuilder.mockReturnValue(
        qb as unknown as SelectQueryBuilder<CafeEntity>,
      );
      presenceService.getPresenceMap.mockResolvedValue(
        new Map([
          [CAFE_UUID_1, { onlinePlayers: 20, occupiedSeats: 12 }],
          [CAFE_UUID_2, { onlinePlayers: 5, occupiedSeats: 3 }],
        ]),
      );

      const query = plainToInstance(QueryCafesDto, { availableOnly: 'true', page: '1', limit: '12' });
      const result = await service.discoverCafes(query);

      expect(qb.where).toHaveBeenCalledWith('cafe.status = :status', { status: 'PUBLISHED' });
      expect(qb.andWhere).toHaveBeenCalledWith('cafe.isOpen = :isOpen', { isOpen: true });
      expect(qb.take).toHaveBeenCalledWith(200);
      expect(result.meta?.totalItems).toBe(1);
      expect(result.data.map((item) => item.id)).toEqual([CAFE_UUID_2]);
    });
  });

  describe('getCafeByIdOrSlug', () => {
    it('truy van bang id khi dau vao la UUID va bang slug khi khong phai UUID', async () => {
      cafeRepo.findOne.mockResolvedValue(createMockCafe());
      await service.getCafeByIdOrSlug(CAFE_UUID_1);
      expect(cafeRepo.findOne).toHaveBeenCalledWith({
        where: { id: CAFE_UUID_1 },
        relations: ['owner'],
      });

      await service.getCafeByIdOrSlug('cyberzone-q1');
      expect(cafeRepo.findOne).toHaveBeenCalledWith({
        where: { slug: 'cyberzone-q1' },
        relations: ['owner'],
      });
    });

    it('an tiem PENDING_APPROVAL va chan tiem SUSPENDED tren endpoint cong khai', async () => {
      cafeRepo.findOne.mockResolvedValueOnce(createMockCafe({ status: 'PENDING_APPROVAL' }));
      await expect(service.getCafeByIdOrSlug('draft-cafe')).rejects.toThrow(NotFoundException);

      cafeRepo.findOne.mockResolvedValueOnce(createMockCafe({ status: 'SUSPENDED' }));
      await expect(service.getCafeByIdOrSlug('banned-cafe')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('createCafe', () => {
    it('tao tiem PENDING_APPROVAL va tu them hau to -2 neu slug trung', async () => {
      cafeRepo.findOne
        .mockResolvedValueOnce(createMockCafe({ slug: 'tiem-net-abc' }))
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(createMockCafe({ id: CAFE_UUID_2, slug: 'tiem-net-abc-2', status: 'PENDING_APPROVAL' }));
      cafeRepo.save.mockResolvedValue(
        createMockCafe({ id: CAFE_UUID_2, slug: 'tiem-net-abc-2', status: 'PENDING_APPROVAL' }),
      );

      const created = await service.createCafe(createClaims(), { name: 'Tiệm Net ABC' });

      expect(created.slug).toBe('tiem-net-abc-2');
      expect(created.status).toBe('PENDING_APPROVAL');
    });

    it('bao ConflictException khi slug chi dinh da ton tai', async () => {
      cafeRepo.findOne.mockResolvedValue(createMockCafe({ slug: 'taken-slug' }));

      await expect(
        service.createCafe(createClaims(), { name: 'New Cafe', slug: 'taken-slug' }),
      ).rejects.toThrow(ConflictException);
      expect(cafeRepo.save).not.toHaveBeenCalled();
    });

    it('chuyen loi PG 23505 khi save song song thanh ConflictException', async () => {
      cafeRepo.findOne.mockResolvedValue(null);
      cafeRepo.save.mockRejectedValue({ driverError: { code: '23505' } });

      await expect(
        service.createCafe(createClaims(), { name: 'Race Cafe', slug: 'race-cafe' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('updateCafe', () => {
    it('chan nguoi khong phai chu so huu nhung cho phep ADMIN', async () => {
      const cafe = createMockCafe({ ownerId: OWNER_ID });
      cafeRepo.findOne.mockResolvedValue(cafe);

      await expect(
        service.updateCafe(createClaims({ sub: OTHER_OWNER_ID }), CAFE_UUID_1, { name: 'Hack' }),
      ).rejects.toThrow(ForbiddenException);

      const updated = await service.updateCafe(
        createClaims({ sub: OTHER_OWNER_ID, role: 'ADMIN' }),
        CAFE_UUID_1,
        { name: 'Admin Edited' },
      );
      expect(updated.name).toBe('Admin Edited');
    });

    it('chuyen PUBLISHED <-> CLOSED khi dong mo cua va chan mo tiem SUSPENDED', async () => {
      const cafe = createMockCafe({ status: 'PUBLISHED', isOpen: true });
      cafeRepo.findOne.mockResolvedValue(cafe);

      const closed = await service.updateCafe(createClaims(), CAFE_UUID_1, { isOpen: false });
      expect(closed.status).toBe('CLOSED');
      expect(closed.isOpen).toBe(false);

      const reopened = await service.updateCafe(createClaims(), CAFE_UUID_1, { isOpen: true });
      expect(reopened.status).toBe('PUBLISHED');
      expect(reopened.isOpen).toBe(true);

      cafe.status = 'SUSPENDED';
      cafe.isOpen = false;
      await expect(
        service.updateCafe(createClaims(), CAFE_UUID_1, { isOpen: true }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('chap nhan thumbnailUrl rong hoac null tren UpdateCafeDto va chan URL sai', async () => {
      const omittedDto = plainToInstance(UpdateCafeDto, { isOpen: false });
      const emptyDto = plainToInstance(UpdateCafeDto, { thumbnailUrl: '' });
      const nullDto = plainToInstance(UpdateCafeDto, { thumbnailUrl: null });
      const validDto = plainToInstance(UpdateCafeDto, {
        thumbnailUrl: 'http://localhost:9000/netverse-assets/demo.png',
      });
      expect(await validate(omittedDto)).toHaveLength(0);
      expect(await validate(emptyDto)).toHaveLength(0);
      expect(await validate(nullDto)).toHaveLength(0);
      expect(await validate(validDto)).toHaveLength(0);

      const badUrlDto = plainToInstance(UpdateCafeDto, { thumbnailUrl: 'khong-phai-url' });
      const nonStringDto = plainToInstance(UpdateCafeDto, { thumbnailUrl: 123 });
      expect((await validate(badUrlDto)).length).toBeGreaterThan(0);
      expect((await validate(nonStringDto)).length).toBeGreaterThan(0);
    });

    it('xoa duoc mo ta va anh bia khi cap nhat va giu nguyen khi bo qua truong', async () => {
      const cafe = createMockCafe({
        description: 'Mo ta cu',
        thumbnailUrl: 'https://example.com/a.png',
        status: 'PUBLISHED',
        isOpen: true,
      });
      cafeRepo.findOne.mockResolvedValue(cafe);

      const cleared = await service.updateCafe(createClaims(), CAFE_UUID_1, {
        description: '',
        thumbnailUrl: null,
      });
      expect(cafe.description).toBe('');
      expect(cafe.thumbnailUrl).toBeNull();
      expect(cleared.description).toBe('');
      expect(cleared.thumbnailUrl).toBeUndefined();

      cafe.description = 'Mo ta giu lai';
      cafe.thumbnailUrl = 'https://example.com/keep.png';
      const toggled = await service.updateCafe(createClaims(), CAFE_UUID_1, { isOpen: false });
      expect(cafe.description).toBe('Mo ta giu lai');
      expect(cafe.thumbnailUrl).toBe('https://example.com/keep.png');
      expect(toggled.description).toBe('Mo ta giu lai');
      expect(toggled.thumbnailUrl).toBe('https://example.com/keep.png');
    });
  });

  describe('deleteCafe', () => {
    it('chan xoa khi khong dung chu so huu hoac dang co nguoi choi online', async () => {
      cafeRepo.findOne.mockResolvedValue(createMockCafe({ ownerId: OWNER_ID }));
      await expect(
        service.deleteCafe(createClaims({ sub: OTHER_OWNER_ID }), CAFE_UUID_1),
      ).rejects.toThrow(ForbiddenException);

      presenceService.getPresence.mockResolvedValue({ onlinePlayers: 2, occupiedSeats: 1 });
      await expect(service.deleteCafe(createClaims(), CAFE_UUID_1)).rejects.toThrow(
        ConflictException,
      );
      expect(cafeRepo.delete).not.toHaveBeenCalled();
    });

    it('xoa thanh cong khi dung chu so huu va phong trong', async () => {
      cafeRepo.findOne.mockResolvedValue(createMockCafe({ ownerId: OWNER_ID, slug: 'cyberzone-q1' }));
      presenceService.getPresence.mockResolvedValue({ onlinePlayers: 0, occupiedSeats: 0 });

      const result = await service.deleteCafe(createClaims(), CAFE_UUID_1);

      expect(cafeRepo.delete).toHaveBeenCalledWith({ id: CAFE_UUID_1 });
      expect(result).toEqual({ deleted: true, id: CAFE_UUID_1, slug: 'cyberzone-q1' });
    });
  });
});

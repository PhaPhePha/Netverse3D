// Service xu ly CRUD tiem Net co ban (OWNER/ADMIN) va trang Kham pha danh sach tiem (PUBLIC)
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { ApiSuccessResponse, PaginationMeta } from '../../../common/contracts/api-response.interface';
import { JwtClaims } from '../../../common/contracts/jwt-claims.interface';
import { CafeLayoutEntity } from '../../../database/entities/cafe-layout.entity';
import { CafeEntity, CafeStatus } from '../../../database/entities/cafe.entity';
import { CreateCafeDto } from '../dto/create-cafe.dto';
import { QueryCafesDto } from '../dto/query-cafes.dto';
import { UpdateCafeDto } from '../dto/update-cafe.dto';
import { RoomPresenceService } from './room-presence.service';

// So ghe mac dinh khop voi default-cafe-layout.json khi tiem chua publish layout rieng
const DEFAULT_TOTAL_SEATS = 12;
// shortcut: gioi han so tiem quet Redis khi loc availableOnly de tranh tai qua lon
const AVAILABLE_FILTER_SCAN_LIMIT = 200;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Nhan dien loi trung khoa unique (23505) tu PostgreSQL driver error
function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: unknown; driverError?: { code?: unknown } };
  return record.code === '23505' || record.driverError?.code === '23505';
}

export interface CafeSummaryItem {
  id: string;
  slug: string;
  name: string;
  ownerId: string;
  ownerUsername: string;
  description: string;
  thumbnailUrl?: string;
  status: CafeStatus;
  isOpen: boolean;
  onlinePlayers: number;
  maxCapacity: number;
  totalSeats: number;
  occupiedSeats: number;
  canJoin: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DeleteCafeResult {
  deleted: true;
  id: string;
  slug: string;
}

// Chuyen ten tiem Net tieng Viet co dau thanh slug kebab-case khong dau
export function slugifyCafeName(name: string): string {
  const normalized = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);

  return normalized || 'netverse-cafe';
}

@Injectable()
export class CafesService {
  constructor(
    @InjectRepository(CafeEntity)
    private readonly cafeRepository: Repository<CafeEntity>,
    @InjectRepository(CafeLayoutEntity)
    private readonly layoutRepository: Repository<CafeLayoutEntity>,
    private readonly roomPresenceService: RoomPresenceService,
  ) {}

  // Lay danh sach tiem Net cong khai cho trang Kham pha, ghep onlinePlayers tu Redis va phan trang
  async discoverCafes(query: QueryCafesDto): Promise<ApiSuccessResponse<CafeSummaryItem[]>> {
    const page = query.page || 1;
    const limit = query.limit || 12;
    const includeClosed = query.includeClosed ?? true;
    const allowedStatuses: CafeStatus[] = includeClosed ? ['PUBLISHED', 'CLOSED'] : ['PUBLISHED'];

    const qb = this.cafeRepository
      .createQueryBuilder('cafe')
      .leftJoinAndSelect('cafe.owner', 'owner');

    if (query.availableOnly) {
      qb.where('cafe.status = :status', { status: 'PUBLISHED' }).andWhere('cafe.isOpen = :isOpen', {
        isOpen: true,
      });
    } else {
      qb.where('cafe.status IN (:...statuses)', { statuses: allowedStatuses });
    }

    const keyword = query.search?.trim();
    if (keyword) {
      qb.andWhere(
        '(cafe.name ILIKE :kw OR cafe.slug ILIKE :kw OR cafe.description ILIKE :kw)',
        { kw: `%${keyword}%` },
      );
    }

    qb.orderBy('cafe.createdAt', 'DESC');

    if (!query.availableOnly) {
      const [cafes, totalItems] = await qb
        .skip((page - 1) * limit)
        .take(limit)
        .getManyAndCount();
      const pagedData = await this.enrichCafes(cafes);
      const meta: PaginationMeta = {
        page,
        limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      };
      return {
        success: true,
        data: pagedData,
        meta,
        serverTime: new Date().toISOString(),
      };
    }

    // Khi loc availableOnly phai kiem tra onlinePlayers live tu Redis nen quet tap ung vien co gioi han
    const candidates = await qb.take(AVAILABLE_FILTER_SCAN_LIMIT).getMany();
    const enriched = await this.enrichCafes(candidates);
    const filtered = enriched.filter((item) => item.canJoin);
    const totalItems = filtered.length;
    const startIndex = (page - 1) * limit;
    const pagedData = filtered.slice(startIndex, startIndex + limit);

    const meta: PaginationMeta = {
      page,
      limit,
      totalItems,
      totalPages: Math.max(1, Math.ceil(totalItems / limit)),
    };

    return {
      success: true,
      data: pagedData,
      meta,
      serverTime: new Date().toISOString(),
    };
  }

  // Lay toan bo tiem thuoc quyen so huu cua chu tiem hien tai (bao gom ca PENDING_APPROVAL)
  async listMyCafes(user: JwtClaims): Promise<CafeSummaryItem[]> {
    const cafes = await this.cafeRepository.find({
      where: { ownerId: user.sub },
      relations: ['owner'],
      order: { createdAt: 'DESC' },
    });
    return this.enrichCafes(cafes);
  }

  // Xem chi tiet 1 tiem cong khai theo UUID hoac slug (khong de lo tiem chua duyet)
  async getCafeByIdOrSlug(idOrSlug: string): Promise<CafeSummaryItem> {
    const cafe = await this.findCafeEntityOrThrow(idOrSlug);
    if (cafe.status === 'PENDING_APPROVAL') {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy tiệm Net yêu cầu.',
      });
    }
    if (cafe.status === 'SUSPENDED') {
      throw new ForbiddenException({
        code: 'CAFE_SUSPENDED',
        message: 'Tiệm Net hiện đang bị tạm khóa bởi quản trị viên.',
      });
    }
    const [enriched] = await this.enrichCafes([cafe]);
    return enriched;
  }

  // Tao ho so tiem Net moi cho OWNER/ADMIN (mac dinh PENDING_APPROVAL theo SRS FR-M3-07)
  async createCafe(user: JwtClaims, dto: CreateCafeDto): Promise<CafeSummaryItem> {
    const name = dto.name.trim();
    const slug = await this.resolveUniqueSlug(name, dto.slug);

    const entity = this.cafeRepository.create({
      ownerId: user.sub,
      name,
      slug,
      description: dto.description?.trim() ?? '',
      thumbnailUrl: dto.thumbnailUrl?.trim() || null,
      maxCapacity: dto.maxCapacity ?? 100,
      status: 'PENDING_APPROVAL',
      isOpen: dto.isOpen ?? true,
    });

    let saved: CafeEntity;
    try {
      saved = await this.cafeRepository.save(entity);
    } catch (error) {
      if (isPgUniqueViolation(error)) {
        throw new ConflictException({
          code: 'CONFLICT_DUPLICATE',
          message: `Đường dẫn (slug) "${slug}" đã được sử dụng.`,
        });
      }
      throw error;
    }
    const reloaded = await this.cafeRepository.findOne({
      where: { id: saved.id },
      relations: ['owner'],
    });

    const [enriched] = await this.enrichCafes([reloaded ?? saved], user.username);
    return enriched;
  }

  // Cap nhat thong tin co ban & dong/mo cua tiem Net co kiem tra quyen so huu ownerId
  async updateCafe(
    user: JwtClaims,
    idOrSlug: string,
    dto: UpdateCafeDto,
  ): Promise<CafeSummaryItem> {
    const cafe = await this.findCafeEntityOrThrow(idOrSlug);
    this.assertOwnershipOrAdmin(user, cafe);

    if (dto.name !== undefined) {
      cafe.name = dto.name.trim();
    }
    if (dto.description !== undefined) {
      cafe.description = dto.description.trim();
    }
    if (dto.thumbnailUrl !== undefined) {
      cafe.thumbnailUrl = dto.thumbnailUrl ? dto.thumbnailUrl.trim() || null : null;
    }
    if (dto.maxCapacity !== undefined) {
      cafe.maxCapacity = dto.maxCapacity;
    }

    // Chi cho phep chuyen PUBLISHED <-> CLOSED khi tiem da duoc duyet, khong tu mo tiem bi khoa
    if (dto.isOpen !== undefined) {
      if (cafe.status === 'SUSPENDED' && dto.isOpen) {
        throw new ForbiddenException({
          code: 'CAFE_SUSPENDED',
          message: 'Tiệm Net đang bị tạm khóa bởi quản trị viên, không thể mở cửa.',
        });
      }
      cafe.isOpen = dto.isOpen;
      if (cafe.status === 'PUBLISHED' && !dto.isOpen) {
        cafe.status = 'CLOSED';
      } else if (cafe.status === 'CLOSED' && dto.isOpen) {
        cafe.status = 'PUBLISHED';
      }
    }

    const saved = await this.cafeRepository.save(cafe);
    const [enriched] = await this.enrichCafes([saved], user.username);
    return enriched;
  }

  // Xoa tiem Net co ban (kiem tra quyen so huu va chan xoa khi dang co nguoi choi trong phong)
  async deleteCafe(user: JwtClaims, idOrSlug: string): Promise<DeleteCafeResult> {
    const cafe = await this.findCafeEntityOrThrow(idOrSlug);
    this.assertOwnershipOrAdmin(user, cafe);

    const presence = await this.roomPresenceService.getPresence(cafe.id);
    if (presence.onlinePlayers > 0) {
      throw new ConflictException({
        code: 'CONFLICT_DUPLICATE',
        message: 'Không thể xóa tiệm Net khi vẫn còn người chơi đang ở trong phòng.',
      });
    }

    await this.cafeRepository.delete({ id: cafe.id });
    return {
      deleted: true,
      id: cafe.id,
      slug: cafe.slug,
    };
  }

  // Tim tiem theo UUID hoac slug de tranh loi cu phap UUID cua PostgreSQL
  private async findCafeEntityOrThrow(idOrSlug: string): Promise<CafeEntity> {
    const trimmed = idOrSlug.trim();
    const where = UUID_REGEX.test(trimmed) ? { id: trimmed } : { slug: trimmed };
    const cafe = await this.cafeRepository.findOne({
      where,
      relations: ['owner'],
    });

    if (!cafe) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Không tìm thấy tiệm Net yêu cầu.',
      });
    }
    return cafe;
  }

  // Chu tiem chi duoc thao tac tren dung tiem cua minh, ADMIN duoc phep quan tri
  private assertOwnershipOrAdmin(user: JwtClaims, cafe: CafeEntity): void {
    if (user.role === 'ADMIN') return;
    if (cafe.ownerId !== user.sub) {
      throw new ForbiddenException({
        code: 'NOT_OWNED_RESOURCE',
        message: 'Bạn chỉ được thao tác trên tiệm Net thuộc quyền sở hữu của mình.',
      });
    }
  }

  // Kiem tra trung slug neu chu tiem tu dat, hoac tu them hau to -2, -3 neu sinh tu ten tiem
  private async resolveUniqueSlug(name: string, requestedSlug?: string): Promise<string> {
    if (requestedSlug?.trim()) {
      const explicitSlug = requestedSlug.trim().toLowerCase();
      const existing = await this.cafeRepository.findOne({ where: { slug: explicitSlug } });
      if (existing) {
        throw new ConflictException({
          code: 'CONFLICT_DUPLICATE',
          message: `Đường dẫn (slug) "${explicitSlug}" đã được sử dụng.`,
        });
      }
      return explicitSlug;
    }

    const baseSlug = slugifyCafeName(name);
    let candidate = baseSlug;
    let suffix = 2;

    while (await this.cafeRepository.findOne({ where: { slug: candidate } })) {
      candidate = `${baseSlug}-${suffix}`;
      suffix += 1;
    }
    return candidate;
  }

  // Ghep du lieu onlinePlayers (Redis) va totalSeats (cafe_layouts) cho danh sach tiem
  private async enrichCafes(
    cafes: CafeEntity[],
    fallbackOwnerUsername = 'owner',
  ): Promise<CafeSummaryItem[]> {
    if (cafes.length === 0) return [];

    const cafeIds = cafes.map((item) => item.id);
    const [presenceMap, seatCountMap] = await Promise.all([
      this.roomPresenceService.getPresenceMap(cafeIds),
      this.loadPublishedSeatCounts(cafeIds),
    ]);

    return cafes.map((cafe) => {
      const presence = presenceMap.get(cafe.id) ?? { onlinePlayers: 0, occupiedSeats: 0 };
      const totalSeats = seatCountMap.get(cafe.id) ?? DEFAULT_TOTAL_SEATS;
      const occupiedSeats = Math.min(totalSeats, presence.occupiedSeats);
      const canJoin =
        cafe.status === 'PUBLISHED' &&
        cafe.isOpen &&
        presence.onlinePlayers < cafe.maxCapacity;

      return {
        id: cafe.id,
        slug: cafe.slug,
        name: cafe.name,
        ownerId: cafe.ownerId,
        ownerUsername: cafe.owner?.username ?? fallbackOwnerUsername,
        description: cafe.description ?? '',
        ...(cafe.thumbnailUrl ? { thumbnailUrl: cafe.thumbnailUrl } : {}),
        status: cafe.status,
        isOpen: cafe.isOpen,
        onlinePlayers: presence.onlinePlayers,
        maxCapacity: cafe.maxCapacity,
        totalSeats,
        occupiedSeats,
        canJoin,
        createdAt: cafe.createdAt ? cafe.createdAt.toISOString() : new Date().toISOString(),
        updatedAt: cafe.updatedAt ? cafe.updatedAt.toISOString() : new Date().toISOString(),
      };
    });
  }

  // Doc tong so ghe tu layout PUBLISHED moi nhat cua tung tiem trong business.cafe_layouts
  private async loadPublishedSeatCounts(cafeIds: string[]): Promise<Map<string, number>> {
    const result = new Map<string, number>();
    if (cafeIds.length === 0) return result;

    const layouts = await this.layoutRepository.find({
      where: {
        cafeId: In(cafeIds),
        status: 'PUBLISHED',
      },
      order: { version: 'DESC' },
    });

    for (const layout of layouts) {
      if (!result.has(layout.cafeId) && layout.totalSeats > 0) {
        result.set(layout.cafeId, layout.totalSeats);
      }
    }
    return result;
  }
}

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RoleEntity } from '../../database/entities/role.entity';

@Injectable()
export class AuthUserService {
  constructor(
    @InjectRepository(RoleEntity)
    private readonly roleRepository: Repository<RoleEntity>,
  ) {}

  async getStatusSummary() {
    let availableRoles: string[] = ['PLAYER', 'OWNER', 'ADMIN'];
    try {
      const roles = await this.roleRepository.find({ order: { code: 'ASC' } });
      if (roles.length > 0) {
        availableRoles = roles.map((r) => r.code);
      }
    } catch {
      // Fallback to contract roles if DB is initializing
    }

    return {
      module: 'auth-user',
      owner: 'Nguyen Quoc Huy (089205020847)',
      schema: 'business',
      tables: ['business.roles', 'business.users', 'business.refresh_tokens'],
      roles: availableRoles,
      status: 'ready',
      nextMilestone: 'M2: Register, Login, Refresh JWT (HS256) & User Profile',
    };
  }
}

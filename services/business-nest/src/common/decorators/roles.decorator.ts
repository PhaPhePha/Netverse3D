import { SetMetadata } from '@nestjs/common';
import { UserRole } from '../contracts/jwt-claims.interface';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

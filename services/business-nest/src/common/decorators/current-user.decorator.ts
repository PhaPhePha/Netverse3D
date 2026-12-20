import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { JwtClaims } from '../contracts/jwt-claims.interface';

export const CurrentUser = createParamDecorator(
  (field: keyof JwtClaims | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: JwtClaims }>();
    const user = request.user;
    if (!user) {
      return undefined;
    }
    return field ? user[field] : user;
  },
);

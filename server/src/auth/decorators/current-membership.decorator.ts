import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { SchoolMembership } from '@prisma/client';

export const CurrentMembership = createParamDecorator(
  (data: keyof SchoolMembership | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const membership = request.membership;
    return data && membership ? membership[data] : membership;
  },
);

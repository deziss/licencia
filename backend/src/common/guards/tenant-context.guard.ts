import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { SKIP_TENANT_CONTEXT_KEY } from '../decorators/skip-tenant-context.decorator';
import { PlatformRole } from '@prisma/client';

@Injectable()
export class TenantContextGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const skipTenant = this.reflector.getAllAndOverride<boolean>(SKIP_TENANT_CONTEXT_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipTenant) return true;

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) return false;

    // SUPERADMIN can operate without tenant context
    if (user.role === PlatformRole.SUPERADMIN) return true;

    // Resolve tenant from: JWT tenantId > API key tenantId > X-Tenant-Id header
    const tenantId =
      user.tenantId ||
      user.apiKey?.tenantId ||
      request.headers['x-tenant-id'];

    if (!tenantId) {
      throw new ForbiddenException('Tenant context required');
    }

    request.tenantId = tenantId;
    return true;
  }
}

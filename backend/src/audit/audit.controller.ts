import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Audit')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('audit')
export class AuditController {
  constructor(private prisma: PrismaService) {}

  @Get()
  @Roles(PlatformRole.TENANT_MEMBER)
  async findAll(
    @CurrentUser() user: any,
    @Query('page') page = '1',
    @Query('limit') limit = '20',
    @Query('action') action?: string,
    @Query('resource') resource?: string,
  ) {
    const take = Math.min(Number(limit) || 20, 100);
    const skip = (Math.max(Number(page) || 1, 1) - 1) * take;

    const where = {
      tenantId: user.tenantId,
      ...(action ? { action: action as any } : {}),
      ...(resource ? { resource } : {}),
    };

    const [data, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
        include: { user: { select: { id: true, email: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { data, total, page: Number(page), limit: take, hasMore: skip + take < total };
  }
}

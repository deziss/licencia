import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AdminService } from './admin.service';
import { ListUsersQueryDto } from './dto/admin.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, RolesGuard)
@Roles(PlatformRole.SUPERADMIN)
@Controller('admin')
export class AdminController {
  constructor(private svc: AdminService) {}

  @Get('metrics')
  getMetrics() {
    return this.svc.getPlatformMetrics();
  }

  @Get('users')
  listUsers(@Query() query: ListUsersQueryDto) {
    return this.svc.listUsers(query);
  }

  @Get('users/:id')
  getUser(@Param('id') id: string) {
    return this.svc.getUser(id);
  }

  @Get('tenants/:id')
  getTenantDetail(@Param('id') id: string) {
    return this.svc.getTenantDetail(id);
  }

  @Get('tenants/:id/stats')
  getTenantStats(@Param('id') id: string) {
    return this.svc.getTenantStats(id);
  }
}

import {
  Controller, Get, Post, Delete, Body, Param,
  UseGuards, HttpCode, HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { CreateApiKeyDto } from './dto/auth.dto';
import { MultiAuthGuard } from './guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('API Keys')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('api-keys')
export class ApiKeysController {
  constructor(private authService: AuthService) {}

  @Get()
  @Roles(PlatformRole.TENANT_MEMBER)
  async list(@CurrentUser() user: any) {
    const data = await this.authService.listApiKeys(user.tenantId);
    return { data, total: data.length };
  }

  @Post()
  @Roles(PlatformRole.TENANT_ADMIN)
  create(@Body() dto: CreateApiKeyDto, @CurrentUser() user: any) {
    return this.authService.createApiKey(dto, user.id, user.tenantId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles(PlatformRole.TENANT_ADMIN)
  revoke(@Param('id') id: string, @CurrentUser() user: any) {
    return this.authService.revokeApiKey(id, user.id, user.tenantId);
  }
}

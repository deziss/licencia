import {
  Controller, Get, Post, Patch, Delete,
  Body, Param, UseGuards, Req,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { CreateProductDto, UpdateProductDto, CreateFeatureDto, UpdateFeatureDto } from './dto/product.dto';
import { MultiAuthGuard } from '../auth/guards/multi-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TenantContextGuard } from '../common/guards/tenant-context.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { PlatformRole } from '@prisma/client';

@ApiTags('Products')
@ApiBearerAuth()
@UseGuards(MultiAuthGuard, TenantContextGuard, RolesGuard)
@Controller('products')
export class ProductsController {
  constructor(private svc: ProductsService) {}

  @Post()
  @Roles(PlatformRole.TENANT_ADMIN)
  create(@Body() dto: CreateProductDto, @CurrentUser() user: any) {
    return this.svc.create(dto, user.tenantId);
  }

  @Get()
  @Roles(PlatformRole.TENANT_MEMBER)
  async findAll(@CurrentUser() user: any) {
    const data = await this.svc.findAll(user.tenantId);
    return { data, total: data.length };
  }

  @Get(':id')
  @Roles(PlatformRole.TENANT_MEMBER)
  findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.findOne(id, user.tenantId);
  }

  @Patch(':id')
  @Roles(PlatformRole.TENANT_ADMIN)
  update(@Param('id') id: string, @Body() dto: UpdateProductDto, @CurrentUser() user: any) {
    return this.svc.update(id, dto, user.tenantId);
  }

  @Delete(':id')
  @Roles(PlatformRole.TENANT_ADMIN)
  remove(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.remove(id, user.tenantId);
  }

  // ── Features ──────────────────────────────────────────────────────────────

  @Post(':id/features')
  @Roles(PlatformRole.TENANT_ADMIN)
  createFeature(@Param('id') id: string, @Body() dto: CreateFeatureDto, @CurrentUser() user: any) {
    return this.svc.createFeature(id, dto, user.tenantId);
  }

  @Get(':id/features')
  @Roles(PlatformRole.TENANT_MEMBER)
  listFeatures(@Param('id') id: string, @CurrentUser() user: any) {
    return this.svc.listFeatures(id, user.tenantId);
  }

  @Patch('features/:featureId')
  @Roles(PlatformRole.TENANT_ADMIN)
  updateFeature(@Param('featureId') featureId: string, @Body() dto: UpdateFeatureDto, @CurrentUser() user: any) {
    return this.svc.updateFeature(featureId, dto, user.tenantId);
  }

  @Delete('features/:featureId')
  @Roles(PlatformRole.TENANT_ADMIN)
  removeFeature(@Param('featureId') featureId: string, @CurrentUser() user: any) {
    return this.svc.removeFeature(featureId, user.tenantId);
  }
}

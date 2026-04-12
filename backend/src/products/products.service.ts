import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, UpdateProductDto, CreateFeatureDto, UpdateFeatureDto } from './dto/product.dto';

@Injectable()
export class ProductsService {
  constructor(private prisma: PrismaService) {}

  // ── Products ──────────────────────────────────────────────────────────────

  async create(dto: CreateProductDto, tenantId: string) {
    const exists = await this.prisma.product.findUnique({
      where: { tenantId_slug: { tenantId, slug: dto.slug } },
    });
    if (exists) throw new ConflictException('Product slug already exists');

    return this.prisma.product.create({
      data: { ...dto, tenantId },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.product.findMany({
      where: { tenantId },
      include: { features: true, _count: { select: { plans: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string, tenantId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id, tenantId },
      include: { features: true, plans: { where: { status: 'ACTIVE' } } },
    });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  async update(id: string, dto: UpdateProductDto, tenantId: string) {
    await this.assertProduct(id, tenantId);
    return this.prisma.product.update({ where: { id }, data: dto });
  }

  async remove(id: string, tenantId: string) {
    await this.assertProduct(id, tenantId);
    return this.prisma.product.update({
      where: { id },
      data: { status: 'ARCHIVED' },
    });
  }

  // ── Features ──────────────────────────────────────────────────────────────

  async createFeature(productId: string, dto: CreateFeatureDto, tenantId: string) {
    await this.assertProduct(productId, tenantId);
    return this.prisma.feature.create({
      data: { ...dto, productId },
    });
  }

  async listFeatures(productId: string, tenantId: string) {
    await this.assertProduct(productId, tenantId);
    return this.prisma.feature.findMany({
      where: { productId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async updateFeature(featureId: string, dto: UpdateFeatureDto, tenantId: string) {
    const feature = await this.prisma.feature.findFirst({
      where: { id: featureId, product: { tenantId } },
    });
    if (!feature) throw new NotFoundException('Feature not found');
    return this.prisma.feature.update({ where: { id: featureId }, data: dto });
  }

  async removeFeature(featureId: string, tenantId: string) {
    const feature = await this.prisma.feature.findFirst({
      where: { id: featureId, product: { tenantId } },
    });
    if (!feature) throw new NotFoundException('Feature not found');
    return this.prisma.feature.delete({ where: { id: featureId } });
  }

  private async assertProduct(id: string, tenantId: string) {
    const product = await this.prisma.product.findFirst({ where: { id, tenantId } });
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }
}

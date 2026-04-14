import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreatePlanDto, UpdatePlanDto,
  SetEntitlementDto, CreatePriceComponentDto,
} from './dto/plan.dto';

@Injectable()
export class PlansService {
  constructor(private prisma: PrismaService) {}

  async create(dto: CreatePlanDto, tenantId: string) {
    const slug = dto.slug || dto.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

    const exists = await this.prisma.plan.findUnique({
      where: { tenantId_productId_slug: { tenantId, productId: dto.productId, slug } },
    });
    if (exists) throw new ConflictException('Plan slug already exists for this product');

    return this.prisma.plan.create({
      data: {
        tenantId,
        productId: dto.productId,
        name: dto.name,
        slug,
        description: dto.description,
        billingCycle: dto.billingCycle,
        basePrice: dto.basePrice,
        currency: dto.currency ?? 'USD',
        trialDays: dto.trialDays ?? 0,
        isPublic: dto.isPublic ?? true,
        status: 'ACTIVE',
      },
    });
  }

  async findAll(tenantId: string) {
    return this.prisma.plan.findMany({
      where: { tenantId },
      include: {
        product: { select: { id: true, name: true } },
        entitlements: { include: { feature: true } },
        _count: { select: { subscriptions: true } },
      },
      orderBy: [{ productId: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async findOne(id: string, tenantId: string) {
    const plan = await this.prisma.plan.findFirst({
      where: { id, tenantId },
      include: {
        product: true,
        entitlements: { include: { feature: true } },
        priceComponents: true,
      },
    });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }

  async update(id: string, dto: UpdatePlanDto, tenantId: string) {
    await this.assertPlan(id, tenantId);
    return this.prisma.plan.update({ where: { id }, data: dto });
  }

  // ── Entitlements ──────────────────────────────────────────────────────────

  async setEntitlement(planId: string, dto: SetEntitlementDto, tenantId: string) {
    await this.assertPlan(planId, tenantId);
    return this.prisma.planEntitlement.upsert({
      where: { planId_featureId: { planId, featureId: dto.featureId } },
      create: { planId, ...dto },
      update: { booleanValue: dto.booleanValue, limitValue: dto.limitValue, meteredFree: dto.meteredFree, softLimit: dto.softLimit },
    });
  }

  async bulkSetEntitlements(planId: string, entitlements: SetEntitlementDto[], tenantId: string) {
    await this.assertPlan(planId, tenantId);
    return Promise.all(entitlements.map((e) => this.setEntitlement(planId, e, tenantId)));
  }

  // ── Price Components ──────────────────────────────────────────────────────

  async addPriceComponent(planId: string, dto: CreatePriceComponentDto, tenantId: string) {
    await this.assertPlan(planId, tenantId);
    return this.prisma.priceComponent.create({
      data: { planId, ...dto },
    });
  }

  async updatePriceComponent(componentId: string, dto: Partial<CreatePriceComponentDto>, tenantId: string) {
    const component = await this.prisma.priceComponent.findFirst({
      where: { id: componentId, plan: { tenantId } },
    });
    if (!component) throw new NotFoundException('Price component not found');
    return this.prisma.priceComponent.update({ where: { id: componentId }, data: dto as any });
  }

  async removePriceComponent(componentId: string, tenantId: string) {
    const component = await this.prisma.priceComponent.findFirst({
      where: { id: componentId, plan: { tenantId } },
    });
    if (!component) throw new NotFoundException('Price component not found');
    return this.prisma.priceComponent.delete({ where: { id: componentId } });
  }

  private async assertPlan(id: string, tenantId: string) {
    const plan = await this.prisma.plan.findFirst({ where: { id, tenantId } });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }
}

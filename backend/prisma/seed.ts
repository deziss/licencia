/**
 * Idempotent seed for the Licencia *platform* tenant — the singleton tenant that
 * represents Licencia itself, billing every other tenant for use of the platform.
 *
 * Run: npm run db:seed   (or:  npx prisma db seed)
 *
 * Creates if missing:
 *   - Tenant       slug=licencia-platform   isPlatform=true
 *   - Product      slug=platform            on that tenant
 *   - Features     licenses, products, webhooks, audit_log, sso, support
 *   - Plans        free / pro / enterprise  on the platform product
 *   - Entitlements + a single FLAT PriceComponent per plan
 */

import { PrismaClient, FeatureType, BillingCycle, PlanStatus, ProductStatus, TenantStatus, PriceModel } from '@prisma/client';

const prisma = new PrismaClient();

const PLATFORM_TENANT_SLUG = 'licencia-platform';
const PLATFORM_PRODUCT_SLUG = 'platform';

async function main() {
  // 1. Platform tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: PLATFORM_TENANT_SLUG },
    update: { isPlatform: true, status: TenantStatus.ACTIVE },
    create: {
      slug: PLATFORM_TENANT_SLUG,
      name: 'Licencia',
      status: TenantStatus.ACTIVE,
      isPlatform: true,
      billingEmail: 'billing@licencia.app',
    },
  });
  console.log(`✔ Platform tenant: ${tenant.id}`);

  // 2. Platform product
  const product = await prisma.product.upsert({
    where: { tenantId_slug: { tenantId: tenant.id, slug: PLATFORM_PRODUCT_SLUG } },
    update: { status: ProductStatus.ACTIVE },
    create: {
      tenantId: tenant.id,
      slug: PLATFORM_PRODUCT_SLUG,
      name: 'Licencia Platform',
      description: 'The Licencia licensing platform itself.',
      status: ProductStatus.ACTIVE,
    },
  });
  console.log(`✔ Platform product: ${product.id}`);

  // 3. Features (definitions of what plans can grant)
  const featureDefs = [
    { key: 'licenses', name: 'License keys', type: FeatureType.LIMIT, unitLabel: 'keys' },
    { key: 'products', name: 'Products', type: FeatureType.LIMIT, unitLabel: 'products' },
    { key: 'webhooks', name: 'Webhooks', type: FeatureType.BOOLEAN },
    { key: 'audit_log', name: 'Audit log', type: FeatureType.BOOLEAN },
    { key: 'sso', name: 'SSO', type: FeatureType.BOOLEAN },
    { key: 'priority_support', name: 'Priority support', type: FeatureType.BOOLEAN },
  ];
  const features: Record<string, string> = {};
  for (const f of featureDefs) {
    const row = await prisma.feature.upsert({
      where: { productId_key: { productId: product.id, key: f.key } },
      update: { name: f.name, type: f.type, unitLabel: f.unitLabel ?? null },
      create: { productId: product.id, ...f },
    });
    features[f.key] = row.id;
  }
  console.log(`✔ ${featureDefs.length} features`);

  // 4. Plans
  const planDefs = [
    {
      slug: 'free',
      name: 'Free',
      description: 'Get started — perfect for evaluation and small projects.',
      basePrice: 0,
      sortOrder: 1,
      entitlements: {
        licenses: { limitValue: 100 },
        products: { limitValue: 1 },
        webhooks: { booleanValue: false },
        audit_log: { booleanValue: false },
        sso: { booleanValue: false },
        priority_support: { booleanValue: false },
      },
    },
    {
      slug: 'pro',
      name: 'Pro',
      description: 'For growing software vendors. Webhooks, more limits.',
      basePrice: 49,
      sortOrder: 2,
      entitlements: {
        licenses: { limitValue: 10000 },
        products: { limitValue: 999 },
        webhooks: { booleanValue: true },
        audit_log: { booleanValue: true },
        sso: { booleanValue: false },
        priority_support: { booleanValue: false },
      },
    },
    {
      slug: 'enterprise',
      name: 'Enterprise',
      description: 'Unlimited everything, SSO, priority support.',
      basePrice: 299,
      sortOrder: 3,
      entitlements: {
        licenses: { limitValue: 999999 },
        products: { limitValue: 999 },
        webhooks: { booleanValue: true },
        audit_log: { booleanValue: true },
        sso: { booleanValue: true },
        priority_support: { booleanValue: true },
      },
    },
  ];

  for (const p of planDefs) {
    const plan = await prisma.plan.upsert({
      where: { tenantId_productId_slug: { tenantId: tenant.id, productId: product.id, slug: p.slug } },
      update: {
        name: p.name,
        description: p.description,
        basePrice: p.basePrice,
        status: PlanStatus.ACTIVE,
        billingCycle: BillingCycle.MONTHLY,
        sortOrder: p.sortOrder,
        isPublic: true,
      },
      create: {
        tenantId: tenant.id,
        productId: product.id,
        slug: p.slug,
        name: p.name,
        description: p.description,
        status: PlanStatus.ACTIVE,
        billingCycle: BillingCycle.MONTHLY,
        basePrice: p.basePrice,
        sortOrder: p.sortOrder,
        isPublic: true,
      },
    });

    // Entitlements
    for (const [featKey, value] of Object.entries(p.entitlements)) {
      const featureId = features[featKey];
      await prisma.planEntitlement.upsert({
        where: { planId_featureId: { planId: plan.id, featureId } },
        update: value,
        create: { planId: plan.id, featureId, ...value },
      });
    }

    // Single flat PriceComponent (subscription bills once per cycle at basePrice)
    const existingPC = await prisma.priceComponent.findFirst({
      where: { planId: plan.id, name: 'Subscription' },
    });
    if (!existingPC) {
      await prisma.priceComponent.create({
        data: {
          planId: plan.id,
          name: 'Subscription',
          priceModel: PriceModel.FLAT,
          unitPrice: p.basePrice,
          sortOrder: 1,
        },
      });
    } else {
      await prisma.priceComponent.update({
        where: { id: existingPC.id },
        data: { unitPrice: p.basePrice },
      });
    }

    console.log(`✔ Plan: ${p.slug} ($${p.basePrice}/mo)`);
  }

  console.log('\n✅ Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/**
 * seed-client.js — generic Licencia tenant/product/license seeder
 *
 * All values come from environment variables so this script works for ANY
 * project, not just opsmind.
 *
 * Required env vars:
 *   SEED_USER_EMAIL      — email of the owner user (created if absent)
 *   SEED_USER_NAME       — display name for the user
 *   SEED_TENANT_SLUG     — unique slug for the tenant  (e.g. "myproject")
 *   SEED_TENANT_NAME     — human name                  (e.g. "My Project")
 *   SEED_PRODUCT_SLUG    — product slug                (e.g. "myproject-pro")
 *   SEED_PRODUCT_NAME    — product display name        (e.g. "My Project Pro")
 *   SEED_TIER            — entitlement tier (default: "pro")
 *   SEED_MAX_ACTIVATIONS — max machines (default: 1)
 *
 * Outputs to stdout:
 *   LICENCIA_API_KEY=lic_live_xxx
 *   LICENCIA_LICENSE_KEY=LIC-xxxx-xxxx-xxxx-xxxx
 *
 * Usage:
 *   SEED_USER_EMAIL=me@example.com SEED_USER_NAME="Jane Doe" \
 *   SEED_TENANT_SLUG=myapp SEED_TENANT_NAME="My App" \
 *   SEED_PRODUCT_SLUG=myapp-pro SEED_PRODUCT_NAME="My App Pro" \
 *   node seed-client.js
 */

const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();

function required(name) {
  const val = process.env[name];
  if (!val) {
    console.error(`ERROR: environment variable ${name} is required`);
    process.exit(1);
  }
  return val;
}

async function main() {
  const userEmail    = required('SEED_USER_EMAIL');
  const userName     = required('SEED_USER_NAME');
  const tenantSlug   = required('SEED_TENANT_SLUG');
  const tenantName   = required('SEED_TENANT_NAME');
  const productSlug  = required('SEED_PRODUCT_SLUG');
  const productName  = required('SEED_PRODUCT_NAME');
  const tier         = process.env.SEED_TIER || 'pro';
  const maxAct       = parseInt(process.env.SEED_MAX_ACTIVATIONS || '1', 10);

  // 1. User
  const user = await prisma.user.upsert({
    where: { email: userEmail },
    update: {},
    create: { email: userEmail, displayName: userName, role: 'SUPERADMIN' },
  });
  console.error(`User: ${user.email} (${user.id})`);

  // 2. Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: tenantSlug },
    update: {},
    create: { name: tenantName, slug: tenantSlug, status: 'ACTIVE' },
  });
  console.error(`Tenant: ${tenant.slug} (${tenant.id})`);

  // 3. Membership
  await prisma.tenantMember.upsert({
    where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
    update: {},
    create: { userId: user.id, tenantId: tenant.id, role: 'TENANT_ADMIN' },
  });

  // 4. Signing key (generate fresh one with correct encryption)
  const existingKey = await prisma.tenantSigningKey.findFirst({
    where: { tenantId: tenant.id, isActive: true },
  });
  if (!existingKey) {
    console.error('NOTE: No signing key found — run the Licencia API rotate-key endpoint or seed via API.');
  }

  // 5. Product
  const product = await prisma.product.upsert({
    where: { tenantId_slug: { tenantId: tenant.id, slug: productSlug } },
    update: {},
    create: { tenantId: tenant.id, name: productName, slug: productSlug, status: 'ACTIVE' },
  });
  console.error(`Product: ${product.slug} (${product.id})`);

  // 6. API Key
  const rawKey = crypto.randomBytes(16).toString('hex');
  const keyString = `lic_live_${rawKey}`;
  const keyHash = crypto.createHash('sha256').update(keyString).digest('hex');
  const apiKey = await prisma.apiKey.create({
    data: {
      name: `${tenantName} Integration`,
      keyPrefix: keyString.substring(0, 12),
      keyHash,
      userId: user.id,
      tenantId: tenant.id,
      scopes: ['license:validate', 'license:activate'],
    },
  });
  console.error(`API Key created: ${keyString.substring(0, 16)}...`);

  // 7. License Key
  const rawLicense = crypto.randomBytes(16).toString('hex').toUpperCase();
  const licenseKeyString = `LIC-${rawLicense.substring(0,8)}-${rawLicense.substring(8,16)}-${rawLicense.substring(16,24)}-${rawLicense.substring(24,32)}`;
  const licenseKeyHash = crypto.createHash('sha256').update(licenseKeyString).digest('hex');
  await prisma.licenseKey.create({
    data: {
      tenantId: tenant.id,
      key: licenseKeyString,
      keyHash: licenseKeyHash,
      fingerprint: crypto.randomBytes(16).toString('hex'),
      productId: product.id,
      type: 'ONLINE',
      status: 'ACTIVE',
      maxActivations: maxAct,
      entitlements: { tier },
    },
  });
  console.error(`License Key created`);

  // Output credentials for piping into .env files
  console.log(`LICENCIA_API_KEY=${keyString}`);
  console.log(`LICENCIA_LICENSE_KEY=${licenseKeyString}`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });

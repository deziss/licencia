import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

async function main() {
  // 1. Create User
  const user = await prisma.user.upsert({
    where: { email: 'anshukushwaha@example.com' },
    update: {},
    create: {
      email: 'anshukushwaha@example.com',
      displayName: 'Anshu Kushwaha',
      role: 'SUPERADMIN',
    },
  });

  // 2. Create Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: 'opsmind' },
    update: {},
    create: {
      name: 'Opsmind Organization',
      slug: 'opsmind',
      status: 'ACTIVE',
    },
  });

  // 3. Link User to Tenant
  await prisma.tenantMember.upsert({
    where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
    update: {},
    create: {
      userId: user.id,
      tenantId: tenant.id,
      role: 'TENANT_ADMIN',
    },
  });

  // 4. Create Product
  const product = await prisma.product.upsert({
    where: { tenantId_slug: { tenantId: tenant.id, slug: 'opsmind-pro' } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: 'Opsmind Pro',
      slug: 'opsmind-pro',
      status: 'ACTIVE',
    },
  });

  // 5. Create API Key
  const rawKey = crypto.randomBytes(16).toString('hex');
  const keyString = `lic_live_${rawKey}`;
  const keyHash = crypto.createHash('sha256').update(keyString).digest('hex');
  const apiKey = await prisma.apiKey.create({
    data: {
      name: 'Opsmind Integration',
      keyPrefix: keyString.substring(0, 12),
      keyHash: keyHash,
      userId: user.id,
      tenantId: tenant.id,
    },
  });

  // 6. Create License Key
  const rawLicense = crypto.randomBytes(16).toString('hex').toUpperCase();
  const licenseKeyString = `LIC-${rawLicense.substring(0,8)}-${rawLicense.substring(8,16)}-${rawLicense.substring(16,24)}-${rawLicense.substring(24,32)}`;
  const licenseKeyHash = crypto.createHash('sha256').update(licenseKeyString).digest('hex');
  const licenseKey = await prisma.licenseKey.create({
    data: {
      tenantId: tenant.id,
      key: licenseKeyString,
      keyHash: licenseKeyHash,
      fingerprint: crypto.randomBytes(16).toString('hex'), // Dummy fingerprint
      productId: product.id,
      type: 'ONLINE',
      status: 'ACTIVE',
      entitlements: { "tier": "pro" },
    },
  });

  console.log("=== LICENCIA CREDENTIALS ===");
  console.log(`API_KEY=${keyString}`);
  console.log(`LICENSE_KEY=${licenseKeyString}`);
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

const prisma = new PrismaClient();

async function main() {
  const projectName = process.env.PROJECT_NAME || 'Default Project';
  const projectSlug = process.env.PROJECT_SLUG || 'default-project';
  const ownerEmail = process.env.OWNER_EMAIL || 'owner@example.com';
  const ownerName = process.env.OWNER_NAME || 'Project Owner';
  const hardwareId = process.env.HARDWARE_ID || 'default-hw-id';

  console.log(`Seeding for project: ${projectName} (${projectSlug})`);

  // 1. Create User
  const user = await prisma.user.upsert({
    where: { email: ownerEmail },
    update: {},
    create: {
      email: ownerEmail,
      displayName: ownerName,
      role: 'SUPERADMIN',
    },
  });

  // 2. Create Tenant
  const tenant = await prisma.tenant.upsert({
    where: { slug: projectSlug },
    update: {},
    create: {
      name: `${projectName} Organization`,
      slug: projectSlug,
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
    where: { tenantId_slug: { tenantId: tenant.id, slug: `${projectSlug}-pro` } },
    update: {},
    create: {
      tenantId: tenant.id,
      name: `${projectName} Pro`,
      slug: `${projectSlug}-pro`,
      status: 'ACTIVE',
    },
  });

  // 5. Create API Key
  const rawKey = crypto.randomBytes(16).toString('hex');
  const keyString = `lic_live_${rawKey}`;
  const keyHash = crypto.createHash('sha256').update(keyString).digest('hex');
  const apiKey = await prisma.apiKey.create({
    data: {
      name: `${projectName} Integration`,
      keyPrefix: keyString.substring(0, 12),
      keyHash: keyHash,
      userId: user.id,
      tenantId: tenant.id,
      scopes: ['license:validate', 'license:issue'],
    },
  });

  // 6. Create Tenant Signing Key (Ed25519)
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const ENCRYPTION_SALT = 'licencia-platform-salt';
  const encKey = process.env.ENCRYPTION_KEY || 'dev-only-encryption-key-32chars!';
  const masterKey = Buffer.from(
    crypto.hkdfSync('sha512', encKey, ENCRYPTION_SALT, 'licencia-encryption-v1', 32),
  );

  const encrypt = (plaintext) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('chacha20-poly1305', masterKey, iv, { authTagLength: 16 });
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  };

  await prisma.tenantSigningKey.deleteMany({ where: { tenantId: tenant.id } });
  await prisma.tenantSigningKey.create({
    data: {
      tenantId: tenant.id,
      version: 1,
      publicKeyPem,
      encryptedPrivateKey: encrypt(privateKeyPem),
      isActive: true,
    },
  });

  // 7. Create License Key
  const rawLicense = crypto.randomBytes(16).toString('hex').toUpperCase();
  const licenseKeyString = `LIC-${rawLicense.substring(0,8)}-${rawLicense.substring(8,16)}-${rawLicense.substring(16,24)}-${rawLicense.substring(24,32)}`;
  const licenseKeyHash = crypto.createHash('sha256').update(licenseKeyString).digest('hex');
  
  await prisma.licenseKey.deleteMany({ where: { tenantId: tenant.id } });
  await prisma.licenseKey.create({
    data: {
      tenantId: tenant.id,
      key: licenseKeyString,
      keyHash: licenseKeyHash,
      fingerprint: hardwareId,
      productId: product.id,
      type: 'ONLINE',
      status: 'ACTIVE',
      entitlements: { "tier": "pro" },
    },
  });

  console.log("=== PROJECT CREDENTIALS ===");
  console.log(`API_KEY=${keyString}`);
  console.log(`LICENSE_KEY=${licenseKeyString}`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });

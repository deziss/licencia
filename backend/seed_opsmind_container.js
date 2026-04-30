const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const argon2 = require('argon2');

const prisma = new PrismaClient();

async function main() {
  const ENCRYPTION_SALT = 'licencia-platform-salt';
  const encKey = process.env.ENCRYPTION_KEY || 'dev-only-encryption-key-32chars!';
  const masterKey = Buffer.from(
    crypto.hkdfSync(
      'sha512',
      encKey,
      ENCRYPTION_SALT,
      'licencia-encryption-v1',
      32,
    ),
  );

  const encrypt = (plaintext) => {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('chacha20-poly1305', masterKey, iv, { authTagLength: 16 });
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  };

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
  const keyString = `lic_live_91161d78b47f7bf6ce56a06cc20f49de`; // Use stable key for now
  const lookupHash = crypto.createHash('sha512').update(keyString).digest('hex');
  const keyHash = await argon2.hash(keyString);

  await prisma.apiKey.deleteMany({ where: { tenantId: tenant.id } });
  const apiKey = await prisma.apiKey.create({
    data: {
      name: 'Opsmind Integration',
      keyPrefix: keyString.substring(0, 12),
      keyLookupHash: lookupHash,
      keyHash: keyHash,
      userId: user.id,
      tenantId: tenant.id,
      status: 'ACTIVE',
    },
  });

  // 6. Create Tenant Signing Key (Ed25519)
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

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
  const licenseKeyString = `LIC-564687AD-7EF243CC-24F7BD71-9F51EF87`; // Use stable key
  const licenseKeyHash = crypto.createHash('sha256').update(licenseKeyString).digest('hex');
  
  await prisma.licenseKey.deleteMany({ where: { tenantId: tenant.id } });
  await prisma.licenseKey.create({
    data: {
      tenantId: tenant.id,
      key: licenseKeyString,
      keyHash: licenseKeyHash,
      fingerprint: "d4efa01cb54c51d0495afadd1324c945", // Matches Opsmind's hardware ID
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

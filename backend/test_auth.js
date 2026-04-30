/**
 * Diagnostic: verify that an API key exists in the DB, passes Argon2 verification,
 * has the required scope, and resolves a tenant context.
 *
 * Usage:
 *   node test_auth.js                           # reads LICENCIA_API_KEY env var
 *   LICENCIA_API_KEY=lic_live_xxx node test_auth.js
 *   node test_auth.js lic_live_xxx              # first positional arg
 */
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const argon2 = require('argon2');

const prisma = new PrismaClient();

async function main() {
  const rawKey = process.argv[2] || process.env.LICENCIA_API_KEY;
  if (!rawKey) {
    console.error('ERROR: Provide an API key via LICENCIA_API_KEY env var or as the first argument.');
    process.exit(1);
  }

  console.log(`Testing API key: ${rawKey.substring(0, 16)}...`);

  const lookupHash = crypto.createHash('sha512').update(rawKey).digest('hex');
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyLookupHash: lookupHash },
    include: { user: true },
  });

  if (!apiKey) {
    console.log('❌ API Key NOT FOUND in database');
    return;
  }
  console.log('✅ API Key found in database');

  const valid = await argon2.verify(apiKey.keyHash, rawKey);
  console.log('Argon2 verify:', valid ? '✅ PASS' : '❌ FAIL');

  if (!apiKey.user) {
    console.log('❌ No User associated with this API key');
    return;
  }

  const user = {
    id: apiKey.userId,
    email: apiKey.user.email,
    role: apiKey.user.role,
    tenantId: apiKey.tenantId,
    apiKey: {
      id: apiKey.id,
      scopes: apiKey.scopes,
      tenantId: apiKey.tenantId,
    },
  };

  // Scopes Guard
  const heldScopes = new Set(user.apiKey.scopes ?? []);
  console.log('Held scopes:', [...heldScopes]);
  const required = process.env.REQUIRED_SCOPE || 'license:validate';
  console.log(`Scope "${required}":`, heldScopes.has(required) ? '✅ granted' : '❌ missing');

  // Tenant Guard
  const tenantId = user.tenantId || user.apiKey?.tenantId;
  console.log('Tenant context:', tenantId || '⚠️  none (no tenantId)');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());

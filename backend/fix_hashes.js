const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
const argon2 = require('argon2');

const prisma = new PrismaClient();

async function main() {
  const rawKey = 'lic_live_78f2373bec824e26629c313f049f85d3';
  
  const lookupHash = crypto.createHash('sha512').update(rawKey).digest('hex');
  const keyHash = await argon2.hash(rawKey);

  await prisma.apiKey.updateMany({
    where: { keyPrefix: 'lic_live_78f' },
    data: { 
      keyLookupHash: lookupHash,
      keyHash: keyHash,
      scopes: ['license:validate']
    }
  });

  console.log("Updated API Key to use SHA-512 and Argon2!");
}

main()
  .catch(e => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

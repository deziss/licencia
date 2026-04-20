import { PrismaClient } from '@prisma/client';

async function main() {
  const prisma = new PrismaClient();
  const users = await prisma.user.findMany({
    select: { email: true, role: true }
  });
  console.log('Users found:', users);
  await prisma.$disconnect();
}

main();

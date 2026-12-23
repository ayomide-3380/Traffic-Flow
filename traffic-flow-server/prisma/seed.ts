import { PrismaClient } from '@prisma/client';
import { seedIbadanDemoData } from './demo-data';

const prisma = new PrismaClient();

async function main() {
  const result = await seedIbadanDemoData(prisma);
  console.log(
    `Demo seed complete: created=${result.createdCount}, skipped=${result.skippedCount}, demoUserId=${result.demoUserId}`,
  );
  console.log(JSON.stringify(result.reports, null, 2));
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

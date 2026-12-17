require('dotenv').config();
const prisma = require('../services/prismaService');
const { ensureDefaultAdmin } = require('../services/defaultAdminService');

async function main() {
  const { created, skipped, reason, user } = await ensureDefaultAdmin();
  if (skipped) {
    throw new Error(`Default admin not created: ${reason}`);
  }
  console.log(created ? 'Default admin user created.' : 'Default admin user already exists.');
  console.log(`Email: ${user.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

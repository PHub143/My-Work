const bcrypt = require('bcryptjs');
const prisma = require('./prismaService');
const { ROLES } = require('../utils/roles');
const { getUserIdFromEmail, normalizeUserId } = require('../utils/userId');

// The default admin comes only from environment variables. There is no
// built-in email or password: this repository has been public, so any value
// written here would be known to everyone.
const MIN_ADMIN_PASSWORD_LENGTH = 12;

// Passwords that were printed in api/.env.example. Anyone who copied that
// file as it was would otherwise get an admin whose password is public.
const PUBLISHED_PLACEHOLDER_PASSWORDS = new Set(['change_me_to_a_long_password']);

function getDefaultAdminConfig() {
  const email = (process.env.DEFAULT_ADMIN_EMAIL || '').trim();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || '';
  const name = process.env.DEFAULT_ADMIN_NAME || 'Default Admin';

  if (!email || !password) {
    return { ok: false, reason: 'DEFAULT_ADMIN_EMAIL and DEFAULT_ADMIN_PASSWORD must both be set.' };
  }
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH) {
    return { ok: false, reason: `DEFAULT_ADMIN_PASSWORD must be at least ${MIN_ADMIN_PASSWORD_LENGTH} characters.` };
  }
  if (PUBLISHED_PLACEHOLDER_PASSWORDS.has(password)) {
    return { ok: false, reason: 'DEFAULT_ADMIN_PASSWORD is a placeholder from the example file; choose your own.' };
  }

  return {
    ok: true,
    email,
    password,
    name,
    userId: normalizeUserId(getUserIdFromEmail(email)),
  };
}

// Creates the admin account once, when the env vars are set and no user with
// that UserID exists. Never changes an existing user. When the env vars are
// missing or too weak it creates nothing and reports why, so a running site
// is never given a guessable admin.
async function ensureDefaultAdmin() {
  const config = getDefaultAdminConfig();

  if (!config.ok) {
    return { created: false, skipped: true, reason: config.reason };
  }

  const existingUser = await prisma.user.findUnique({
    where: { userId: config.userId },
  });

  if (existingUser) {
    return { created: false, user: existingUser };
  }

  const hashedPassword = await bcrypt.hash(config.password, 10);
  const user = await prisma.user.create({
    data: {
      userId: config.userId,
      email: config.email,
      name: config.name,
      password: hashedPassword,
      role: ROLES.ADMIN,
      roles: [ROLES.ADMIN],
    },
  });

  return { created: true, user };
}

module.exports = {
  MIN_ADMIN_PASSWORD_LENGTH,
  getDefaultAdminConfig,
  ensureDefaultAdmin,
};

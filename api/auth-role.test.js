const assert = require('node:assert/strict');
const test = require('node:test');
const path = require('node:path');

const controllerPath = path.resolve(__dirname, 'controllers/userAuthController.js');
const userControllerPath = path.resolve(__dirname, 'controllers/userController.js');
const middlewarePath = path.resolve(__dirname, 'middleware/authMiddleware.js');
const userServicePath = path.resolve(__dirname, 'services/userService.js');
const defaultAdminServicePath = path.resolve(__dirname, 'services/defaultAdminService.js');
const prismaServicePath = path.resolve(__dirname, 'services/prismaService.js');
const {
  ROLES,
  normalizeRoles,
  getUserRoles,
  hasRole,
  isAdminUser,
  primaryRole,
  withNormalizedRoles,
} = require('./utils/roles');

function loadWithMockedUserService(targetPath, mockService) {
  const cachedTarget = require.cache[targetPath];
  const cachedUserService = require.cache[userServicePath];

  delete require.cache[targetPath];
  delete require.cache[userServicePath];
  require.cache[userServicePath] = {
    id: userServicePath,
    filename: userServicePath,
    loaded: true,
    exports: mockService,
  };

  try {
    return require(targetPath);
  } finally {
    if (cachedTarget) {
      require.cache[targetPath] = cachedTarget;
    } else {
      delete require.cache[targetPath];
    }

    if (cachedUserService) {
      require.cache[userServicePath] = cachedUserService;
    } else {
      delete require.cache[userServicePath];
    }
  }
}

function loadUserServiceWithMockedPrisma(mockPrisma) {
  const cachedUserService = require.cache[userServicePath];
  const cachedPrismaService = require.cache[prismaServicePath];

  delete require.cache[userServicePath];
  delete require.cache[prismaServicePath];
  require.cache[prismaServicePath] = {
    id: prismaServicePath,
    filename: prismaServicePath,
    loaded: true,
    exports: mockPrisma,
  };

  return {
    userService: require(userServicePath),
    cleanup() {
      if (cachedUserService) {
        require.cache[userServicePath] = cachedUserService;
      } else {
        delete require.cache[userServicePath];
      }

      if (cachedPrismaService) {
        require.cache[prismaServicePath] = cachedPrismaService;
      } else {
        delete require.cache[prismaServicePath];
      }
    },
  };
}

function loadDefaultAdminServiceWithMockedPrisma(mockPrisma) {
  const cachedDefaultAdminService = require.cache[defaultAdminServicePath];
  const cachedPrismaService = require.cache[prismaServicePath];

  delete require.cache[defaultAdminServicePath];
  delete require.cache[prismaServicePath];
  require.cache[prismaServicePath] = {
    id: prismaServicePath,
    filename: prismaServicePath,
    loaded: true,
    exports: mockPrisma,
  };

  return {
    defaultAdminService: require(defaultAdminServicePath),
    cleanup() {
      if (cachedDefaultAdminService) {
        require.cache[defaultAdminServicePath] = cachedDefaultAdminService;
      } else {
        delete require.cache[defaultAdminServicePath];
      }

      if (cachedPrismaService) {
        require.cache[prismaServicePath] = cachedPrismaService;
      } else {
        delete require.cache[prismaServicePath];
      }
    },
  };
}

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('public register cannot create an admin role from request body', async () => {
  const createdUsers = [];
  const { registerHandler } = loadWithMockedUserService(controllerPath, {
    findUserByLoginId: async () => null,
    createUser: async (data) => {
      createdUsers.push(data);
      return {
        id: 'user_1',
        userId: data.userId,
        email: data.email,
        name: data.name,
        role: data.role,
        roles: data.roles,
      };
    },
  });

  const req = {
    body: {
      userId: 'newuser',
      password: 'password123',
      role: 'ADMIN',
    },
  };
  const res = makeResponse();

  await registerHandler(req, res, assert.fail);

  assert.equal(res.statusCode, 201);
  assert.equal(Object.hasOwn(createdUsers[0], 'role'), false);
  assert.deepEqual(createdUsers[0].roles, [ROLES.STUDENT]);
  assert.equal(res.body.user.role, ROLES.STUDENT);
  assert.deepEqual(res.body.user.roles, [ROLES.STUDENT]);
});

test('public student register requires a UserID but not an email, and emits token and normalized user response', async () => {
  const jwt = require('jsonwebtoken');
  const { registerHandler } = loadWithMockedUserService(controllerPath, {
    findUserByLoginId: async () => null,
    createUser: async (data) => ({
      id: 'student_1',
      userId: data.userId,
      email: data.email ?? null,
      name: null,
      role: ROLES.STUDENT,
      roles: data.roles,
    }),
  });

  const req = {
    body: {
      userId: 'student1',
      password: 'password123',
    },
  };
  const res = makeResponse();

  await registerHandler(req, res, assert.fail);

  const payload = jwt.verify(res.body.token, require('./config/jwt').JWT_SECRET);
  assert.equal(res.statusCode, 201);
  assert.equal(payload.id, 'student_1');
  assert.equal(payload.userId, 'student1');
  assert.equal(payload.email, null);
  assert.equal(payload.role, ROLES.STUDENT);
  assert.deepEqual(payload.roles, [ROLES.STUDENT]);
  assert.deepEqual(res.body.user, {
    id: 'student_1',
    userId: 'student1',
    email: null,
    name: null,
    role: ROLES.STUDENT,
    roles: [ROLES.STUDENT],
  });
});

test('public register rejects a UserID that is already in use', async () => {
  let receivedLoginId;
  const { registerHandler } = loadWithMockedUserService(controllerPath, {
    findUserByLoginId: async (loginId) => {
      receivedLoginId = loginId;
      return { id: 'user_1', userId: 'student' };
    },
    createUser: assert.fail,
  });
  const res = makeResponse();

  await registerHandler({
    body: { userId: ' Student ', password: 'password123' },
  }, res, assert.fail);

  assert.equal(receivedLoginId, 'Student');
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'User ID is already in use.');
});

test('public register rejects a UserID that contains "@"', async () => {
  const { registerHandler } = loadWithMockedUserService(controllerPath, {
    findUserByLoginId: assert.fail,
    createUser: assert.fail,
  });
  const res = makeResponse();

  await registerHandler({
    body: { userId: 'student@example.com', password: 'password123' },
  }, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'User ID cannot contain "@".');
});

test('login emits normalized role and roles in token and response', async () => {
  const bcrypt = require('bcryptjs');
  const jwt = require('jsonwebtoken');
  const password = 'password123';
  const passwordHash = await bcrypt.hash(password, 10);
  const { loginHandler } = loadWithMockedUserService(controllerPath, {
    findUserByLoginId: async () => ({
      id: 'admin_1',
      userId: 'admin',
      email: 'admin@example.com',
      name: 'Admin User',
      password: passwordHash,
      role: ROLES.STUDENT,
      roles: [ROLES.ADMIN],
    }),
    recordLogin: async () => {},
  });

  const req = {
    body: {
      email: 'admin@example.com',
      password,
    },
  };
  const res = makeResponse();

  await loginHandler(req, res, assert.fail);

  const payload = jwt.verify(res.body.token, require('./config/jwt').JWT_SECRET);
  assert.equal(res.statusCode, 200);
  assert.equal(payload.id, 'admin_1');
  assert.equal(payload.userId, 'admin');
  assert.equal(payload.email, 'admin@example.com');
  assert.equal(payload.name, 'Admin User');
  assert.equal(payload.role, ROLES.ADMIN);
  assert.deepEqual(payload.roles, [ROLES.STUDENT, ROLES.ADMIN]);
  assert.deepEqual(res.body.user, {
    id: 'admin_1',
    userId: 'admin',
    email: 'admin@example.com',
    name: 'Admin User',
    role: ROLES.ADMIN,
    roles: [ROLES.STUDENT, ROLES.ADMIN],
  });
});

test('login accepts userId and passes a domainless value to the user lookup', async () => {
  const bcrypt = require('bcryptjs');
  const password = 'password123';
  const passwordHash = await bcrypt.hash(password, 10);
  let receivedLoginId;
  const { loginHandler } = loadWithMockedUserService(controllerPath, {
    findUserByLoginId: async (loginId) => {
      receivedLoginId = loginId;
      return {
        id: 'admin_1',
        email: 'lieutienthinh@gmail.com',
        name: 'Admin User',
        password: passwordHash,
        role: ROLES.ADMIN,
        roles: [ROLES.ADMIN],
      };
    },
    recordLogin: async () => {},
  });
  const res = makeResponse();

  await loginHandler({ body: { userId: ' lieutienthinh ', password } }, res, assert.fail);

  assert.equal(res.statusCode, 200);
  assert.equal(receivedLoginId, 'lieutienthinh');
});

test('findUserByLoginId looks up by email when the identifier contains "@", by UserID otherwise', async () => {
  const calls = [];
  const { userService, cleanup } = loadUserServiceWithMockedPrisma({
    user: {
      findUnique: async (query) => {
        calls.push(query);
        if (query.where.email) {
          return query.where.email === 'lieutienthinh@gmail.com'
            ? { id: 'admin_1', email: 'lieutienthinh@gmail.com', role: ROLES.ADMIN, roles: [ROLES.ADMIN] }
            : null;
        }
        return query.where.userId === 'lieutienthinh'
          ? { id: 'admin_1', userId: 'lieutienthinh', role: ROLES.ADMIN, roles: [ROLES.ADMIN] }
          : null;
      },
    },
  });

  try {
    const byEmail = await userService.findUserByLoginId('lieutienthinh@gmail.com');
    assert.equal(byEmail.email, 'lieutienthinh@gmail.com');

    const byUserId = await userService.findUserByLoginId('  LieuTienThinh  ');
    assert.equal(byUserId.userId, 'lieutienthinh');

    assert.equal(await userService.findUserByLoginId('nobody'), null);

    assert.deepEqual(calls, [
      { where: { email: 'lieutienthinh@gmail.com' } },
      { where: { userId: 'lieutienthinh' } },
      { where: { userId: 'nobody' } },
    ]);
  } finally {
    cleanup();
  }
});

test('normalizeRoles maps legacy USER to STUDENT', () => {
  assert.deepEqual(normalizeRoles(['USER']), [ROLES.STUDENT]);
});

test('normalizeRoles keeps ADMIN access and helpers recognize admin users', () => {
  const roles = normalizeRoles(['ADMIN', 'USER', 'ADMIN', 'STUDENT']);

  assert.deepEqual(roles, [ROLES.STUDENT, ROLES.ADMIN]);
  assert.equal(hasRole({ roles }, ROLES.ADMIN), true);
  assert.equal(hasRole({ roles }, ROLES.STUDENT), true);
  assert.equal(isAdminUser({ roles }), true);
  assert.equal(primaryRole(roles), ROLES.ADMIN);
});

test('normalizeRoles falls back to STUDENT for missing empty and unknown roles', () => {
  assert.deepEqual(normalizeRoles(), [ROLES.STUDENT]);
  assert.deepEqual(normalizeRoles([]), [ROLES.STUDENT]);
  assert.deepEqual(normalizeRoles(['']), [ROLES.STUDENT]);
  assert.deepEqual(normalizeRoles(['MANAGER']), [ROLES.STUDENT]);
});

test('user role helpers do not grant roles for missing users or unknown checks', () => {
  assert.deepEqual(getUserRoles(null), []);
  assert.equal(hasRole(null, ROLES.STUDENT), false);
  assert.equal(hasRole({ role: ROLES.ADMIN }, 'MANAGER'), false);
});

test('withNormalizedRoles preserves fields and sets admin compatibility role', () => {
  const user = {
    id: 'user_1',
    email: 'admin@example.com',
    name: 'Admin User',
    role: 'USER',
    roles: ['ADMIN', 'USER', 'ADMIN'],
  };

  assert.deepEqual(withNormalizedRoles(user), {
    id: 'user_1',
    email: 'admin@example.com',
    name: 'Admin User',
    role: ROLES.ADMIN,
    roles: [ROLES.STUDENT, ROLES.ADMIN],
  });
});

test('withNormalizedRoles preserves legacy admin when roles has default student', () => {
  const user = {
    id: 'user_1',
    email: 'admin@example.com',
    role: ROLES.ADMIN,
    roles: [ROLES.STUDENT],
  };

  const normalizedUser = withNormalizedRoles(user);

  assert.deepEqual(normalizedUser.roles, [ROLES.STUDENT, ROLES.ADMIN]);
  assert.equal(normalizedUser.role, ROLES.ADMIN);
});

test('normalizeRoles rejects unknown roles when strict validation is enabled', () => {
  assert.throws(
    () => normalizeRoles(['MANAGER'], { strict: true }),
    /Role must be ADMIN or STUDENT/,
  );
});

test('createUser stores normalized roles and compatibility role for legacy USER input', async () => {
  let createPayload;
  const { userService, cleanup } = loadUserServiceWithMockedPrisma({
    user: {
      create: async (payload) => {
        createPayload = payload;
        return {
          id: 'user_1',
          email: payload.data.email,
          name: payload.data.name,
          password: payload.data.password,
          role: payload.data.role,
          roles: payload.data.roles,
        };
      },
    },
  });

  try {
    const user = await userService.createUser({
      email: 'student@example.com',
      name: 'Student User',
      password: 'password123',
      roles: ['USER'],
    });

    assert.deepEqual(createPayload.data.roles, [ROLES.STUDENT]);
    assert.equal(createPayload.data.role, ROLES.STUDENT);
    assert.notEqual(createPayload.data.password, 'password123');
    assert.deepEqual(user.roles, [ROLES.STUDENT]);
    assert.equal(user.role, ROLES.STUDENT);
  } finally {
    cleanup();
  }
});

test('getAllUsers returns normalized roles for legacy ADMIN and USER roles', async () => {
  const { userService, cleanup } = loadUserServiceWithMockedPrisma({
    user: {
      findMany: async () => [
        {
          id: 'user_1',
          email: 'admin@example.com',
          role: 'ADMIN',
        },
        {
          id: 'user_2',
          email: 'student@example.com',
          role: 'USER',
        },
      ],
    },
  });

  try {
    const users = await userService.getAllUsers();

    assert.deepEqual(users.map((user) => user.roles), [
      [ROLES.ADMIN],
      [ROLES.STUDENT],
    ]);
    assert.deepEqual(users.map((user) => user.role), [ROLES.ADMIN, ROLES.STUDENT]);
  } finally {
    cleanup();
  }
});

test('updateUser omits empty password from Prisma update data', async () => {
  let updatePayload;
  const { userService, cleanup } = loadUserServiceWithMockedPrisma({
    user: {
      update: async (payload) => {
        updatePayload = payload;
        return {
          id: payload.where.id,
          email: 'student@example.com',
          role: ROLES.STUDENT,
          roles: [ROLES.STUDENT],
        };
      },
    },
  });

  try {
    await userService.updateUser('user_1', { password: '' });

    assert.deepEqual(updatePayload.data, {});
    assert.equal(Object.hasOwn(updatePayload.data, 'password'), false);
  } finally {
    cleanup();
  }
});

test('isAdmin rejects stale admin token when persisted role is no longer ADMIN', async () => {
  const { isAdmin } = loadWithMockedUserService(middlewarePath, {
    findUserById: async () => ({
      id: 'user_1',
      email: 'user@example.com',
      role: 'USER',
    }),
  });

  const req = {
    user: {
      id: 'user_1',
      email: 'user@example.com',
      role: 'ADMIN',
    },
  };
  const res = makeResponse();
  let nextCalled = false;

  await isAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, 'Access denied. Administrator privileges required.');
});

test('isAdmin accepts admin from token and persisted roles', async () => {
  const { isAdmin } = loadWithMockedUserService(middlewarePath, {
    findUserById: async () => ({
      id: 'user_1',
      email: 'admin@example.com',
      roles: [ROLES.ADMIN],
    }),
  });

  const req = {
    user: {
      id: 'user_1',
      email: 'admin@example.com',
      roles: [ROLES.ADMIN],
    },
  };
  const res = makeResponse();
  let nextCalled = false;

  await isAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, 200);
});

test('isAdmin rejects stale admin token when persisted roles are STUDENT', async () => {
  const { isAdmin } = loadWithMockedUserService(middlewarePath, {
    findUserById: async () => ({
      id: 'user_1',
      email: 'user@example.com',
      role: ROLES.STUDENT,
      roles: [ROLES.STUDENT],
    }),
  });

  const req = {
    user: {
      id: 'user_1',
      email: 'user@example.com',
      roles: [ROLES.ADMIN],
    },
  };
  const res = makeResponse();
  let nextCalled = false;

  await isAdmin(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, 'Access denied. Administrator privileges required.');
});

test('admin create accepts roles and returns normalized safe user', async () => {
  const createdUsers = [];
  const userController = loadWithMockedUserService(userControllerPath, {
    findUserByLoginId: async () => null,
    createUser: async (data) => {
      createdUsers.push(data);
      return {
        id: 'user_1',
        email: data.email,
        name: data.name,
        password: 'hashed-password',
        role: primaryRole(data.roles),
        roles: data.roles,
      };
    },
  });

  const req = {
    body: {
      email: 'admin@example.com',
      password: 'password123',
      name: 'Admin User',
      role: ROLES.STUDENT,
      roles: [ROLES.ADMIN],
    },
  };
  const res = makeResponse();

  await userController.createUser(req, res, assert.fail);

  assert.equal(res.statusCode, 201);
  assert.deepEqual(createdUsers[0].roles, [ROLES.ADMIN]);
  assert.equal(Object.hasOwn(createdUsers[0], 'role'), false);
  assert.equal(Object.hasOwn(res.body.user, 'password'), false);
  assert.equal(res.body.user.role, ROLES.ADMIN);
  assert.deepEqual(res.body.user.roles, [ROLES.ADMIN]);
});

test('admin create rejects unknown roles', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    findUserByLoginId: assert.fail,
    createUser: assert.fail,
  });
  const req = {
    body: {
      email: 'manager@example.com',
      password: 'password123',
      roles: ['MANAGER'],
    },
  };
  const res = makeResponse();

  await userController.createUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'Role must be ADMIN or STUDENT.');
});

test('admin create rejects null roles', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    findUserByLoginId: assert.fail,
    createUser: assert.fail,
  });
  const req = {
    body: {
      email: 'student@example.com',
      password: 'password123',
      roles: null,
    },
  };
  const res = makeResponse();

  await userController.createUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

test('admin create rejects blank roles', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    findUserByLoginId: assert.fail,
    createUser: assert.fail,
  });
  const req = {
    body: {
      email: 'student@example.com',
      password: 'password123',
      roles: [''],
    },
  };
  const res = makeResponse();

  await userController.createUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

test('admin create rejects blank scalar roles', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    findUserByLoginId: assert.fail,
    createUser: assert.fail,
  });
  const req = {
    body: {
      email: 'student@example.com',
      password: 'password123',
      roles: '',
    },
  };
  const res = makeResponse();

  await userController.createUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

test('admin create rejects null role entries', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    findUserByLoginId: assert.fail,
    createUser: assert.fail,
  });
  const req = {
    body: {
      email: 'student@example.com',
      password: 'password123',
      roles: [null],
    },
  };
  const res = makeResponse();

  await userController.createUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

test('admin update rejects empty roles array', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    updateUser: assert.fail,
  });
  const req = {
    params: { id: 'user_1' },
    body: {
      roles: [],
    },
  };
  const res = makeResponse();

  await userController.updateUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

test('admin update rejects array role shorthand', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    updateUser: assert.fail,
  });
  const req = {
    params: { id: 'user_1' },
    body: {
      role: [],
    },
  };
  const res = makeResponse();

  await userController.updateUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

test('admin update rejects blank role shorthand', async () => {
  const userController = loadWithMockedUserService(userControllerPath, {
    updateUser: assert.fail,
  });
  const req = {
    params: { id: 'user_1' },
    body: {
      role: '',
    },
  };
  const res = makeResponse();

  await userController.updateUser(req, res, assert.fail);

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, 'At least one role is required.');
});

function withAdminEnv(env, fn) {
  const keys = ['DEFAULT_ADMIN_EMAIL', 'DEFAULT_ADMIN_PASSWORD', 'DEFAULT_ADMIN_NAME'];
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  keys.forEach((key) => {
    if (env[key] === undefined) delete process.env[key];
    else process.env[key] = env[key];
  });
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      keys.forEach((key) => {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      });
    });
}

const TEST_ADMIN_ENV = {
  DEFAULT_ADMIN_EMAIL: 'siteadmin@example.com',
  DEFAULT_ADMIN_PASSWORD: 'correct-horse-battery',
};

test('ensureDefaultAdmin creates the admin from env vars when missing', async () => {
  let createPayload;
  const { defaultAdminService, cleanup } = loadDefaultAdminServiceWithMockedPrisma({
    user: {
      findUnique: async ({ where }) => {
        assert.deepEqual(where, { userId: 'siteadmin' });
        return null;
      },
      create: async (payload) => {
        createPayload = payload;
        return {
          id: 'admin_1',
          ...payload.data,
        };
      },
    },
  });

  try {
    await withAdminEnv(TEST_ADMIN_ENV, async () => {
      const result = await defaultAdminService.ensureDefaultAdmin();

      assert.equal(result.created, true);
      assert.equal(createPayload.data.userId, 'siteadmin');
      assert.equal(createPayload.data.email, 'siteadmin@example.com');
      assert.equal(createPayload.data.name, 'Default Admin');
      assert.equal(createPayload.data.role, ROLES.ADMIN);
      assert.deepEqual(createPayload.data.roles, [ROLES.ADMIN]);
      assert.notEqual(createPayload.data.password, 'correct-horse-battery');
      assert.equal(await require('bcryptjs').compare('correct-horse-battery', createPayload.data.password), true);
    });
  } finally {
    cleanup();
  }
});

test('ensureDefaultAdmin leaves an existing default admin untouched', async () => {
  let createCalled = false;
  const existingAdmin = {
    id: 'admin_1',
    userId: 'siteadmin',
    email: 'siteadmin@example.com',
    name: 'Existing Admin',
    role: ROLES.ADMIN,
    roles: [ROLES.ADMIN],
  };
  const { defaultAdminService, cleanup } = loadDefaultAdminServiceWithMockedPrisma({
    user: {
      findUnique: async () => existingAdmin,
      create: async () => {
        createCalled = true;
      },
    },
  });

  try {
    await withAdminEnv(TEST_ADMIN_ENV, async () => {
      const result = await defaultAdminService.ensureDefaultAdmin();

      assert.equal(result.created, false);
      assert.equal(result.user, existingAdmin);
      assert.equal(createCalled, false);
    });
  } finally {
    cleanup();
  }
});

for (const [label, env] of [
  ['no env vars', {}],
  ['email only', { DEFAULT_ADMIN_EMAIL: 'siteadmin@example.com' }],
  ['password only', { DEFAULT_ADMIN_PASSWORD: 'correct-horse-battery' }],
  ['the old built-in password', { DEFAULT_ADMIN_EMAIL: 'siteadmin@example.com', DEFAULT_ADMIN_PASSWORD: 'admin123' }],
  ['the placeholder password once printed in .env.example', { DEFAULT_ADMIN_EMAIL: 'siteadmin@example.com', DEFAULT_ADMIN_PASSWORD: 'change_me_to_a_long_password' }],
]) {
  test(`ensureDefaultAdmin creates nothing with ${label}`, async () => {
    let touchedDb = false;
    const { defaultAdminService, cleanup } = loadDefaultAdminServiceWithMockedPrisma({
      user: {
        findUnique: async () => {
          touchedDb = true;
          return null;
        },
        create: async () => {
          touchedDb = true;
        },
      },
    });

    try {
      await withAdminEnv(env, async () => {
        const result = await defaultAdminService.ensureDefaultAdmin();

        assert.equal(result.created, false);
        assert.equal(result.skipped, true);
        assert.match(result.reason, /DEFAULT_ADMIN_/);
        assert.equal(touchedDb, false);
      });
    } finally {
      cleanup();
    }
  });
}

// Following the setup instructions means copying api/.env.example to .env.
// That copy, unchanged, must never produce an administrator.
test('api/.env.example sets no admin credentials, so a verbatim copy creates no admin', async () => {
  const lines = require('node:fs')
    .readFileSync(path.resolve(__dirname, '.env.example'), 'utf8')
    .split(/\r?\n/);
  const active = {};
  for (const line of lines) {
    const match = /^\s*(DEFAULT_ADMIN_[A-Z_]+)\s*=(.*)$/.exec(line);
    if (match) active[match[1]] = match[2].trim().replace(/^["']|["']$/g, '');
  }

  assert.deepEqual(active, {}, 'DEFAULT_ADMIN_* must stay commented out in .env.example');

  let touchedDb = false;
  const { defaultAdminService, cleanup } = loadDefaultAdminServiceWithMockedPrisma({
    user: {
      findUnique: async () => {
        touchedDb = true;
        return null;
      },
      create: async () => {
        touchedDb = true;
      },
    },
  });

  try {
    await withAdminEnv(active, async () => {
      const result = await defaultAdminService.ensureDefaultAdmin();

      assert.equal(result.created, false);
      assert.equal(result.skipped, true);
      assert.equal(touchedDb, false);
    });
  } finally {
    cleanup();
  }
});

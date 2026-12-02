const test = require('node:test');
const assert = require('node:assert');

const { authenticateToken, isAdmin } = require('../middleware/authMiddleware');
const router = require('./videoRoutes');

const routes = router.stack
  .filter((layer) => layer.route)
  .flatMap((layer) => Object.keys(layer.route.methods).map((method) => ({
    id: `${method.toUpperCase()} ${layer.route.path}`,
    handlers: layer.route.stack.map((entry) => entry.handle),
  })));

const guardsOf = (id) => routes.find((route) => route.id === id).handlers.slice(0, -1);

test('exposes exactly the planned endpoints', () => {
  assert.deepStrictEqual(routes.map((route) => route.id).sort(), [
    'DELETE /:id', 'GET /', 'GET /:id', 'PATCH /:id', 'POST /', 'PUT /:id/progress',
  ]);
});

test('watching and progress need a signed-in user', () => {
  ['GET /', 'GET /:id', 'PUT /:id/progress'].forEach((id) => {
    assert.deepStrictEqual(guardsOf(id), [authenticateToken], id);
  });
});

test('adding, editing and deleting need an admin', () => {
  ['POST /', 'PATCH /:id', 'DELETE /:id'].forEach((id) => {
    assert.deepStrictEqual(guardsOf(id), [authenticateToken, isAdmin], id);
  });
});

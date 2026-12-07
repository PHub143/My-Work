const test = require('node:test');
const assert = require('node:assert');

const { authenticateToken } = require('../middleware/authMiddleware');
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

test('every endpoint needs a signed-in user; the controller decides who may change what', () => {
  routes.forEach(({ id }) => {
    assert.deepStrictEqual(guardsOf(id), [authenticateToken], id);
  });
});

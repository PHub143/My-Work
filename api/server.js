const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
require('dotenv').config();
const routes = require('./routes');
const { syncDatabase } = require('./scripts/sync-drive');
const { ensureDefaultAdmin } = require('./services/defaultAdminService');

// BigInt JSON serialization patch
// Required for Prisma BigInt fields to be correctly handled in Express responses
BigInt.prototype.toJSON = function() {
  const int = Number(this);
  return Number.isSafeInteger(int) ? int : this.toString();
};

const app = express();
const port = process.env.PORT || 3001;

// Mail compose bodies are validated at 90 KB of text by the mail controller, but
// JSON escaping (newlines, quotes) can push the encoded payload past the default
// 100 KB limit and produce a generic 413. This parser runs first for /mail only;
// body-parser skips a request that is already parsed, so the global one below
// still applies to every other route.
app.use('/mail', express.json({ limit: '256kb' }));

// Middleware for parsing JSON bodies
app.use(express.json());

// Configure CORS for security
// FRONTEND_URL supports multiple allowed origins, comma-separated
// (e.g. the GitHub Pages deployment and the Render static site).
const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);

const corsOptions = {
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);

    const isLocalhost = origin.startsWith('http://localhost:') ||
                       origin.startsWith('http://127.0.0.1:') ||
                       origin === 'http://localhost' ||
                       origin === 'http://127.0.0.1';

    if (isLocalhost || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  optionsSuccessStatus: 200
};
app.use(cors(corsOptions));

// Extend timeout for large file uploads (2 hours)
app.use('/upload', (req, res, next) => {
  req.setTimeout(2 * 60 * 60 * 1000);
  res.setTimeout(2 * 60 * 60 * 1000);
  next();
});

// Use modular routes
app.use('/', routes);

app.use((req, res) => {
  res.status(404).json({ message: 'Route not found.' });
});

app.use((err, req, res, next) => {
  const status = err.status || 500;
  const message = err.message || 'Internal server error.';

  if (status >= 500) {
    console.error(err);
  }

  res.status(status).json({ message });
});

const server = app.listen(port, () => {
  console.log(`Server listening on port ${port}`);

  // Set server-level timeouts for multi-GB uploads (2 hours)
  server.keepAliveTimeout = 2 * 60 * 60 * 1000;
  server.headersTimeout = 2 * 60 * 60 * 1000 + 1000;

  ensureDefaultAdmin()
    .then(({ created, skipped, reason, user }) => {
      if (skipped) {
        console.error(`Default admin not created: ${reason}`);
      } else if (created) {
        console.log(`Default admin account created for ${user.email}.`);
      }
    })
    .catch(err => {
      console.error('Default admin initialization failed:', err);
    });

  // Schedule full synchronization from Google Drive every hour
  cron.schedule('0 * * * *', async () => {
    console.log('Running scheduled synchronization...');
    await syncDatabase();
  });

  // Initial sync on server start (optional, but good for ensuring consistency)
  console.log('Running initial synchronization...');
  syncDatabase()
    .then(() => console.log('Initial sync completed successfully.'))
    .catch(err => {
      // getDriveClient throws status 412 when Drive credentials are incomplete.
      if (err.status === 412 || (err.message && err.message.includes('not fully configured'))) {
        console.warn('Initial sync skipped: Google Drive is not fully configured. Use the Settings UI to complete setup.');
      } else {
        console.error('Initial sync failed during startup:', err);
      }
    });
});

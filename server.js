const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config();
const prisma = require('./lib/prisma');
const { getPackagePolicy, isLicenseActive } = require('./lib/license');
try { require('./db'); } catch (e) {}

const serverPort = process.env.PORT || 5000;
const app = express();

// Global Middleware Setup
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Health Check Endpoint
app.get(['/health', '/api/health'], async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ status: 'OK', database: 'connected', timestamp: new Date() });
  } catch (error) {
    res.status(500).json({ status: 'error', database: 'disconnected', message: error.message });
  }
});


// Anti-Tamper 30-Day Free Trial & Commercial License Enforcement Middleware (With in-memory cache to prevent connection pool exhaustion)
const tenantUserCache = new Map();

app.locals.invalidateTenantUser = (userId) => {
  if (userId) tenantUserCache.delete(String(userId));
};

const TRIAL_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

const checkTrialAndLicenseMiddleware = async (req, res, next) => {
  const reqPath = req.path || '';
  if (
    reqPath === '/health' ||
    reqPath === '/api/health' ||
    reqPath.startsWith('/users/login') ||
    reqPath.startsWith('/users/register') ||
    reqPath.startsWith('/users/send-signup-otp') ||
    reqPath.startsWith('/users/verify-signup-otp') ||
    reqPath.startsWith('/users/resend-otp') ||
    reqPath.startsWith('/users/google-login') ||
    reqPath.startsWith('/users/forgot-password') ||
    reqPath.startsWith('/users/reset-password') ||
    reqPath.startsWith('/users/delete-account') ||
    reqPath.startsWith('/users/trial-status') ||
    reqPath.startsWith('/users/license/activate')
  ) {
    return next();
  }

  const tenantUserId = req.headers['x-user-id'] || req.body?.userId || req.query?.userId;
  if (!tenantUserId) {
    return next();
  }

  try {
    const cached = tenantUserCache.get(String(tenantUserId));
    let tenantUser = null;

    if (cached && cached.expires > Date.now()) {
      tenantUser = cached.user;
    } else {
      tenantUser = await prisma.user.findUnique({
        where: { id: String(tenantUserId) },
        select: { id: true, role: true, isLicensed: true, createdAt: true, licenseType: true, licenseExpiresAt: true },
      });
      tenantUserCache.set(String(tenantUserId), {
        user: tenantUser,
        expires: Date.now() + 2 * 60 * 1000, // 2 min TTL
      });
    }

    if (!tenantUser) {
      return next();
    }

    if (tenantUser.role === 'SuperAdmin') {
      return next();
    }

    const licState = isLicenseActive(tenantUser);
    if (licState.active) {
      const policy = getPackagePolicy(tenantUser.licenseType);
      if (policy.code === 'BASIC') {
        const restrictedBasic = ['/accounts', '/expenses', '/hr', '/assets', '/claims', '/inventory', '/sales', '/invoices/profit-summary'];
        if (restrictedBasic.some((p) => reqPath.startsWith(p))) {
          return res.status(403).json({
            error: `Module restricted on ${policy.name} (Rs. 2,500/year). Upgrade to Business ERP (Rs. 4,000/year) or Full Access (Rs. 8,000/year).`,
            upgradeRequired: true,
            packageCode: policy.code,
          });
        }
      } else if (policy.code === 'GROWTH') {
        const restrictedGrowth = ['/accounts', '/expenses', '/hr', '/assets', '/claims'];
        if (restrictedGrowth.some((p) => reqPath.startsWith(p))) {
          return res.status(403).json({
            error: `Module restricted on ${policy.name} (Rs. 4,000/year). Upgrade to Full Access Package (Rs. 8,000/year).`,
            upgradeRequired: true,
            packageCode: policy.code,
          });
        }
      }
      return next();
    }

    const now = Date.now();
    const createdMs = new Date(tenantUser.createdAt).getTime();
    const elapsedMs = Math.max(0, now - createdMs);

    if (licState.expired || elapsedMs >= TRIAL_DURATION_MS) {
      return res.status(403).json({
        error: licState.expired ? 'Annual License Expired' : 'Trial Expired',
        trialExpired: true,
        licenseExpired: licState.expired,
        daysRemaining: 0,
        message: licState.expired
          ? 'Your annual software subscription has expired. Please renew your license to continue.'
          : 'Your 30-day free trial has expired. Access to POS & ERP modules is locked. Please activate a commercial license to continue.',
      });
    }

    next();
  } catch (err) {
    // If DB has temporary latency or timeout, fail open to avoid breaking POS operations
    next();
  }
};

app.use('/api', checkTrialAndLicenseMiddleware);

// API Routes
app.use('/api/categories', require('./routes/categories'));
app.use('/api/products', require('./routes/products'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/vendors', require('./routes/vendors'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/purchases', require('./routes/purchases'));

// Phase 1 Routes: Company Profile & User/Role Permissions
app.use('/api/company', require('./routes/company'));
app.use('/api/users', require('./routes/users'));

// Phase 3 Route: Inventory Control, Expiry Alerts & Stock Adjustments
app.use('/api/inventory', require('./routes/inventory'));

// Phase 9 Route: Financial Accounts & Customer/Supplier Aging Ledgers
app.use('/api/accounts', require('./routes/accounts'));
app.use('/api/expenses', require('./routes/accounts'));

// Phase 10 Route: Supplier Claims & Expired Returns Manager
app.use('/api/claims', require('./routes/claims'));

// Phase 12 Route: HR & Payroll Management Module
app.use('/api/hr', require('./routes/hr'));

// Phase 13 Route: Fixed Assets Register, Depreciation & Net Worth Valuation
app.use('/api/assets', require('./routes/assets'));

// Digital Booking Orders & Customer/Booker Order Portal
app.use('/api/orders', require('./routes/orders'));

// Phase 14 Route: Offline-First Mobile & Tablet Database Synchronization
app.use('/api/sync', require('./routes/sync'));

// Require commercial license before allowing offline desktop app download
const requireLicensedForDownload = async (req, res, next) => {
  const userId = req.headers['x-user-id'] || req.query.userId;
  if (!userId) {
    return res.status(403).json({
      error: 'Commercial license required to download the offline desktop version.',
      licenseRequired: true,
    });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: String(userId) },
      select: { id: true, role: true, isLicensed: true, licenseType: true, licenseExpiresAt: true },
    });
    const licState = isLicenseActive(user);
    const policy = getPackagePolicy(user?.licenseType);
    if (!user || (!licState.active && user.role !== 'SuperAdmin')) {
      return res.status(403).json({
        error: 'Offline desktop app download is only available after purchasing an active commercial license.',
        licenseRequired: true,
      });
    }
    if (user.role !== 'SuperAdmin' && policy.code !== 'FULL') {
      return res.status(403).json({
        error: 'Offline desktop app download requires the Full Access Package (Rs. 8,000/year).',
        upgradeRequired: true,
      });
    }
    return next();
  } catch (err) {
    return res.status(500).json({ error: 'Unable to verify license status for download.' });
  }
};

// Desktop App Installer & Portable Offline Downloads (100% Offline Mode - Paid License Only)
app.get('/api/download/desktop-app', requireLicensedForDownload, (req, res) => {
  const filePath = path.join(__dirname, '..', 'Desktop app', 'dist_installer', 'POS Desktop Application Setup 1.0.1.exe');
  if (fs.existsSync(filePath)) {
    res.download(filePath, 'CloudPOS-Desktop-Offline-Setup.exe');
  } else {
    res.status(404).json({ error: 'Desktop installer file not found on server' });
  }
});

app.get('/api/download/desktop-app-portable', requireLicensedForDownload, (req, res) => {
  const filePath = path.join(__dirname, '..', 'Desktop app', 'dist_installer', 'POS Desktop Application Portable.exe');
  if (fs.existsSync(filePath)) {
    res.download(filePath, 'CloudPOS-Desktop-Portable.exe');
  } else {
    res.status(404).json({ error: 'Desktop portable file not found on server' });
  }
});

// Serve static frontend build if present in ./public
const publicPath = path.join(__dirname, 'public');
if (fs.existsSync(publicPath)) {
  app.use(express.static(publicPath));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path === '/health') {
      return next();
    }
    const cleanPath = req.path.replace(/^\//, '').replace(/\/$/, '');
    const specificHtml = path.join(publicPath, `${cleanPath}.html`);
    if (cleanPath && fs.existsSync(specificHtml)) {
      return res.sendFile(specificHtml);
    }
    const indexHtml = path.join(publicPath, 'index.html');
    if (fs.existsSync(indexHtml)) {
      return res.sendFile(indexHtml);
    }
    next();
  });
}

// 404 Route Handler
app.use((req, res, next) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  const statusCode = err.statusCode || err.status || 500;
  res.status(statusCode).json({
    error: err.name || 'InternalServerError',
    message: err.message || 'An unexpected error occurred.',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// Server Initialization
const server = app.listen(serverPort, () => {
  console.log(`🚀 Express server running on port ${serverPort}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`⚠️ Port ${serverPort} is already in use by another process.`);
  } else {
    console.error('Server error:', err);
  }
});

prisma.$connect()
  .then(() => console.log('✅ Connected to live MariaDB / MySQL Database via Prisma Client.'))
  .catch((error) => console.warn('⚠️ MariaDB / MySQL connection failed:', error.message));

// Graceful Shutdown Handlers
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  console.log('Prisma client disconnected. Exiting...');
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  console.log('Prisma client disconnected. Exiting...');
  process.exit(0);
});

module.exports = app;

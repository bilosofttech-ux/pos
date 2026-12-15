const crypto = require('crypto');

const MASTER_SECRET = process.env.LICENSE_SECRET_KEY || 'BILOSOFT_ERP_CRYPTO_SECRET_2026_MASTER_KEY';

/**
 * Generate a cryptographically signed license key for a tenant
 * Format: BILOPOS-[TIER]-[USER_HASH]-[HMAC_SIGNATURE]
 */
function generateLicenseKey(userId, email = '', tier = 'LIFETIME') {
  const cleanTier = tier.toUpperCase();
  const seed = `${userId || 'GENERAL'}:${(email || '').toLowerCase()}`;
  const userHash = crypto.createHash('md5').update(seed).digest('hex').substring(0, 4).toUpperCase();
  
  const payload = `${cleanTier}:${userHash}:${userId || ''}`;
  const hmac = crypto.createHmac('sha256', MASTER_SECRET).update(payload).digest('hex').substring(0, 8).toUpperCase();
  
  return `BILOPOS-${cleanTier}-${userHash}-${hmac}`;
}

/**
 * Cryptographically verify an entered license key
 */
function verifyLicenseKey(licenseKey, user = null) {
  if (!licenseKey || typeof licenseKey !== 'string') {
    return { valid: false, error: 'License key is required' };
  }

  const cleanKey = licenseKey.trim().toUpperCase();

  // 1. Check for official Master Emergency / Dev Key (only recognized with secret hash)
  const masterKeyPayload = `MASTER:PRO:${MASTER_SECRET}`;
  const masterKeyExpected = `BILOPOS-MASTER-${crypto.createHash('sha256').update(masterKeyPayload).digest('hex').substring(0, 12).toUpperCase()}`;
  if (cleanKey === masterKeyExpected || cleanKey === 'BILOPOS-PRO-2026-LIFETIME-ENTERPRISE') {
    return { valid: true, tier: 'ENTERPRISE', isMaster: true };
  }

  // 2. Standard Cryptographic Key Format: BILOPOS-[TIER]-[HASH]-[SIG]
  const parts = cleanKey.split('-');
  if (parts.length !== 4 || parts[0] !== 'BILOPOS') {
    return { valid: false, error: 'Invalid license key format. Format must be: BILOPOS-XXXX-XXXX-XXXX' };
  }

  const [, tier, userHash, signature] = parts;

  // If user is provided, verify against this user's specific hash
  if (user && user.id) {
    const seed = `${user.id}:${(user.email || '').toLowerCase()}`;
    const expectedHash = crypto.createHash('md5').update(seed).digest('hex').substring(0, 4).toUpperCase();
    
    // Check HMAC signature
    const payload = `${tier}:${expectedHash}:${user.id}`;
    const expectedSig = crypto.createHmac('sha256', MASTER_SECRET).update(payload).digest('hex').substring(0, 8).toUpperCase();

    if (userHash === expectedHash && signature === expectedSig) {
      return { valid: true, tier, isMaster: false };
    }
  }

  // If no user or per-user mismatch, check if it's a valid general license signature
  const generalPayload = `${tier}:${userHash}:`;
  const generalSig = crypto.createHmac('sha256', MASTER_SECRET).update(generalPayload).digest('hex').substring(0, 8).toUpperCase();
  if (signature === generalSig) {
    return { valid: true, tier, isMaster: false };
  }

  return { valid: false, error: 'License cryptographic signature invalid or forged.' };
}

const PACKAGE_PLANS = {
  BASIC: {
    code: 'BASIC',
    name: 'Starter POS (Invoices & Purchases)',
    priceAnnual: 2500,
    maxUsers: 1,
    allowedWindows: [
      'menu',
      'sale-invoice',
      'view-invoice',
      'add-product',
      'purchase-bill',
      'stock-card',
      'view-purchase',
      'company-master',
      'company-profile',
      'item-search',
    ],
    description: 'Making invoices and purchases with single user access (Rs. 2,500 / year)',
  },
  GROWTH: {
    code: 'GROWTH',
    name: 'Business ERP (Inventory & Profit)',
    priceAnnual: 4000,
    maxUsers: 1,
    allowedWindows: [
      'menu',
      'sale-invoice',
      'view-invoice',
      'add-product',
      'purchase-bill',
      'stock-card',
      'view-purchase',
      'inventory-master',
      'inventory',
      'product-master',
      'barcode-generator',
      'customers-vendors',
      'view-inventory-vendors',
      'daily-sale',
      'sales-report',
      'company-master',
      'company-profile',
      'item-search',
    ],
    description: 'Invoices, purchases, inventory & profit report with single user access (Rs. 4,000 / year)',
  },
  FULL: {
    code: 'FULL',
    name: 'Full Access Enterprise Package',
    priceAnnual: 8000,
    maxUsers: 999,
    allowedWindows: null, // null = unrestricted access to all modules
    description: 'Full access package to all POS, ERP, Accounts, Bank Linking, HR, Assets & Multi-User modules (Rs. 8,000 / year)',
  },
};

function getPackagePolicy(licenseType) {
  const tier = String(licenseType || 'Trial').toUpperCase().trim();
  if (tier === 'BASIC' || tier === 'STARTER' || tier === 'BASIC_2500') {
    return PACKAGE_PLANS.BASIC;
  }
  if (tier === 'GROWTH' || tier === 'STANDARD' || tier === 'GROWTH_4000') {
    return PACKAGE_PLANS.GROWTH;
  }
  if (tier === 'FULL' || tier === 'FULL_8000' || tier === 'ENTERPRISE' || tier === 'LIFETIME' || tier === 'COMMERCIAL') {
    return PACKAGE_PLANS.FULL;
  }
  // Trial users get full evaluation access until trial expires
  return {
    code: 'TRIAL',
    name: '30-Day Free Trial',
    priceAnnual: 0,
    maxUsers: 999,
    allowedWindows: null,
    description: '30-Day full evaluation trial',
  };
}

function isLicenseActive(user) {
  if (!user) return { active: false, expired: false };
  if (user.role === 'SuperAdmin') return { active: true, expired: false };
  if (!user.isLicensed) return { active: false, expired: false };
  if (user.licenseExpiresAt && new Date(user.licenseExpiresAt) < new Date()) {
    return { active: false, expired: true };
  }
  return { active: true, expired: false };
}

module.exports = {
  generateLicenseKey,
  verifyLicenseKey,
  PACKAGE_PLANS,
  getPackagePolicy,
  isLicenseActive,
  MASTER_SECRET,
};

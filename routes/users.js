const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { verifyLicenseKey, generateLicenseKey, PACKAGE_PLANS, getPackagePolicy, isLicenseActive } = require('../lib/license');
const { sendOtpEmail } = require('../lib/mailer');
const crypto = require('crypto');

function canonicalizeEmail(rawEmail) {
  if (!rawEmail) return '';
  const clean = String(rawEmail).toLowerCase().trim();
  const atIdx = clean.indexOf('@');
  if (atIdx < 1) return clean;
  let local = clean.slice(0, atIdx);
  let domain = clean.slice(atIdx + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') {
    const plusIdx = local.indexOf('+');
    if (plusIdx !== -1) local = local.slice(0, plusIdx);
    local = local.replace(/\./g, '');
  }
  return `${local}@${domain}`;
}

function validateStrongPassword(pwd) {
  const clean = String(pwd || '').trim();
  if (clean.length < 6) return 'Password must be at least 6 characters long.';
  if (!/[A-Z]/.test(clean)) return 'Password must contain at least one uppercase letter (A-Z).';
  if (!/[0-9]/.test(clean)) return 'Password must contain at least one number (0-9).';
  if (!/[^A-Za-z0-9]/.test(clean)) return 'Password must contain at least one special symbol (!@#$%^&* etc.).';
  return null;
}

function parseTrustedDevices(user) {
  if (!user || !user.trustedDevices) return [];
  try {
    const parsed = JSON.parse(user.trustedDevices);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch (e) {
    return [];
  }
}

function hasTrustedDevice(user, deviceId) {
  if (!deviceId) return false;
  return parseTrustedDevices(user).includes(String(deviceId).trim());
}

function appendTrustedDevice(user, deviceId) {
  if (!deviceId) return user?.trustedDevices || null;
  const cleanDev = String(deviceId).trim();
  if (!cleanDev) return user?.trustedDevices || null;
  const list = parseTrustedDevices(user);
  if (!list.includes(cleanDev)) {
    list.push(cleanDev);
  }
  return JSON.stringify(list.slice(-20));
}

async function findUserByEmailOrCanonical(rawEmail, include = undefined) {
  const cleanEmail = String(rawEmail || '').toLowerCase().trim();
  if (!cleanEmail || !cleanEmail.includes('@')) return null;
  const canonEmail = canonicalizeEmail(cleanEmail);

  let user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: cleanEmail },
        { canonicalEmail: canonEmail },
        { email: canonEmail },
      ],
    },
    ...(include ? { include } : {}),
  });

  if (!user && canonEmail.endsWith('@gmail.com')) {
    const gmailUsers = await prisma.user.findMany({
      where: {
        OR: [
          { email: { contains: '@gmail.com' } },
          { email: { contains: '@googlemail.com' } },
        ],
      },
      ...(include ? { include } : {}),
    });
    user = gmailUsers.find((u) => u.email && canonicalizeEmail(u.email) === canonEmail) || null;
  }

  // Backfill canonicalEmail if missing on legacy user
  if (user && !user.canonicalEmail && user.email) {
    await prisma.user.update({
      where: { id: user.id },
      data: { canonicalEmail: canonicalizeEmail(user.email) },
    }).catch(() => null);
  }

  return user;
}

async function createAndSendOtp({ email, purpose, fullName = '', enforceCooldown = false }) {
  const cleanEmail = String(email || '').toLowerCase().trim();
  const canonEmail = canonicalizeEmail(cleanEmail);

  if (enforceCooldown) {
    const latest = await prisma.emailOtp.findFirst({
      where: { email: canonEmail, purpose },
      orderBy: { createdAt: 'desc' },
    });
    if (latest) {
      const elapsedSec = Math.floor((Date.now() - new Date(latest.createdAt).getTime()) / 1000);
      if (elapsedSec < 25) {
        return { cooldown: true, waitSeconds: 25 - elapsedSec };
      }
    }
  }

  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  const ttlMs = purpose === 'forgot_password' ? 15 * 60 * 1000 : 10 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);

  await prisma.emailOtp.deleteMany({
    where: { email: canonEmail, purpose },
  });

  await prisma.emailOtp.create({
    data: {
      email: canonEmail,
      code: otpCode,
      purpose,
      expiresAt,
      verified: false,
      attempts: 0,
    },
  });

  await sendOtpEmail({
    to: cleanEmail,
    code: otpCode,
    purpose,
    fullName: fullName ? String(fullName).trim() : '',
  });

  return { cooldown: false, code: otpCode, canonEmail };
}

async function verifyOtpCode({ email, purpose, otpCode }) {
  const canonEmail = canonicalizeEmail(email);
  const cleanOtp = String(otpCode || '').trim();
  const otpRecord = await prisma.emailOtp.findFirst({
    where: { email: canonEmail, purpose },
    orderBy: { createdAt: 'desc' },
  });

  if (!otpRecord) {
    return { valid: false, error: 'No active verification OTP found. Please request a new OTP code.' };
  }
  if (new Date(otpRecord.expiresAt) < new Date()) {
    return { valid: false, error: 'Verification OTP has expired. Please click Resend OTP to get a new code.' };
  }
  if ((otpRecord.attempts || 0) >= 5) {
    return { valid: false, error: 'Too many invalid OTP attempts. Please click Resend OTP for a fresh code.' };
  }
  if (otpRecord.code.trim() !== cleanOtp) {
    await prisma.emailOtp.update({
      where: { id: otpRecord.id },
      data: { attempts: { increment: 1 } },
    }).catch(() => null);
    return { valid: false, error: 'Invalid Gmail verification OTP code. Please check your inbox and try again.' };
  }

  await prisma.emailOtp.update({
    where: { id: otpRecord.id },
    data: { verified: true },
  }).catch(() => null);

  return { valid: true, otpRecord };
}

function buildAuthResponse(user, userCompany) {
  const licState = isLicenseActive(user);
  const isUserLicensed = licState.active;
  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    branch: user.branch,
    permissions: user.permissions,
    authProvider: user.authProvider || 'email',
    emailVerified: Boolean(user.emailVerified),
    isLicensed: isUserLicensed,
    licenseExpired: licState.expired,
    licenseType: user.licenseType || (isUserLicensed ? 'Commercial' : 'Trial'),
    licenseActivatedAt: user.licenseActivatedAt || null,
    licenseExpiresAt: user.licenseExpiresAt || null,
    packagePolicy: getPackagePolicy(isUserLicensed ? user.licenseType : 'Trial'),
    createdAt: user.createdAt,
    avatarUrl: user.avatarUrl,
    company: userCompany,
  };
}

function hashPassword(password) {
  if (!password) return '';
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${hash}`;
}

function verifyPassword(password, storedPassword) {
  if (!storedPassword || !password) return false;
  if (storedPassword.startsWith('scrypt:')) {
    const [, salt, hash] = storedPassword.split(':');
    try {
      const verifyHash = crypto.scryptSync(password, salt, 64).toString('hex');
      return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(verifyHash, 'hex'));
    } catch (e) {
      return false;
    }
  }
  return storedPassword === password;
}

// Available ERP Roles
const SYSTEM_ROLES = [
  'Admin',
  'Manager',
  'Accountant',
  'Cashier',
  'Salesman',
  'Purchase Officer',
  'Warehouse Manager',
];

// Available ERP Modules for Permissions
const ERP_MODULES = [
  'Sales',
  'Purchases',
  'Inventory',
  'Customers',
  'Suppliers',
  'Accounting',
  'Reports',
  'Settings',
];

// Helper: Get company profile for a user
async function getUserCompany(user) {
  if (!user || !user.id) return null;
  let company = await prisma.company.findFirst({
    where: { userId: user.id },
    include: { branches: true },
    orderBy: { createdAt: 'desc' },
  });
  if (company) return company;

  if (user.branchId) {
    const branch = await prisma.branch.findUnique({
      where: { id: user.branchId },
      include: { company: { include: { branches: true } } },
    });
    if (branch && branch.company) return branch.company;
  }

  return await prisma.company.findFirst({
    where: { userId: null },
    include: { branches: true },
    orderBy: { createdAt: 'asc' },
  });
}

// Helper: Ensure default admin account exists only on initial empty DB
async function ensureSeedUsers() {
  return;
}

// GET /api/users - List users scoped to current authenticated tenant
router.get('/', async (req, res) => {
  try {
    const currentUserId = req.headers['x-user-id'] || req.query.userId || null;
    const userRole = req.headers['x-user-role'];

    if (userRole === 'SuperAdmin') {
      const users = await prisma.user.findMany({
        include: { branch: true, permissions: true },
        orderBy: { createdAt: 'asc' },
      });
      return res.json(users);
    }

    if (currentUserId) {
      const userBranches = await prisma.branch.findMany({
        where: { company: { userId: currentUserId } },
        select: { id: true },
      });
      const branchIds = userBranches.map((b) => b.id);

      const users = await prisma.user.findMany({
        where: {
          OR: [
            { id: currentUserId },
            ...(branchIds.length > 0 ? [{ branchId: { in: branchIds } }] : []),
          ],
        },
        include: { branch: true, permissions: true },
        orderBy: { createdAt: 'asc' },
      });
      return res.json(users);
    }

    return res.json([]);
  } catch (err) {
    console.error('Error fetching users:', err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// POST /api/users/wipe-all-data - Reset all database tables to clean state
router.post('/wipe-all-data', async (req, res) => {
  try {
    await prisma.invoiceItem.deleteMany();
    await prisma.invoice.deleteMany();
    await prisma.purchaseItem.deleteMany();
    await prisma.purchase.deleteMany();
    await prisma.supplierClaimItem.deleteMany();
    await prisma.supplierClaim.deleteMany();
    await prisma.stockAdjustment.deleteMany();
    await prisma.accountTransaction.deleteMany();
    await prisma.product.deleteMany();
    await prisma.customer.deleteMany();
    await prisma.vendor.deleteMany();
    await prisma.payroll.deleteMany();
    await prisma.attendance.deleteMany();
    await prisma.leaveRequest.deleteMany();
    await prisma.employee.deleteMany();

    await ensureSeedUsers();

    res.json({ success: true, message: 'All database test records wiped clean.' });
  } catch (err) {
    console.error('Error wiping database:', err);
    res.status(500).json({ error: 'Failed to wipe database records' });
  }
});

// POST /api/users/send-signup-otp - Send real-time Gmail/Email verification OTP before registration
router.post('/send-signup-otp', async (req, res) => {
  try {
    const { email, fullName, purpose, isResend } = req.body;
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'A valid Gmail / email address is required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const otpPurpose = purpose === 'google_verify' ? 'google_verify' : 'register';

    // Strict Single-Gmail Enforcement: block duplicate accounts across devices & Gmail dot/+ aliases
    const existingUser = await findUserByEmailOrCanonical(cleanEmail);

    if (existingUser) {
      return res.status(400).json({
        error: 'An account with this Gmail already exists. Only one account is allowed per Gmail. Please sign in instead.',
        accountExists: true,
      });
    }

    const otpRes = await createAndSendOtp({
      email: cleanEmail,
      purpose: otpPurpose,
      fullName: fullName ? String(fullName).trim() : '',
      enforceCooldown: Boolean(isResend),
    });

    if (otpRes.cooldown) {
      return res.status(429).json({
        error: `Please wait ${otpRes.waitSeconds}s before requesting another OTP code.`,
        waitSeconds: otpRes.waitSeconds,
      });
    }

    return res.json({
      success: true,
      message: `Verification OTP sent to ${cleanEmail}. Please check your Gmail inbox.`,
      email: cleanEmail,
    });
  } catch (err) {
    console.error('Error sending signup OTP:', err);
    return res.status(500).json({ error: err.message || 'Failed to send verification OTP email.' });
  }
});

// POST /api/users/resend-otp - Unified Resend OTP endpoint for Register, Sign-In, Google & Forgot Password
router.post('/resend-otp', async (req, res) => {
  try {
    const { email, purpose = 'register', fullName } = req.body;
    const allowedPurposes = ['register', 'login_verify', 'google_verify', 'forgot_password'];
    const otpPurpose = allowedPurposes.includes(purpose) ? purpose : 'register';

    if (!email || !String(email).trim()) {
      return res.status(400).json({ error: 'Email address is required to resend OTP.' });
    }

    const cleanInput = String(email).toLowerCase().trim();
    let deliveryEmail = cleanInput;
    let targetFullName = fullName ? String(fullName).trim() : '';
    let matchedUser = null;

    if (otpPurpose === 'register') {
      const existingUser = await findUserByEmailOrCanonical(cleanInput);
      if (existingUser) {
        return res.status(400).json({
          error: 'An account with this Gmail already exists. Only one account is allowed per Gmail.',
        });
      }
    } else if (otpPurpose === 'login_verify' || otpPurpose === 'forgot_password') {
      matchedUser = await findUserByEmailOrCanonical(cleanInput);
      if (!matchedUser) {
        matchedUser = await prisma.user.findFirst({ where: { username: cleanInput } });
      }
      if (!matchedUser || !matchedUser.email || !matchedUser.email.includes('@')) {
        return res.status(404).json({ error: 'No registered account with a valid email was found.' });
      }
      deliveryEmail = matchedUser.email;
      targetFullName = matchedUser.fullName || targetFullName;
    } else if (otpPurpose === 'google_verify') {
      matchedUser = await findUserByEmailOrCanonical(cleanInput);
      if (matchedUser?.email) {
        deliveryEmail = matchedUser.email;
        targetFullName = matchedUser.fullName || targetFullName;
      }
    }

    const otpRes = await createAndSendOtp({
      email: deliveryEmail,
      purpose: otpPurpose,
      fullName: targetFullName,
      enforceCooldown: true,
    });

    if (otpRes.cooldown) {
      return res.status(429).json({
        error: `Please wait ${otpRes.waitSeconds}s before resending OTP.`,
        waitSeconds: otpRes.waitSeconds,
      });
    }

    if (otpPurpose === 'forgot_password' && matchedUser) {
      await prisma.user.update({
        where: { id: matchedUser.id },
        data: {
          resetToken: otpRes.code,
          resetTokenExpires: new Date(Date.now() + 15 * 60 * 1000),
        },
      });
    }

    return res.json({
      success: true,
      message: `A new verification OTP has been sent to ${deliveryEmail}. Please check your Gmail inbox.`,
      email: deliveryEmail,
    });
  } catch (err) {
    console.error('Error resending OTP:', err);
    return res.status(500).json({ error: err.message || 'Failed to resend OTP email.' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      username,
      otpCode,
      deviceId,
      businessName,
      businessType,
      storeName,
      phone,
      address,
      city,
      tagline,
      drugLicenseNo,
      ntnTaxNo,
    } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'Full Name, Email, and Password are required.' });
    }

    if (!otpCode || String(otpCode).trim().length < 4) {
      return res.status(400).json({ error: 'Email verification OTP code is required. Please verify your Gmail first.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const canonEmail = canonicalizeEmail(cleanEmail);
    const cleanPassword = String(password).trim();
    const cleanOtp = String(otpCode).trim();

    const pwdErr = validateStrongPassword(cleanPassword);
    if (pwdErr) {
      return res.status(400).json({ error: pwdErr });
    }

    let cleanUsername = username
      ? String(username).toLowerCase().trim()
      : cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '');

    if (!cleanUsername) cleanUsername = 'user_' + Math.floor(1000 + Math.random() * 9000);

    // Strictly 1 account per Gmail/email (even across devices or dot/+ aliases)
    const existingByEmail = await findUserByEmailOrCanonical(cleanEmail);
    if (existingByEmail) {
      return res.status(400).json({
        error: 'An account with this Gmail already exists. Another account cannot be created on the same Gmail.',
      });
    }

    // Verify OTP before creating account
    const otpCheck = await verifyOtpCode({ email: cleanEmail, purpose: 'register', otpCode: cleanOtp });
    if (!otpCheck.valid) {
      return res.status(400).json({ error: otpCheck.error });
    }

    const existingByUsername = await prisma.user.findFirst({
      where: { username: cleanUsername },
    });
    if (existingByUsername) {
      cleanUsername = `${cleanUsername}_${Math.floor(100 + Math.random() * 900)}`;
    }

    const newUser = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: cleanEmail,
        canonicalEmail: canonEmail,
        username: cleanUsername,
        password: hashPassword(cleanPassword),
        role: 'Admin',
        isActive: true,
        emailVerified: true,
        trustedDevices: deviceId ? appendTrustedDevice(null, deviceId) : null,
        authProvider: 'email',
        salary: 0,
        commissionRate: 0,
        overtimeRate: 0,
        permissions: {
          create: ERP_MODULES.map((mod) => ({
            module: mod,
            canCreate: true,
            canEdit: true,
            canDelete: true,
            canView: true,
            canApprove: true,
            canPrint: true,
            canExport: true,
          })),
        },
      },
      include: {
        branch: true,
        permissions: true,
      },
    });

    let userCompany = null;
    try {
      await prisma.vendor.create({
        data: {
          vendorNo: 1,
          name: `${businessName ? businessName.trim() : 'General Vendor'}`,
          area: 'Wholesale Market',
          contactNo: 'N/A',
          userId: newUser.id,
        },
      });
      await prisma.customer.create({
        data: {
          accountNo: 1,
          name: 'Counter Sale',
          address: 'Store Counter',
          contactNo: 'N/A',
          customerType: 'Retailer',
          userId: newUser.id,
        },
      });
      const finalStore = (storeName || businessName || `${fullName.trim()}'s Store`).trim();
      const finalPhone = (phone || '+92 300 0000000').trim();
      const finalAddress = (address || 'Store Counter / Main Branch').trim();
      const finalCity = (city || 'Karachi').trim();
      const finalTagline = (tagline || 'Retail & Wholesale Solutions').trim();

      userCompany = await prisma.company.create({
        data: {
          userId: newUser.id,
          name: finalStore,
          tagline: finalTagline,
          address: finalAddress,
          city: finalCity,
          country: 'Pakistan',
          phone: finalPhone,
          email: cleanEmail,
          drugLicenseNo: drugLicenseNo || null,
          ntnTaxNo: ntnTaxNo || null,
          currency: 'PKR',
          currencySymbol: 'Rs.',
          defaultTaxRate: 0.0,
        },
      });
    } catch (e) {
      console.warn('Initial vendor/customer/company setup note:', e.message);
    }

    res.status(201).json({
      ...buildAuthResponse(newUser, userCompany),
      message: 'Gmail verified and account created successfully!',
    });
  } catch (err) {
    console.error('Error registering user:', err);
    if (err.code === 'P2002') {
      return res.status(400).json({
        error: 'An account with this Gmail already exists. Only one account is allowed per Gmail.',
      });
    }
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// POST /api/users/login - Strict authentication with Gmail OTP verification on unverified account or new device
router.post('/login', async (req, res) => {
  try {
    const { username, email, password, otpCode, deviceId } = req.body;
    const identifier = username || email;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/Email and Password are required' });
    }

    await ensureSeedUsers();
    const cleanId = String(identifier).toLowerCase().trim();
    const cleanPassword = String(password).trim();

    let user = null;
    if (cleanId.includes('@')) {
      user = await findUserByEmailOrCanonical(cleanId, { branch: true, permissions: true });
    }
    if (!user) {
      user = await prisma.user.findFirst({
        where: {
          OR: [{ username: cleanId }, { email: cleanId }],
        },
        include: { branch: true, permissions: true },
      });
    }

    if (!user) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account disabled. Please contact administrator.' });
    }

    const isPasswordValid = verifyPassword(cleanPassword, user.password.trim());
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid username or password' });
    } else if (!user.password.startsWith('scrypt:')) {
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashPassword(cleanPassword) },
      }).catch(() => null);
    }

    // Strict paid-software verification: require Gmail OTP if email is not verified OR logging in from a new device/laptop
    const hasEmailForOtp = Boolean(user.email && user.email.includes('@'));
    const needsEmailVerify = !user.emailVerified;
    const needsDeviceVerify = Boolean(deviceId && !hasTrustedDevice(user, deviceId));

    if (hasEmailForOtp && (needsEmailVerify || needsDeviceVerify)) {
      if (!otpCode || !String(otpCode).trim()) {
        await createAndSendOtp({
          email: user.email,
          purpose: 'login_verify',
          fullName: user.fullName || '',
          enforceCooldown: false,
        });
        return res.json({
          requiresVerification: true,
          purpose: 'login_verify',
          reason: needsEmailVerify ? 'email_unverified' : 'new_device',
          email: user.email,
          message: `Gmail verification OTP sent to ${user.email}. Please enter the 6-digit code to verify this ${needsDeviceVerify && !needsEmailVerify ? 'new device' : 'account'}.`,
        });
      }

      const otpCheck = await verifyOtpCode({
        email: user.email,
        purpose: 'login_verify',
        otpCode: String(otpCode).trim(),
      });
      if (!otpCheck.valid) {
        return res.status(400).json({ error: otpCheck.error });
      }

      const nextTrusted = appendTrustedDevice(user, deviceId);
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          canonicalEmail: user.canonicalEmail || canonicalizeEmail(user.email),
          ...(nextTrusted ? { trustedDevices: nextTrusted } : {}),
        },
        include: { branch: true, permissions: true },
      });
    } else if (deviceId && !hasTrustedDevice(user, deviceId)) {
      const nextTrusted = appendTrustedDevice(user, deviceId);
      user = await prisma.user.update({
        where: { id: user.id },
        data: { trustedDevices: nextTrusted },
        include: { branch: true, permissions: true },
      });
    }

    const userCompany = await getUserCompany(user);
    res.json(buildAuthResponse(user, userCompany));
  } catch (err) {
    console.error('Error in user login:', err);
    res.status(500).json({ error: err.message || 'Login failed on server' });
  }
});

// POST /api/users/google-login - Strictly Gmail-OTP-verified persistent Google auth (1 account per Gmail)
router.post('/google-login', async (req, res) => {
  try {
    const { email, fullName, avatarUrl, otpCode, deviceId } = req.body;
    if (!email || !String(email).includes('@')) {
      return res.status(400).json({ error: 'A valid Gmail address is required' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const canonEmail = canonicalizeEmail(cleanEmail);
    let user = await findUserByEmailOrCanonical(cleanEmail, { branch: true, permissions: true });

    // ALWAYS require Gmail OTP verification via Resend before authenticating or registering via Google modal
    const targetOtpEmail = user?.email || cleanEmail;
    if (!otpCode || !String(otpCode).trim()) {
      await createAndSendOtp({
        email: targetOtpEmail,
        purpose: 'google_verify',
        fullName: user?.fullName || (fullName ? String(fullName).trim() : ''),
        enforceCooldown: false,
      });
      return res.json({
        requiresVerification: true,
        purpose: 'google_verify',
        existingAccount: Boolean(user),
        email: targetOtpEmail,
        message: user
          ? `Account already exists for this Gmail. Verification OTP sent to ${targetOtpEmail} to sign in to your existing account.`
          : `Verification OTP sent to ${targetOtpEmail}. Enter the 6-digit code to verify your Gmail and create your account.`,
      });
    }

    const otpCheck = await verifyOtpCode({
      email: targetOtpEmail,
      purpose: 'google_verify',
      otpCode: String(otpCode).trim(),
    });
    if (!otpCheck.valid) {
      return res.status(400).json({ error: otpCheck.error });
    }

    if (!user) {
      let cleanUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '');
      if (!cleanUsername) cleanUsername = 'user_' + Math.floor(1000 + Math.random() * 9000);
      const existingUsername = await prisma.user.findUnique({ where: { username: cleanUsername } });
      if (existingUsername) {
        cleanUsername = `${cleanUsername}_${Math.floor(100 + Math.random() * 900)}`;
      }

      user = await prisma.user.create({
        data: {
          fullName: fullName ? fullName.trim() : cleanEmail.split('@')[0],
          email: cleanEmail,
          canonicalEmail: canonEmail,
          username: cleanUsername,
          password: hashPassword('google_oauth_' + crypto.randomBytes(16).toString('hex')),
          role: 'Admin',
          authProvider: 'google',
          emailVerified: true,
          trustedDevices: deviceId ? appendTrustedDevice(null, deviceId) : null,
          avatarUrl: avatarUrl || null,
          isActive: true,
          permissions: {
            create: ERP_MODULES.map((mod) => ({
              module: mod,
              canCreate: true, canEdit: true, canDelete: true, canView: true,
              canApprove: true, canPrint: true, canExport: true,
            })),
          },
        },
        include: { branch: true, permissions: true },
      });

      try {
        await prisma.vendor.create({
          data: {
            vendorNo: 1,
            name: 'General Vendor',
            area: 'Wholesale Market',
            contactNo: 'N/A',
            userId: user.id,
          },
        });
        await prisma.customer.create({
          data: {
            accountNo: 1,
            name: 'Counter Sale',
            address: 'Store Counter',
            contactNo: 'N/A',
            customerType: 'Retailer',
            userId: user.id,
          },
        });
        await prisma.company.create({
          data: {
            userId: user.id,
            name: (user.fullName ? user.fullName.trim() : 'My') + ' Pharmacy / Store',
            tagline: 'Leading Retail & Wholesale Solutions',
            address: 'Store Counter / Main Branch',
            city: 'Karachi',
            country: 'Pakistan',
            phone: '+92 300 0000000',
            email: cleanEmail,
            currency: 'PKR',
            currencySymbol: 'Rs.',
            defaultTaxRate: 0.0,
          },
        });
      } catch (e) {}
    } else {
      if (!user.isActive) {
        return res.status(403).json({ error: 'Account disabled. Please contact administrator.' });
      }
      const nextTrusted = appendTrustedDevice(user, deviceId);
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          emailVerified: true,
          canonicalEmail: user.canonicalEmail || canonEmail,
          ...(avatarUrl && user.avatarUrl !== avatarUrl ? { avatarUrl } : {}),
          ...(nextTrusted ? { trustedDevices: nextTrusted } : {}),
        },
        include: { branch: true, permissions: true },
      });
    }

    const userCompany = await getUserCompany(user);
    res.json(buildAuthResponse(user, userCompany));
  } catch (err) {
    console.error('Error in Google login:', err);
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'An account with this Gmail already exists. Please sign in.' });
    }
    res.status(500).json({ error: err.message || 'Google authentication failed' });
  }
});

// POST /api/users/forgot-password - Generate & send real-time password reset OTP email via Resend
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || !String(email).trim()) {
      return res.status(400).json({ error: 'Email address or username is required' });
    }

    const cleanInput = String(email).toLowerCase().trim();
    let user = await findUserByEmailOrCanonical(cleanInput);
    if (!user) {
      user = await prisma.user.findFirst({ where: { username: cleanInput } });
    }

    if (!user) {
      return res.status(404).json({ error: 'No account registered with this email or username.' });
    }

    const targetEmail = user.email || cleanInput;
    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ error: 'This account does not have a valid email address for OTP delivery.' });
    }

    const otpRes = await createAndSendOtp({
      email: targetEmail,
      purpose: 'forgot_password',
      fullName: user.fullName || '',
      enforceCooldown: false,
    });

    const resetExpires = new Date(Date.now() + 15 * 60 * 1000);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: otpRes.code,
        resetTokenExpires: resetExpires,
      },
    });

    res.json({
      success: true,
      message: `Password reset OTP sent to ${targetEmail}. Please check your Gmail inbox.`,
      email: targetEmail,
    });
  } catch (err) {
    console.error('Error in forgot-password:', err);
    res.status(500).json({ error: err.message || 'Failed to send password reset email' });
  }
});

// POST /api/users/reset-password - Verify OTP and update password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword, deviceId } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: 'Email, Verification Code, and New Password are required.' });
    }

    const cleanInput = String(email).toLowerCase().trim();
    const cleanCode = String(code).trim();
    const cleanPassword = String(newPassword).trim();

    const pwdErr = validateStrongPassword(cleanPassword);
    if (pwdErr) {
      return res.status(400).json({ error: pwdErr });
    }

    let user = await findUserByEmailOrCanonical(cleanInput);
    if (!user) {
      user = await prisma.user.findFirst({ where: { username: cleanInput } });
    }

    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const otpEmail = user.email || cleanInput;
    let verified = false;
    if (user.resetToken && user.resetToken.trim() === cleanCode) {
      if (user.resetTokenExpires && new Date(user.resetTokenExpires) < new Date()) {
        return res.status(400).json({ error: 'Verification code has expired. Please click Resend Code.' });
      }
      verified = true;
    } else if (otpEmail.includes('@')) {
      const otpCheck = await verifyOtpCode({ email: otpEmail, purpose: 'forgot_password', otpCode: cleanCode });
      if (otpCheck.valid) verified = true;
    }

    if (!verified) {
      return res.status(400).json({ error: 'Invalid verification code. Please check your Gmail and try again.' });
    }

    const nextTrusted = appendTrustedDevice(user, deviceId);
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        password: hashPassword(cleanPassword),
        resetToken: null,
        resetTokenExpires: null,
        emailVerified: true,
        canonicalEmail: user.canonicalEmail || (user.email ? canonicalizeEmail(user.email) : null),
        ...(nextTrusted ? { trustedDevices: nextTrusted } : {}),
      },
      include: { branch: true, permissions: true },
    });

    const userCompany = await getUserCompany(updatedUser);
    res.json({
      success: true,
      message: 'Password reset successfully! Signing you in...',
      user: buildAuthResponse(updatedUser, userCompany),
    });
  } catch (err) {
    console.error('Error in reset-password:', err);
    res.status(500).json({ error: err.message || 'Failed to reset password' });
  }
});

// POST /api/users/change-password - Change password for authenticated session
router.post('/change-password', async (req, res) => {
  try {
    const { userId, currentPassword, newPassword } = req.body;
    const targetUserId = userId || req.headers['x-user-id'];

    if (!targetUserId || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current Password and New Password are required.' });
    }

    if (String(newPassword).trim().length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    if (!verifyPassword(String(currentPassword).trim(), user.password.trim())) {
      return res.status(401).json({ error: 'Current password does not match.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashPassword(String(newPassword).trim()) },
    });

    res.json({ success: true, message: 'Password changed successfully!' });
  } catch (err) {
    console.error('Error in change-password:', err);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

const permissionsCache = new Map();

// GET /api/users/:id/permissions - Real-time permission polling
router.get('/:id/permissions', async (req, res) => {
  const { id } = req.params;
  const cached = permissionsCache.get(id);
  if (cached && cached.expires > Date.now()) {
    return res.json(cached.data);
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      include: { branch: true, permissions: true },
    });

    if (!user) {
      return res.json({
        id,
        role: 'Admin',
        isActive: true,
        permissions: ERP_MODULES.map((mod) => ({
          module: mod,
          canCreate: true, canEdit: true, canDelete: true, canView: true,
          canApprove: true, canPrint: true, canExport: true,
        })),
      });
    }

    const licState = isLicenseActive(user);
    const activeLicensed = licState.active;
    const payload = {
      id: user.id,
      role: user.role,
      isActive: user.isActive,
      isLicensed: activeLicensed,
      licenseExpired: licState.expired,
      licenseType: user.licenseType || (activeLicensed ? 'Commercial' : 'Trial'),
      licenseExpiresAt: user.licenseExpiresAt || null,
      packagePolicy: getPackagePolicy(activeLicensed ? user.licenseType : 'Trial'),
      permissions: user.permissions,
    };
    permissionsCache.set(id, { data: payload, expires: Date.now() + 60 * 1000 }); // 60s cache

    res.json(payload);
  } catch (err) {
    console.warn('Notice: permissions DB fallback used:', err.message);
    res.json({
      id,
      role: 'Admin',
      isActive: true,
      permissions: ERP_MODULES.map((mod) => ({
        module: mod,
        canCreate: true, canEdit: true, canDelete: true, canView: true,
        canApprove: true, canPrint: true, canExport: true,
      })),
    });
  }
});

// POST /api/users - Create a new user account with default role permissions
router.post('/', async (req, res) => {
  try {
    const { username, fullName, email, password, role, branchId, salary, joiningDate, commissionRate, overtimeRate } = req.body;

    if (!username || !fullName) {
      return res.status(400).json({ error: 'Username and Full Name are required' });
    }

    // Enforce Single-User Package Limit (Package 1: Rs. 2,500/yr & Package 2: Rs. 4,000/yr)
    const creatorUserId = req.headers['x-user-id'] || req.body?.ownerUserId;
    if (creatorUserId) {
      const owner = await prisma.user.findUnique({
        where: { id: String(creatorUserId) },
        select: { id: true, role: true, isLicensed: true, licenseType: true, licenseExpiresAt: true },
      });
      const licState = isLicenseActive(owner);
      if (owner && licState.active && owner.role !== 'SuperAdmin') {
        const policy = getPackagePolicy(owner.licenseType);
        if (policy.maxUsers <= 1) {
          return res.status(403).json({
            error: `Your current package (${policy.name}) allows only 1 user. Upgrade to the Full Access Package (Rs. 8,000/year) to add more users.`,
            upgradeRequired: true,
          });
        }
      }
    }

    let cleanStaffEmail = null;
    let canonStaffEmail = null;
    if (email && String(email).trim()) {
      cleanStaffEmail = String(email).toLowerCase().trim();
      canonStaffEmail = canonicalizeEmail(cleanStaffEmail);
      const dupEmail = await findUserByEmailOrCanonical(cleanStaffEmail);
      if (dupEmail) {
        return res.status(400).json({ error: 'An account with this Gmail/email already exists. Only one account is allowed per email.' });
      }
    }

    const assignedRole = SYSTEM_ROLES.includes(role) ? role : 'Salesman';
    const isFullAccess = assignedRole === 'Admin' || assignedRole === 'Manager';

    const newUser = await prisma.user.create({
      data: {
        username: username.toLowerCase().trim(),
        fullName,
        email: cleanStaffEmail,
        canonicalEmail: canonStaffEmail,
        password: password ? hashPassword(String(password).trim()) : hashPassword('123456'),
        role: assignedRole,
        branchId: branchId || null,
        salary: salary !== undefined && salary !== '' ? parseFloat(salary) : 0.0,
        joiningDate: joiningDate ? new Date(joiningDate) : new Date(),
        commissionRate: commissionRate !== undefined && commissionRate !== '' ? parseFloat(commissionRate) : 1.0,
        overtimeRate: overtimeRate !== undefined && overtimeRate !== '' ? parseFloat(overtimeRate) : 0.0,
        isActive: true,
        permissions: {
          create: ERP_MODULES.map((mod) => ({
            module: mod,
            canCreate: isFullAccess || ['Sales', 'Purchases'].includes(mod),
            canEdit: isFullAccess || ['Sales', 'Purchases'].includes(mod),
            canDelete: isFullAccess,
            canView: true,
            canApprove: isFullAccess,
            canPrint: true,
            canExport: isFullAccess,
          })),
        },
      },
      include: {
        branch: true,
        permissions: true,
      },
    });

    res.json(newUser);
  } catch (err) {
    console.error('Error creating user:', err);
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'Username already exists' });
    }
    res.status(500).json({ error: 'Failed to create user account' });
  }
});

// PUT /api/users/:id - Edit user profile / role / salary / commission / overtime / active state
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { fullName, email, password, role, branchId, salary, joiningDate, commissionRate, overtimeRate, isActive } = req.body;

    let cleanEmail = undefined;
    let canonEmail = undefined;
    if (email !== undefined) {
      if (email && String(email).trim()) {
        cleanEmail = String(email).toLowerCase().trim();
        canonEmail = canonicalizeEmail(cleanEmail);
        const dup = await findUserByEmailOrCanonical(cleanEmail);
        if (dup && dup.id !== id) {
          return res.status(400).json({ error: 'This Gmail/email is already registered to another account.' });
        }
      } else {
        cleanEmail = null;
        canonEmail = null;
      }
    }

    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName,
        email: cleanEmail,
        canonicalEmail: canonEmail,
        password: password && String(password).trim() ? hashPassword(String(password).trim()) : undefined,
        role: SYSTEM_ROLES.includes(role) ? role : undefined,
        branchId: branchId || null,
        salary: salary !== undefined ? parseFloat(salary) : undefined,
        joiningDate: joiningDate ? new Date(joiningDate) : undefined,
        commissionRate: commissionRate !== undefined ? parseFloat(commissionRate) : undefined,
        overtimeRate: overtimeRate !== undefined ? parseFloat(overtimeRate) : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
      },
      include: {
        branch: true,
        permissions: true,
      },
    });

    permissionsCache.delete(id);
    if (req.app?.locals?.invalidateTenantUser) {
      req.app.locals.invalidateTenantUser(id);
    }

    res.json(updated);
  } catch (err) {
    console.error('Error updating user:', err);
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'Email or username already exists.' });
    }
    res.status(500).json({ error: 'Failed to update user' });
  }
});

// POST /api/users/:id/permissions - Save granular module permissions
router.post('/:id/permissions', async (req, res) => {
  try {
    const { id } = req.params;
    const { permissions } = req.body; // Array of permission objects

    if (!Array.isArray(permissions)) {
      return res.status(400).json({ error: 'Permissions array required' });
    }

    // Delete existing & recreate permissions inside transaction
    await prisma.$transaction([
      prisma.userPermission.deleteMany({ where: { userId: id } }),
      prisma.userPermission.createMany({
        data: permissions.map((p) => ({
          userId: id,
          module: p.module,
          canCreate: Boolean(p.canCreate),
          canEdit: Boolean(p.canEdit),
          canDelete: Boolean(p.canDelete),
          canView: Boolean(p.canView),
          canApprove: Boolean(p.canApprove),
          canPrint: Boolean(p.canPrint),
          canExport: Boolean(p.canExport),
        })),
      }),
    ]);

    const updatedUser = await prisma.user.findUnique({
      where: { id },
      include: { branch: true, permissions: true },
    });

    res.json(updatedUser);
  } catch (err) {
    console.error('Error updating permissions:', err);
    res.status(500).json({ error: 'Failed to update user permissions' });
  }
});

// GET /api/users/:id/sales-report - Fetch salesman sales, profit breakdown & commission with time filters
router.get('/:id/sales-report', async (req, res) => {
  try {
    const { id } = req.params;
    const { filter = 'all', startDate, endDate, commissionRate } = req.query;

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { id: id },
          { username: id.toLowerCase().trim() },
        ],
      },
      include: { branch: true },
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    const effectiveRate = commissionRate !== undefined && commissionRate !== null && !isNaN(parseFloat(commissionRate))
      ? parseFloat(commissionRate)
      : (user.commissionRate !== undefined && user.commissionRate !== null ? user.commissionRate : 1.0);

    // Build flexible search terms for matching salesman field on invoices
    const termsSet = new Set();
    if (user.username) {
      termsSet.add(user.username.trim());
      termsSet.add(`@${user.username.trim()}`);
    }
    if (user.fullName) {
      termsSet.add(user.fullName.trim());
      // Add individual name parts (e.g. 'Shaheer')
      user.fullName.trim().split(/\s+/).forEach((part) => {
        if (part.length >= 3) termsSet.add(part);
      });
    }

    const searchTerms = Array.from(termsSet);

    // Query invoices from database matching any of the salesman terms
    const allInvoices = await prisma.invoice.findMany({
      where: {
        OR: searchTerms.map((t) => ({
          salesman: { contains: t },
        })),
      },
      include: {
        customer: true,
        items: {
          include: {
            product: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Date filtering logic
    const now = new Date();
    let filtered = allInvoices;

    if (filter === 'today' || filter === 'day') {
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      filtered = allInvoices.filter((inv) => {
        const d = new Date(inv.createdAt || inv.invoiceDate);
        return d >= startOfDay && d <= endOfDay;
      });
    } else if (filter === 'week') {
      const day = now.getDay();
      const diffToMonday = (day + 6) % 7;
      const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMonday, 0, 0, 0, 0);
      filtered = allInvoices.filter((inv) => {
        const d = new Date(inv.createdAt || inv.invoiceDate);
        return d >= startOfWeek;
      });
    } else if (filter === 'month') {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      filtered = allInvoices.filter((inv) => {
        const d = new Date(inv.createdAt || inv.invoiceDate);
        return d >= startOfMonth;
      });
    } else if (filter === 'custom' && (startDate || endDate)) {
      const start = startDate ? new Date(startDate + 'T00:00:00') : new Date(0);
      const end = endDate ? new Date(endDate + 'T23:59:59.999') : new Date(8640000000000000);
      filtered = allInvoices.filter((inv) => {
        const d = new Date(inv.createdAt || inv.invoiceDate);
        return d >= start && d <= end;
      });
    }

    let totalSales = 0;
    let totalCost = 0;
    let totalProfit = 0;
    let totalCommission = 0;
    let activeInvoicesCount = 0;
    let returnedInvoicesCount = 0;

    const invoicesBreakdown = filtered.map((inv) => {
      const isRet = Boolean(inv.isReturned || inv.status === 'Returned');
      const invoiceTotal = Number(inv.totalAmount || 0);
      let invoiceCost = 0;

      (inv.items || []).forEach((item) => {
        const storedCost = (item.costPrice !== undefined && item.costPrice !== null && Number(item.costPrice) > 0)
          ? Number(item.costPrice)
          : (item.product ? (item.product.costPrice || (item.product.tradePrice * 0.85)) : (Number(item.stp || 0) * 0.85));

        const qty = item.quantity || 1;
        const bonus = item.bonus || 0;
        const totalUnits = qty + bonus;
        invoiceCost += storedCost * totalUnits;
      });

      const baseProfit = Math.round(invoiceTotal - invoiceCost);
      const baseCommission = Math.round((invoiceTotal * effectiveRate) / 100);

      // If returned, minus profit and minus commission
      const invoiceProfit = isRet ? -baseProfit : baseProfit;
      const profitMargin = invoiceTotal > 0 ? ((baseProfit / invoiceTotal) * 100).toFixed(1) : '0.0';
      const commissionAmount = isRet ? -baseCommission : baseCommission;

      if (!isRet) {
        totalSales += invoiceTotal;
        totalCost += invoiceCost;
        totalProfit += invoiceProfit;
        totalCommission += commissionAmount;
        activeInvoicesCount++;
      } else {
        totalSales -= invoiceTotal;
        totalCost -= invoiceCost;
        totalProfit += invoiceProfit; // negative
        totalCommission += commissionAmount; // negative
        returnedInvoicesCount++;
      }

      const invDateStr = inv.createdAt ? new Date(inv.createdAt).toISOString().split('T')[0] : (inv.invoiceDate || 'N/A');
      const invDateTimeStr = inv.createdAt ? new Date(inv.createdAt).toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }) : invDateStr;

      return {
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        date: invDateStr,
        dateTime: invDateTimeStr,
        customerName: inv.customer ? inv.customer.name : (inv.customerName || 'Counter Sale'),
        customerAccNo: inv.customer ? (inv.customer.accountNo || inv.customer.id) : '',
        salesman: inv.salesman,
        totalAmount: invoiceTotal,
        totalCost: Math.round(invoiceCost),
        totalProfit: invoiceProfit,
        profitMarginPercent: parseFloat(profitMargin),
        commissionRate: effectiveRate,
        commissionAmount: commissionAmount,
        status: isRet ? 'Returned' : (inv.status || 'Paid'),
        isReturned: isRet,
        itemsCount: (inv.items || []).length,
      };
    });

    res.json({
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        commissionRate: effectiveRate,
        salary: user.salary || 0,
        overtimeRate: user.overtimeRate || 0,
        joiningDate: user.joiningDate,
      },
      filter,
      summary: {
        totalInvoicesCount: invoicesBreakdown.length,
        activeInvoicesCount,
        returnedInvoicesCount,
        totalSalesVolume: totalSales,
        totalCostVolume: Math.round(totalCost),
        totalProfit: totalProfit,
        overallProfitMargin: totalSales > 0 ? parseFloat(((totalProfit / totalSales) * 100).toFixed(1)) : 0,
        totalCommission: totalCommission,
        commissionRate: effectiveRate,
      },
      invoices: invoicesBreakdown,
    });
  } catch (err) {
    console.error('Error in salesman sales-report:', err);
    res.status(500).json({ error: 'Failed to fetch salesman sales report' });
  }
});

// DELETE /api/users/:id - Delete user account permanently when employee leaves job
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Find by ID or username
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { id: id },
          { username: id.toLowerCase().trim() }
        ]
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found' });
    }

    if (user.role === 'Admin' && user.username.toLowerCase() === 'admin') {
      return res.status(400).json({ error: 'Cannot delete primary root System Administrator account.' });
    }

    await prisma.$transaction([
      prisma.userPermission.deleteMany({ where: { userId: user.id } }),
      prisma.user.delete({ where: { id: user.id } }),
    ]);

    res.json({ success: true, message: `User account @${user.username} deleted permanently.` });
  } catch (err) {
    console.error('Error deleting user account:', err);
    res.status(500).json({ error: 'Failed to delete user account' });
  }
});

// POST /api/users/delete-account - Self-service permanent account & data deletion (Play Store Policy)
router.post('/delete-account', async (req, res) => {
  try {
    const { userId, identifier, email, password } = req.body;
    const lookup = identifier || email || userId || req.headers['x-user-id'];

    if (!lookup || !password) {
      return res.status(400).json({ error: 'Account email/username and current password are required.' });
    }

    const cleanLookup = String(lookup).toLowerCase().trim();
    const cleanPassword = String(password).trim();

    let user = null;
    if (userId || req.headers['x-user-id']) {
      const targetId = String(userId || req.headers['x-user-id']).trim();
      user = await prisma.user.findUnique({ where: { id: targetId } });
    }
    if (!user && cleanLookup.includes('@')) {
      user = await findUserByEmailOrCanonical(cleanLookup);
    }
    if (!user) {
      user = await prisma.user.findFirst({
        where: {
          OR: [{ id: cleanLookup }, { username: cleanLookup }, { email: cleanLookup }],
        },
      });
    }

    if (!user) {
      return res.status(404).json({ error: 'No matching user account found.' });
    }

    if (user.role === 'SuperAdmin' || (user.role === 'Admin' && user.username.toLowerCase() === 'admin')) {
      return res.status(400).json({ error: 'Primary system administrator account cannot be self-deleted.' });
    }

    if (!verifyPassword(cleanPassword, user.password.trim())) {
      return res.status(401).json({ error: 'Incorrect password. Account deletion cancelled.' });
    }

    const canonEmail = user.canonicalEmail || (user.email ? canonicalizeEmail(user.email) : null);

    await prisma.$transaction(async (tx) => {
      await tx.invoice.deleteMany({ where: { userId: user.id } });
      await tx.purchase.deleteMany({ where: { userId: user.id } });
      await tx.supplierClaim.deleteMany({ where: { userId: user.id } });
      await tx.stockAdjustment.deleteMany({ where: { userId: user.id } });
      await tx.accountTransaction.deleteMany({ where: { userId: user.id } });
      await tx.product.deleteMany({ where: { userId: user.id } });
      await tx.customer.deleteMany({ where: { userId: user.id } });
      await tx.vendor.deleteMany({ where: { userId: user.id } });
      await tx.employee.deleteMany({ where: { userId: user.id } });
      await tx.fixedAsset.deleteMany({ where: { userId: user.id } });
      await tx.bankAccount.deleteMany({ where: { userId: user.id } });
      await tx.company.deleteMany({ where: { userId: user.id } });
      if (canonEmail) {
        await tx.emailOtp.deleteMany({ where: { email: canonEmail } });
      }
      await tx.userPermission.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
    });

    permissionsCache.delete(user.id);
    if (req.app?.locals?.invalidateTenantUser) {
      req.app.locals.invalidateTenantUser(user.id);
    }

    return res.json({
      success: true,
      message: 'Your account and all associated store data have been permanently deleted.',
    });
  } catch (err) {
    console.error('Error in self-service delete-account:', err);
    return res.status(500).json({ error: err.message || 'Failed to delete account' });
  }
});


// GET /api/users/trial-status - Authoritative server-verified trial & annual package countdown
router.get('/trial-status', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || req.query.userId;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        isLicensed: true,
        licenseKey: true,
        licenseType: true,
        licenseActivatedAt: true,
        licenseExpiresAt: true,
        createdAt: true,
      },
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const now = Date.now();
    const createdMs = new Date(user.createdAt).getTime();
    const MS_PER_DAY = 1000 * 60 * 60 * 24;
    const trialDurationMs = 30 * MS_PER_DAY;
    const expiresAtMs = createdMs + trialDurationMs;
    const msRemaining = Math.max(0, expiresAtMs - now);

    const licState = isLicenseActive(user);
    const isLicensed = licState.active;
    const daysRemaining = isLicensed
      ? (user.licenseExpiresAt ? Math.max(0, Math.ceil((new Date(user.licenseExpiresAt).getTime() - now) / MS_PER_DAY)) : 365)
      : Math.max(0, Math.ceil(msRemaining / MS_PER_DAY));
    const elapsedDays = isLicensed ? 0 : Math.min(30, Math.max(0, 30 - daysRemaining));
    const isExpired = !isLicensed && (licState.expired || msRemaining <= 0);

    return res.json({
      userId: user.id,
      serverTime: new Date(now).toISOString(),
      createdAt: user.createdAt,
      expiresAt: user.licenseExpiresAt ? new Date(user.licenseExpiresAt).toISOString() : new Date(expiresAtMs).toISOString(),
      elapsedDays,
      daysRemaining,
      isExpired,
      isLicensed,
      licenseExpired: licState.expired,
      licenseType: user.licenseType || (isLicensed ? 'Commercial' : 'Trial'),
      licenseActivatedAt: user.licenseActivatedAt || null,
      licenseExpiresAt: user.licenseExpiresAt || null,
      packagePolicy: getPackagePolicy(isLicensed ? user.licenseType : 'Trial'),
      packages: PACKAGE_PLANS,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/users/license/activate - Cryptographically authenticate and activate annual commercial license
router.post('/license/activate', async (req, res) => {
  try {
    const { licenseKey, userId } = req.body;
    const targetUserId = userId || req.headers['x-user-id'];

    if (!targetUserId) {
      return res.status(400).json({ error: 'User account ID is required for activation.' });
    }
    if (!licenseKey || typeof licenseKey !== 'string') {
      return res.status(400).json({ error: 'License key is required.' });
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    const verification = verifyLicenseKey(licenseKey, user);
    if (!verification.valid) {
      return res.status(400).json({ error: verification.error || 'Invalid or unverified license key.' });
    }

    const cleanKey = licenseKey.trim().toUpperCase();
    const now = new Date();
    const annualExpiry = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    const resolvedTier = verification.tier || 'FULL';

    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        isLicensed: true,
        licenseKey: cleanKey,
        licenseType: resolvedTier,
        licenseActivatedAt: now,
        licenseExpiresAt: annualExpiry,
      },
    });

    permissionsCache.delete(targetUserId);
    if (req.app?.locals?.invalidateTenantUser) {
      req.app.locals.invalidateTenantUser(targetUserId);
    }

    const policy = getPackagePolicy(updated.licenseType);
    return res.json({
      success: true,
      message: `${policy.name} activated for 1 year (valid until ${annualExpiry.toLocaleDateString()})!`,
      user: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        createdAt: updated.createdAt,
        isLicensed: true,
        licenseExpired: false,
        licenseType: updated.licenseType,
        licenseActivatedAt: updated.licenseActivatedAt,
        licenseExpiresAt: updated.licenseExpiresAt,
        packagePolicy: policy,
      },
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/users/license/generate - Admin utility to generate genuine keys
router.post('/license/generate', async (req, res) => {
  try {
    const { userId, email, tier, adminKey } = req.body;
    if (adminKey !== 'BilalAdmin2026MasterKey@') {
      return res.status(403).json({ error: 'Unauthorized key generation' });
    }
    const key = generateLicenseKey(userId, email, tier || 'LIFETIME');
    return res.json({ licenseKey: key, tier: tier || 'LIFETIME' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;


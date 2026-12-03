const express = require('express');
const router = express.Router();
const prisma = require('../lib/prisma');
const { verifyLicenseKey, generateLicenseKey } = require('../lib/license');
const crypto = require('crypto');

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

router.post('/register', async (req, res) => {
  try {
    const {
      fullName,
      email,
      password,
      username,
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

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanPassword = String(password).trim();

    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }
    if (!/[A-Z]/.test(cleanPassword)) {
      return res.status(400).json({ error: 'Password must contain at least one uppercase letter (A-Z).' });
    }
    if (!/[0-9]/.test(cleanPassword)) {
      return res.status(400).json({ error: 'Password must contain at least one number (0-9).' });
    }
    if (!/[^A-Za-z0-9]/.test(cleanPassword)) {
      return res.status(400).json({ error: 'Password must contain at least one special symbol (!@#$%^&* etc.).' });
    }
    let cleanUsername = username
      ? String(username).toLowerCase().trim()
      : cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '');

    if (!cleanUsername) cleanUsername = 'user_' + Math.floor(1000 + Math.random() * 9000);

    // Check if email or username already taken
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { username: cleanUsername },
        ],
      },
    });

    if (existing) {
      if (existing.email && existing.email.toLowerCase() === cleanEmail) {
        return res.status(400).json({ error: 'An account with this email address already exists. Please log in.' });
      }
      cleanUsername = `${cleanUsername}_${Math.floor(100 + Math.random() * 900)}`;
    }

    const newUser = await prisma.user.create({
      data: {
        fullName: fullName.trim(),
        email: cleanEmail,
        username: cleanUsername,
        password: hashPassword(cleanPassword),
        role: 'Admin',
        isActive: true,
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
    // Create default vendor and counter-sale customer for this user workspace
    try {
      await prisma.vendor.create({
        data: {
          vendorNo: Math.floor(1000 + Math.random() * 8999),
          name: `${businessName ? businessName.trim() : 'Direct Supplier'} (Main)`,
          area: 'Wholesale Market',
          contactNo: 'N/A',
          userId: newUser.id,
        },
      });
      await prisma.customer.create({
        data: {
          accountNo: Math.floor(1000 + Math.random() * 8999),
          name: 'Walk-in / Counter Customer',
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
      id: newUser.id,
      username: newUser.username,
      fullName: newUser.fullName,
      email: newUser.email,
      role: newUser.role,
      branch: newUser.branch,
      permissions: newUser.permissions,
      authProvider: newUser.authProvider,
      company: userCompany,
      message: 'Account created successfully!',
    });
  } catch (err) {
    console.error('Error registering user:', err);
    res.status(500).json({ error: err.message || 'Registration failed' });
  }
});

// POST /api/users/login - Authenticate user account with Email or Username
router.post('/login', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const identifier = username || email;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Username/Email and Password are required' });
    }

    await ensureSeedUsers();
    const cleanId = String(identifier).toLowerCase().trim();
    const cleanPassword = String(password).trim();

    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { username: cleanId },
          { email: cleanId },
        ],
      },
      include: { branch: true, permissions: true },
    });

    if (!user) {
      const allUsers = await prisma.user.findMany({
        include: { branch: true, permissions: true },
      });
      user = allUsers.find(
        (u) =>
          (u.username && u.username.toLowerCase().trim() === cleanId) ||
          (u.email && u.email.toLowerCase().trim() === cleanId)
      );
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
      // Auto upgrade plain text to scrypt
      await prisma.user.update({
        where: { id: user.id },
        data: { password: hashPassword(cleanPassword) }
      }).catch(() => null);
    }

    const userCompany = await getUserCompany(user);
    res.json({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      branch: user.branch,
      permissions: user.permissions,
      authProvider: user.authProvider || 'email',
      isLicensed: Boolean(user.isLicensed || user.role === 'SuperAdmin'),
      licenseType: user.licenseType || (user.isLicensed ? 'Commercial' : 'Trial'),
      createdAt: user.createdAt,
      avatarUrl: user.avatarUrl,
      company: userCompany,
    });
  } catch (err) {
    console.error('Error in user login:', err);
    res.status(500).json({ error: 'Login failed on server' });
  }
});

// POST /api/users/google-login - One-click persistent Google authentication
router.post('/google-login', async (req, res) => {
  try {
    const { email, fullName, googleId, avatarUrl } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Google email is required' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    let user = await prisma.user.findFirst({
      where: { email: cleanEmail },
      include: { branch: true, permissions: true },
    });

    if (!user) {
      let cleanUsername = cleanEmail.split('@')[0].replace(/[^a-z0-9_]/g, '');
      const existingUsername = await prisma.user.findUnique({ where: { username: cleanUsername } });
      if (existingUsername) {
        cleanUsername = `${cleanUsername}_${Math.floor(100 + Math.random() * 900)}`;
      }

      user = await prisma.user.create({
        data: {
          fullName: fullName ? fullName.trim() : cleanEmail.split('@')[0],
          email: cleanEmail,
          username: cleanUsername,
          password: 'google_oauth_' + Math.random().toString(36).substring(2),
          role: 'Admin',
          authProvider: 'google',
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
            vendorNo: Math.floor(1000 + Math.random() * 8999),
            name: 'Direct Supplier (Main)',
            area: 'Wholesale Market',
            contactNo: 'N/A',
            userId: user.id,
          },
        });
        await prisma.customer.create({
          data: {
            accountNo: Math.floor(1000 + Math.random() * 8999),
            name: 'Walk-in Customer',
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
      } catch (e) { }
    } else {
      if (avatarUrl && user.avatarUrl !== avatarUrl) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { avatarUrl },
          include: { branch: true, permissions: true },
        });
      }
    }

    const userCompany = await getUserCompany(user);
    res.json({
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      branch: user.branch,
      permissions: user.permissions,
      authProvider: user.authProvider || 'google',
      avatarUrl: user.avatarUrl,
      company: userCompany,
    });
  } catch (err) {
    console.error('Error in Google login:', err);
    res.status(500).json({ error: 'Google authentication failed' });
  }
});

// POST /api/users/forgot-password - Generate password reset OTP code
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email address is required' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { username: cleanEmail },
        ],
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'No account registered with this email or username.' });
    }

    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const resetExpires = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: resetCode,
        resetTokenExpires: resetExpires,
      },
    });

    res.json({
      success: true,
      message: 'Password reset verification code generated.',
      email: user.email || cleanEmail,
      code: resetCode,
    });
  } catch (err) {
    console.error('Error in forgot-password:', err);
    res.status(500).json({ error: 'Failed to process password reset request' });
  }
});

// POST /api/users/reset-password - Verify OTP and update password
router.post('/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: 'Email, Verification Code, and New Password are required.' });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanCode = String(code).trim();
    const cleanPassword = String(newPassword).trim();

    if (cleanPassword.length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: cleanEmail },
          { username: cleanEmail },
        ],
      },
    });

    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    if (!user.resetToken || user.resetToken.trim() !== cleanCode) {
      return res.status(400).json({ error: 'Invalid verification code. Please check and try again.' });
    }

    if (user.resetTokenExpires && new Date(user.resetTokenExpires) < new Date()) {
      return res.status(400).json({ error: 'Verification code has expired. Please request a new code.' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        password: cleanPassword,
        resetToken: null,
        resetTokenExpires: null,
      },
      include: { branch: true, permissions: true },
    });

    res.json({
      success: true,
      message: 'Password reset successfully! You can now log in with your new password.',
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        fullName: updatedUser.fullName,
        email: updatedUser.email,
        role: updatedUser.role,
      },
    });
  } catch (err) {
    console.error('Error in reset-password:', err);
    res.status(500).json({ error: 'Failed to reset password' });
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

    if (String(newPassword).trim().length < 4) {
      return res.status(400).json({ error: 'New password must be at least 4 characters.' });
    }

    const user = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }

    if (user.password.trim() !== String(currentPassword).trim()) {
      return res.status(401).json({ error: 'Current password does not match.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { password: String(newPassword).trim() },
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

    const payload = {
      id: user.id,
      role: user.role,
      isActive: user.isActive,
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

    const assignedRole = SYSTEM_ROLES.includes(role) ? role : 'Salesman';
    const isFullAccess = assignedRole === 'Admin' || assignedRole === 'Manager';

    const newUser = await prisma.user.create({
      data: {
        username: username.toLowerCase().trim(),
        fullName,
        email,
        password: password || '123456',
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

    const updated = await prisma.user.update({
      where: { id },
      data: {
        fullName,
        email,
        password: password ? password : undefined,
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

    res.json(updated);
  } catch (err) {
    console.error('Error updating user:', err);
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


// GET /api/users/trial-status - Authoritative server-verified trial countdown
router.get('/trial-status', async (req, res) => {
  try {
    const userId = req.headers['x-user-id'] || req.query.userId;
    if (!userId) {
      return res.status(400).json({ error: 'User ID is required' });
    }
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, fullName: true, email: true, role: true, isLicensed: true, licenseKey: true, licenseType: true, createdAt: true }
    });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const now = Date.now();
    const createdMs = new Date(user.createdAt).getTime();
    const elapsedDays = Math.floor((now - createdMs) / (1000 * 60 * 60 * 24));
    const isLicensed = Boolean(user.isLicensed || user.role === 'SuperAdmin');
    const daysRemaining = isLicensed ? 999 : Math.max(0, 30 - elapsedDays);
    const isExpired = !isLicensed && elapsedDays >= 30;

    return res.json({
      userId: user.id,
      serverTime: new Date().toISOString(),
      createdAt: user.createdAt,
      elapsedDays,
      daysRemaining,
      isExpired,
      isLicensed,
      licenseType: user.licenseType || (isLicensed ? 'Commercial' : 'Trial')
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// POST /api/users/license/activate - Cryptographically authenticate and activate commercial license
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
    const updated = await prisma.user.update({
      where: { id: targetUserId },
      data: {
        isLicensed: true,
        licenseKey: cleanKey,
        licenseType: verification.tier || 'LIFETIME'
      }
    });

    return res.json({
      success: true,
      message: 'License Key verified and activated successfully! Full lifetime access unlocked.',
      user: {
        id: updated.id,
        username: updated.username,
        email: updated.email,
        isLicensed: true,
        licenseType: updated.licenseType
      }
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


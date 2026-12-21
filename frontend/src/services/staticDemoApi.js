const USERS_KEY = 'resqnow_demo_users';
const OTPS_KEY = 'resqnow_demo_otps';
const CONTACTS_KEY = 'resqnow_demo_contacts';

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeJson = (key, value) => {
  localStorage.setItem(key, JSON.stringify(value));
};

const hashPassword = async (password) => {
  const bytes = new TextEncoder().encode(String(password));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

const parseBody = (options) => {
  if (!options?.body) return {};
  try {
    return typeof options.body === 'string' ? JSON.parse(options.body) : options.body;
  } catch {
    return {};
  }
};

const makeError = (message, status = 400) => {
  const err = new Error(message);
  err.status = status;
  return err;
};

export const isStaticDemoMode = () => {
  if (import.meta.env.VITE_API_URL) return false;
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('github.io');
};

export const handleStaticDemoApi = async (endpoint, options = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const body = parseBody(options);

  if (endpoint === '/auth/register' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role || 'user';
    const name = String(body.name || '').trim();

    if (!name || !email || !password) {
      throw makeError('Please fill in all required fields.');
    }

    const users = readJson(USERS_KEY, []);
    if (users.some((u) => u.email === email)) {
      throw makeError('An account with this email already exists in browser demo storage.', 409);
    }

    const passwordHash = await hashPassword(password);
    const user = {
      id: Date.now(),
      name,
      email,
      role,
      passwordHash,
      isVerified: false,
      ...(role === 'ambulance'
        ? {
            licenseNo: body.licenseNo,
            vehicleNo: body.vehicleNo,
            vehicleType: body.vehicleType,
            baseLocation: body.baseLocation
          }
        : {}),
      ...(role === 'hospital'
        ? {
            hospitalName: body.hospitalName,
            registrationNo: body.registrationNo,
            address: body.address,
            contactNo: body.contactNo,
            bedCapacity: body.bedCapacity,
            availableBeds: body.availableBeds
          }
        : {})
    };

    users.push(user);
    writeJson(USERS_KEY, users);

    const otp = generateOtp();
    const otps = readJson(OTPS_KEY, {});
    otps[`${email}:email_verification`] = otp;
    writeJson(OTPS_KEY, otps);

    return {
      success: true,
      otpPreview: otp,
      message: '[Demo Mode — saved in this browser] Use the OTP shown below to verify your account.'
    };
  }

  if (endpoint === '/auth/verify-otp' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const otp = String(body.otp || '').trim();
    const purpose = body.purpose || 'email_verification';
    const otps = readJson(OTPS_KEY, {});
    const expected = otps[`${email}:${purpose}`];

    if (!expected || expected !== otp) {
      throw makeError('Invalid verification OTP.');
    }

    delete otps[`${email}:${purpose}`];
    writeJson(OTPS_KEY, otps);

    if (purpose === 'email_verification') {
      const users = readJson(USERS_KEY, []);
      const idx = users.findIndex((u) => u.email === email);
      if (idx !== -1) {
        users[idx].isVerified = true;
        writeJson(USERS_KEY, users);
      }
    }

    return { success: true, message: 'OTP verified (browser demo mode).' };
  }

  if (endpoint === '/auth/send-otp' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const purpose = body.purpose || 'login';
    if (!email) throw makeError('Please enter your email address first.');

    const otp = generateOtp();
    const otps = readJson(OTPS_KEY, {});
    otps[`${email}:${purpose}`] = otp;
    writeJson(OTPS_KEY, otps);

    return {
      success: true,
      otpPreview: otp,
      message: '[Demo Mode] OTP generated locally for testing.'
    };
  }

  if (endpoint === '/auth/login' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const role = body.role || 'user';
    const users = readJson(USERS_KEY, []);
    const user = users.find((u) => u.email === email);

    if (!user) {
      throw makeError('Account not found in this browser. Create an account or use Instant Demo Access.', 401);
    }

    const passwordHash = await hashPassword(password);
    if (user.passwordHash !== passwordHash) {
      throw makeError('Incorrect password.', 401);
    }

    if (user.role !== role) {
      throw makeError(`This account is registered under the "${user.role}" role.`, 403);
    }

    if (body.otp) {
      const otps = readJson(OTPS_KEY, {});
      const expected = otps[`${email}:login`];
      if (!expected || expected !== String(body.otp).trim()) {
        throw makeError('Invalid login OTP.', 401);
      }
      delete otps[`${email}:login`];
      writeJson(OTPS_KEY, otps);
    }

    const { passwordHash: _omit, ...safeUser } = user;
    return {
      success: true,
      user: safeUser,
      tokens: { accessToken: `demo_token_${safeUser.role}` }
    };
  }

  if (endpoint === '/auth/forgot-password' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const users = readJson(USERS_KEY, []);
    if (!users.some((u) => u.email === email)) {
      throw makeError('No account found with this email in browser demo storage.', 404);
    }

    const otp = generateOtp();
    const otps = readJson(OTPS_KEY, {});
    otps[`${email}:password_reset`] = otp;
    writeJson(OTPS_KEY, otps);

    return { success: true, otpPreview: otp };
  }

  if (endpoint === '/auth/reset-password' && method === 'POST') {
    const email = String(body.email || '').trim().toLowerCase();
    const otp = String(body.otp || '').trim();
    const otps = readJson(OTPS_KEY, {});
    if (!otps[`${email}:password_reset`] || otps[`${email}:password_reset`] !== otp) {
      throw makeError('Invalid password reset OTP.');
    }

    const users = readJson(USERS_KEY, []);
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) throw makeError('Account not found.', 404);

    users[idx].passwordHash = await hashPassword(body.newPassword || '');
    writeJson(USERS_KEY, users);
    delete otps[`${email}:password_reset`];
    writeJson(OTPS_KEY, otps);

    return { success: true, message: 'Password updated in browser demo storage! Redirecting...' };
  }

  if (endpoint === '/user/profile' && method === 'GET') {
    const rawUser = sessionStorage.getItem('resqnow_user') || localStorage.getItem('resqnow_user');
    return { success: true, data: rawUser ? JSON.parse(rawUser) : null };
  }

  if (endpoint === '/user/contacts' && method === 'GET') {
    return { success: true, data: readJson(CONTACTS_KEY, []) };
  }

  if (endpoint === '/user/contacts' && method === 'POST') {
    const contacts = Array.isArray(body.contacts) ? body.contacts : [];
    writeJson(CONTACTS_KEY, contacts);
    return { success: true, data: contacts };
  }

  throw makeError('Live backend server is not connected on GitHub Pages.', 503);
};

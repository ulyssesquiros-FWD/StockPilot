const jwt = require('jsonwebtoken');
const env = require('../config/env');
const models = require('../models');
const authService = require('../services/authService');
const userManagementService = require('../services/userManagementService');
const { parseCookieHeader } = require('../middlewares/authenticate');

function extractMeta(req) {
  return {
    userAgent: req.headers['user-agent'],
    ip: req.ip
  };
}

function setAuthCookies(res, authData) {
  if (!authData?.token) return;
  const cookieOpts = {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.authCookieSameSite || 'lax'
  };

  res.cookie('sp_access_token', authData.token, {
    ...cookieOpts,
    path: '/api/v1',
    maxAge: 8 * 60 * 60 * 1000
  });

  if (authData.refreshToken) {
    res.cookie('sp_refresh_token', authData.refreshToken, {
      ...cookieOpts,
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000
    });
  }

  if (authData.csrfToken) {
    res.cookie('sp_csrf_token', authData.csrfToken, {
      httpOnly: false,
      secure: env.isProduction,
      sameSite: env.authCookieSameSite || 'lax',
      path: '/',
      maxAge: 8 * 60 * 60 * 1000
    });
  }
}

function clearAuthCookies(res) {
  const base = {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.authCookieSameSite || 'lax'
  };
  res.clearCookie('sp_access_token', { ...base, path: '/api/v1' });
  res.clearCookie('sp_refresh_token', { ...base, path: '/api/v1/auth' });
  res.clearCookie('sp_csrf_token', { httpOnly: false, secure: env.isProduction, sameSite: env.authCookieSameSite || 'lax', path: '/' });
}

async function register(req, res, next) {
  try {
    const result = await authService.registerCompany(req.body, extractMeta(req));
    setAuthCookies(res, result);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body, extractMeta(req));
    setAuthCookies(res, result);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const cookies = parseCookieHeader(req.headers.cookie || '');
    const refreshToken = req.body?.refreshToken || cookies.sp_refresh_token;
    const result = await authService.refreshUserSession(refreshToken, extractMeta(req));
    setAuthCookies(res, result);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const result = await authService.logoutUser(req.user);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const profile = await authService.getCurrentProfile(req.user);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
}

async function updateProfile(req, res, next) {
  try {
    const profile = await authService.updateCurrentProfile(req.user, req.body);
    res.status(200).json({ success: true, data: profile });
  } catch (err) {
    next(err);
  }
}

async function changePassword(req, res, next) {
  try {
    const result = await authService.changePassword(req.user, req.body);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestPasswordReset(req.body.email);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function validateResetToken(req, res, next) {
  try {
    const result = await authService.validatePasswordResetToken(req.query.token);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const result = await authService.resetPassword(req.body);
    clearAuthCookies(res);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function switchBusiness(req, res, next) {
  try {
    const result = await authService.switchBusiness(req.user, req.body.businessId, extractMeta(req));
    setAuthCookies(res, result);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function sessions(req, res, next) {
  try {
    const list = await authService.listActiveSessions(req.user);
    res.status(200).json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
}

async function revokeSession(req, res, next) {
  try {
    const result = await authService.revokeSessionById(req.user, req.params.id);
    if (result.revokedCurrent) {
      clearAuthCookies(res);
    }
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function revokeAllSessions(req, res, next) {
  try {
    const includeCurrent = Boolean(req.body?.includeCurrent);
    const result = await authService.revokeAllSessions(req.user, { includeCurrent });
    if (includeCurrent) {
      clearAuthCookies(res);
    }
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function validateInvitation(req, res, next) {
  try {
    const result = await userManagementService.validateInvitationToken(req.query.token);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function acceptInvitation(req, res, next) {
  try {
    let authenticatedUser = req.user || null;
    if (!authenticatedUser) {
      const authHeader = req.headers.authorization || '';
      const cookies = parseCookieHeader(req.headers.cookie || '');
      const rawTok = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : cookies.sp_access_token;
      if (rawTok) {
        try {
          const decoded = jwt.verify(rawTok, env.jwt.secret, {
            algorithms: ['HS256'],
            issuer: env.jwt.issuer,
            audience: env.jwt.audience
          });
          const u = await models.User.findByPk(decoded.sub, { attributes: ['id', 'email', 'status'] });
          if (u && u.status === 'active') {
            authenticatedUser = { id: u.id, email: u.email };
          }
        } catch {
          // Fallback to password proof if token is invalid/expired
        }
      }
    }
    const result = await authService.acceptTenantInvitation(req.body, authenticatedUser, extractMeta(req));
    setAuthCookies(res, result);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
  updateProfile,
  changePassword,
  forgotPassword,
  validateResetToken,
  resetPassword,
  switchBusiness,
  sessions,
  revokeSession,
  revokeAllSessions,
  validateInvitation,
  acceptInvitation
};

const authService = require('../services/authService');

function extractMeta(req) {
  return {
    userAgent: req.headers['user-agent'],
    ip: req.ip
  };
}

async function register(req, res, next) {
  try {
    const result = await authService.registerCompany(req.body, extractMeta(req));
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.loginUser(req.body, extractMeta(req));
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const result = await authService.logoutUser(req.user);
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

async function resetPassword(req, res, next) {
  try {
    const result = await authService.resetPassword(req.body);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function switchBusiness(req, res, next) {
  try {
    const result = await authService.switchBusiness(req.user, req.body.businessId, extractMeta(req));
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

module.exports = {
  register,
  login,
  logout,
  me,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  switchBusiness,
  sessions
};

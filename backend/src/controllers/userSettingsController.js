const userManagementService = require('../services/userManagementService');

async function getUsers(req, res, next) {
  try {
    const users = await userManagementService.listBusinessUsers(req.tenantId);
    res.status(200).json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const created = await userManagementService.createOrInviteUser(req.tenantId, req.user, req.body);
    const statusCode = created?.invited ? 202 : 201;
    res.status(statusCode).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
}

async function getInvitations(req, res, next) {
  try {
    const items = await userManagementService.listInvitations(req.tenantId);
    res.status(200).json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
}

async function revokeInvitation(req, res, next) {
  try {
    const result = await userManagementService.revokeInvitation(req.tenantId, req.params.id, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const updated = await userManagementService.updateBusinessUser(
      req.tenantId,
      req.params.id,
      req.user,
      req.body
    );
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

async function getRoles(req, res, next) {
  try {
    const roles = await userManagementService.listRolesWithPermissions();
    res.status(200).json({ success: true, data: roles });
  } catch (err) {
    next(err);
  }
}

async function getSettings(req, res, next) {
  try {
    const settings = await userManagementService.getBusinessSettings(req.tenantId);
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
}

async function updateSettings(req, res, next) {
  try {
    const updated = await userManagementService.updateBusinessSettings(req.tenantId, req.user, req.body);
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getUsers,
  createUser,
  getInvitations,
  revokeInvitation,
  updateUser,
  getRoles,
  getSettings,
  updateSettings
};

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
    res.status(201).json({ success: true, data: created });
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
  updateUser,
  getRoles,
  getSettings,
  updateSettings
};

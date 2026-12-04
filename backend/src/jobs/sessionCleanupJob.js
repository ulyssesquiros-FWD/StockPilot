const { Op } = require('sequelize');
const models = require('../models');

/**
 * Purges expired revoked sessions and consumed/expired password reset tokens older than retention window.
 */
async function cleanupExpiredSecurityArtifacts(retentionDays = 30) {
  const cutoff = new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000);

  const [sessionsDeleted, resetsDeleted, invitationsExpired] = await Promise.all([
    models.UserSession.destroy({
      where: {
        expires_at: { [Op.lt]: cutoff }
      }
    }),
    models.PasswordResetToken.destroy({
      where: {
        expires_at: { [Op.lt]: cutoff }
      }
    }),
    models.UserInvitation.update(
      { status: 'expired' },
      {
        where: {
          status: 'pending',
          expires_at: { [Op.lt]: new Date() }
        }
      }
    )
  ]);

  return {
    sessionsDeleted,
    resetsDeleted,
    invitationsExpired: Array.isArray(invitationsExpired) ? invitationsExpired[0] : 0
  };
}

module.exports = {
  cleanupExpiredSecurityArtifacts
};

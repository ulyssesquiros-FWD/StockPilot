const { EventEmitter } = require('events');
const logger = require('../utils/logger');

const securityBus = new EventEmitter();

securityBus.on('security.alert', (event) => {
  logger.warn(`Security event: ${event?.type || 'unknown'}`, {
    businessId: event?.businessId || null,
    userId: event?.userId || null,
    detail: event?.detail || ''
  });
});

function emitSecurityEvent(type, details = {}) {
  securityBus.emit('security.alert', {
    type,
    timestamp: new Date().toISOString(),
    ...details
  });
}

module.exports = {
  securityBus,
  emitSecurityEvent
};

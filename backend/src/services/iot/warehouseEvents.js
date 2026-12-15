const { EventEmitter } = require('events');

const emitter = new EventEmitter();
emitter.setMaxListeners(150);

function channelKey(businessId) {
  return `wh:${Number(businessId)}`;
}

function publishWarehouseEvent(businessId, type, payload = {}) {
  if (!businessId) return;
  emitter.emit(channelKey(businessId), {
    type,
    timestamp: new Date().toISOString(),
    ...payload
  });
}

function subscribeWarehouseEvents(businessId, listener) {
  const key = channelKey(businessId);
  emitter.on(key, listener);
  return () => emitter.off(key, listener);
}

module.exports = {
  publishWarehouseEvent,
  subscribeWarehouseEvents
};

const { sequelize, Sequelize } = require('../config/database');

const Business = require('./Business')(sequelize);
const User = require('./User')(sequelize);
const Role = require('./Role')(sequelize);
const Permission = require('./Permission')(sequelize);
const RolePermission = require('./RolePermission')(sequelize);
const BusinessUserRole = require('./BusinessUserRole')(sequelize);
const UserSession = require('./UserSession')(sequelize);
const PasswordResetToken = require('./PasswordResetToken')(sequelize);
const Category = require('./Category')(sequelize);
const Supplier = require('./Supplier')(sequelize);
const Location = require('./Location')(sequelize);
const Product = require('./Product')(sequelize);
const InventoryBalance = require('./InventoryBalance')(sequelize);
const InventoryMovement = require('./InventoryMovement')(sequelize);
const ReplenishmentOrder = require('./ReplenishmentOrder')(sequelize);
const ReplenishmentOrderItem = require('./ReplenishmentOrderItem')(sequelize);
const Alert = require('./Alert')(sequelize);
const IotDevice = require('./IotDevice')(sequelize);
const SensorCalibration = require('./SensorCalibration')(sequelize);
const DeviceEvent = require('./DeviceEvent')(sequelize);
const WarehouseMonitoringConfig = require('./WarehouseMonitoringConfig')(sequelize);
const WarehouseMonitoringSession = require('./WarehouseMonitoringSession')(sequelize);
const WarehouseSensorReading = require('./WarehouseSensorReading')(sequelize);
const WarehouseSimulatedBalance = require('./WarehouseSimulatedBalance')(sequelize);
const WarehouseSimulatedMovement = require('./WarehouseSimulatedMovement')(sequelize);
const WarehouseAgentInspection = require('./WarehouseAgentInspection')(sequelize);
const WarehouseNotificationBatch = require('./WarehouseNotificationBatch')(sequelize);
const AiAgentRun = require('./AiAgentRun')(sequelize);
const AiConversation = require('./AiConversation')(sequelize);
const AiMessage = require('./AiMessage')(sequelize);
const AiGeneratedReport = require('./AiGeneratedReport')(sequelize);
const AiWelcomeBriefing = require('./AiWelcomeBriefing')(sequelize);
const AiModelPricing = require('./AiModelPricing')(sequelize);
const AiUsageLog = require('./AiUsageLog')(sequelize);
const AiUsageBudget = require('./AiUsageBudget')(sequelize);
const AiUsageReservation = require('./AiUsageReservation')(sequelize);
const AiUsageAlert = require('./AiUsageAlert')(sequelize);
const AiBudgetChangeLog = require('./AiBudgetChangeLog')(sequelize);
const AiBudgetRequest = require('./AiBudgetRequest')(sequelize);
const ExternalApiLog = require('./ExternalApiLog')(sequelize);
const ExchangeRate = require('./ExchangeRate')(sequelize);
const AuditLog = require('./AuditLog')(sequelize);
const LegalDocumentVersion = require('./LegalDocumentVersion')(sequelize);
const ConsentRecord = require('./ConsentRecord')(sequelize);
const AccountDeletionRequest = require('./AccountDeletionRequest')(sequelize);
const N8nWebhookEvent = require('./N8nWebhookEvent')(sequelize);
const UserInvitation = require('./UserInvitation')(sequelize);
const BusinessSequence = require('./BusinessSequence')(sequelize);
const InventoryTransfer = require('./InventoryTransfer')(sequelize);
const StockReservation = require('./StockReservation')(sequelize);
const KnowledgeDocument = require('./KnowledgeDocument')(sequelize);
const KnowledgeChunk = require('./KnowledgeChunk')(sequelize);

// Auth, Roles & Multi-tenant associations
Business.hasMany(BusinessUserRole, { foreignKey: 'business_id', as: 'memberships' });
BusinessUserRole.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

User.hasMany(BusinessUserRole, { foreignKey: 'user_id', as: 'memberships' });
BusinessUserRole.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Role.hasMany(BusinessUserRole, { foreignKey: 'role_id', as: 'memberships' });
BusinessUserRole.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });

Role.belongsToMany(Permission, { through: RolePermission, foreignKey: 'role_id', otherKey: 'permission_id', as: 'permissions' });
Permission.belongsToMany(Role, { through: RolePermission, foreignKey: 'permission_id', otherKey: 'role_id', as: 'roles' });

User.hasMany(UserSession, { foreignKey: 'user_id', as: 'sessions' });
UserSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Business.hasMany(UserSession, { foreignKey: 'business_id', as: 'sessions' });
UserSession.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

User.hasMany(PasswordResetToken, { foreignKey: 'user_id', as: 'resetTokens' });
PasswordResetToken.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Catalog & Inventory
Business.hasMany(Category, { foreignKey: 'business_id', as: 'categories' });
Category.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Category.hasMany(Category, { foreignKey: 'parent_id', as: 'children' });
Category.belongsTo(Category, { foreignKey: 'parent_id', as: 'parent' });

Business.hasMany(Supplier, { foreignKey: 'business_id', as: 'suppliers' });
Supplier.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(Location, { foreignKey: 'business_id', as: 'locations' });
Location.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Location.hasMany(Location, { foreignKey: 'parent_id', as: 'children' });
Location.belongsTo(Location, { foreignKey: 'parent_id', as: 'parent' });

Business.hasMany(Product, { foreignKey: 'business_id', as: 'products' });
Product.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Category.hasMany(Product, { foreignKey: 'category_id', as: 'products' });
Product.belongsTo(Category, { foreignKey: 'category_id', as: 'category' });
Supplier.hasMany(Product, { foreignKey: 'supplier_id', as: 'products' });
Product.belongsTo(Supplier, { foreignKey: 'supplier_id', as: 'supplier' });

Business.hasMany(InventoryBalance, { foreignKey: 'business_id', as: 'balances' });
InventoryBalance.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Product.hasMany(InventoryBalance, { foreignKey: 'product_id', as: 'balances' });
InventoryBalance.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
Location.hasMany(InventoryBalance, { foreignKey: 'location_id', as: 'balances' });
InventoryBalance.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });

Business.hasMany(InventoryMovement, { foreignKey: 'business_id', as: 'movements' });
InventoryMovement.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Product.hasMany(InventoryMovement, { foreignKey: 'product_id', as: 'movements' });
InventoryMovement.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
Location.hasMany(InventoryMovement, { foreignKey: 'location_id', as: 'movements' });
InventoryMovement.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });
User.hasMany(InventoryMovement, { foreignKey: 'user_id', as: 'movements' });
InventoryMovement.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Replenishment & Alerts
Business.hasMany(ReplenishmentOrder, { foreignKey: 'business_id', as: 'replenishmentOrders' });
ReplenishmentOrder.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Supplier.hasMany(ReplenishmentOrder, { foreignKey: 'supplier_id', as: 'replenishmentOrders' });
ReplenishmentOrder.belongsTo(Supplier, { foreignKey: 'supplier_id', as: 'supplier' });
User.hasMany(ReplenishmentOrder, { foreignKey: 'requested_by', as: 'requestedOrders' });
ReplenishmentOrder.belongsTo(User, { foreignKey: 'requested_by', as: 'requester' });
ReplenishmentOrder.belongsTo(User, { foreignKey: 'approved_by', as: 'approver' });
ReplenishmentOrder.hasMany(ReplenishmentOrderItem, { foreignKey: 'order_id', as: 'items' });
ReplenishmentOrderItem.belongsTo(ReplenishmentOrder, { foreignKey: 'order_id', as: 'order' });
Product.hasMany(ReplenishmentOrderItem, { foreignKey: 'product_id', as: 'replenishmentItems' });
ReplenishmentOrderItem.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

Business.hasMany(Alert, { foreignKey: 'business_id', as: 'alerts' });
Alert.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Product.hasMany(Alert, { foreignKey: 'product_id', as: 'alerts' });
Alert.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
Alert.belongsTo(User, { foreignKey: 'resolved_by', as: 'resolver' });

// IoT Smart Warehouse
Business.hasMany(IotDevice, { foreignKey: 'business_id', as: 'iotDevices' });
IotDevice.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Location.hasMany(IotDevice, { foreignKey: 'location_id', as: 'iotDevices' });
IotDevice.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });
Product.hasMany(IotDevice, { foreignKey: 'product_id', as: 'iotDevices' });
IotDevice.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

Business.hasMany(SensorCalibration, { foreignKey: 'business_id', as: 'sensorCalibrations' });
SensorCalibration.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
IotDevice.hasMany(SensorCalibration, { foreignKey: 'device_id', as: 'calibrations' });
SensorCalibration.belongsTo(IotDevice, { foreignKey: 'device_id', as: 'device' });
SensorCalibration.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
SensorCalibration.belongsTo(User, { foreignKey: 'calibrated_by', as: 'calibrator' });

Business.hasMany(DeviceEvent, { foreignKey: 'business_id', as: 'deviceEvents' });
DeviceEvent.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
IotDevice.hasMany(DeviceEvent, { foreignKey: 'device_id', as: 'events' });
DeviceEvent.belongsTo(IotDevice, { foreignKey: 'device_id', as: 'device' });
DeviceEvent.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
DeviceEvent.belongsTo(User, { foreignKey: 'reviewed_by', as: 'reviewer' });
DeviceEvent.belongsTo(InventoryMovement, { foreignKey: 'movement_id', as: 'movement' });

// AI, External APIs & Governance
Business.hasMany(AiAgentRun, { foreignKey: 'business_id', as: 'aiRuns' });
AiAgentRun.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiAgentRun, { foreignKey: 'user_id', as: 'aiRuns' });
AiAgentRun.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Business.hasMany(AiConversation, { foreignKey: 'business_id', as: 'aiConversations' });
AiConversation.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiConversation, { foreignKey: 'user_id', as: 'aiConversations' });
AiConversation.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
AiConversation.hasMany(AiMessage, { foreignKey: 'conversation_id', as: 'messages' });
AiMessage.belongsTo(AiConversation, { foreignKey: 'conversation_id', as: 'conversation' });

Business.hasMany(AiGeneratedReport, { foreignKey: 'business_id', as: 'aiGeneratedReports' });
AiGeneratedReport.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiGeneratedReport, { foreignKey: 'user_id', as: 'aiGeneratedReports' });
AiGeneratedReport.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
AiConversation.hasMany(AiGeneratedReport, { foreignKey: 'conversation_id', as: 'reports' });
AiGeneratedReport.belongsTo(AiConversation, { foreignKey: 'conversation_id', as: 'conversation' });

Business.hasMany(AiWelcomeBriefing, { foreignKey: 'business_id', as: 'aiWelcomeBriefings' });
AiWelcomeBriefing.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiWelcomeBriefing, { foreignKey: 'user_id', as: 'aiWelcomeBriefings' });
AiWelcomeBriefing.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Business.hasMany(AiModelPricing, { foreignKey: 'business_id', as: 'aiModelPricings' });
AiModelPricing.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(AiUsageLog, { foreignKey: 'business_id', as: 'aiUsageLogs' });
AiUsageLog.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiUsageLog, { foreignKey: 'user_id', as: 'aiUsageLogs' });
AiUsageLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
AiConversation.hasMany(AiUsageLog, { foreignKey: 'conversation_id', as: 'usageLogs' });
AiUsageLog.belongsTo(AiConversation, { foreignKey: 'conversation_id', as: 'conversation' });
AiModelPricing.hasMany(AiUsageLog, { foreignKey: 'pricing_id', as: 'usageLogs' });
AiUsageLog.belongsTo(AiModelPricing, { foreignKey: 'pricing_id', as: 'pricing' });

Business.hasMany(AiUsageBudget, { foreignKey: 'business_id', as: 'aiUsageBudgets' });
AiUsageBudget.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(AiUsageReservation, { foreignKey: 'business_id', as: 'aiUsageReservations' });
AiUsageReservation.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiUsageReservation, { foreignKey: 'user_id', as: 'aiUsageReservations' });
AiUsageReservation.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Business.hasMany(AiUsageAlert, { foreignKey: 'business_id', as: 'aiUsageAlerts' });
AiUsageAlert.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AiUsageAlert, { foreignKey: 'user_id', as: 'aiUsageAlerts' });
AiUsageAlert.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
AiUsageBudget.hasMany(AiUsageAlert, { foreignKey: 'budget_id', as: 'alerts' });
AiUsageAlert.belongsTo(AiUsageBudget, { foreignKey: 'budget_id', as: 'budget' });

Business.hasMany(AiBudgetChangeLog, { foreignKey: 'business_id', as: 'aiBudgetChangeLogs' });
AiBudgetChangeLog.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
AiUsageBudget.hasMany(AiBudgetChangeLog, { foreignKey: 'budget_id', as: 'changeLogs' });
AiBudgetChangeLog.belongsTo(AiUsageBudget, { foreignKey: 'budget_id', as: 'budget' });
AiBudgetChangeLog.belongsTo(User, { foreignKey: 'changed_by', as: 'actor' });
AiBudgetChangeLog.belongsTo(User, { foreignKey: 'target_user_id', as: 'targetUser' });

Business.hasMany(AiBudgetRequest, { foreignKey: 'business_id', as: 'aiBudgetRequests' });
AiBudgetRequest.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
AiBudgetRequest.belongsTo(User, { foreignKey: 'user_id', as: 'requester' });
AiBudgetRequest.belongsTo(User, { foreignKey: 'reviewed_by', as: 'reviewer' });
AiBudgetRequest.belongsTo(AiUsageBudget, { foreignKey: 'budget_id', as: 'budget' });

Business.hasMany(ExternalApiLog, { foreignKey: 'business_id', as: 'externalApiLogs' });
ExternalApiLog.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(ExchangeRate, { foreignKey: 'business_id', as: 'exchangeRates' });
ExchangeRate.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(AuditLog, { foreignKey: 'business_id', as: 'auditLogs' });
AuditLog.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
User.hasMany(AuditLog, { foreignKey: 'user_id', as: 'auditLogs' });
AuditLog.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

LegalDocumentVersion.hasMany(ConsentRecord, { foreignKey: 'document_version_id', as: 'consents' });
ConsentRecord.belongsTo(LegalDocumentVersion, { foreignKey: 'document_version_id', as: 'documentVersion' });
User.hasMany(ConsentRecord, { foreignKey: 'user_id', as: 'consents' });
ConsentRecord.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Business.hasMany(ConsentRecord, { foreignKey: 'business_id', as: 'consents' });
ConsentRecord.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

User.hasMany(AccountDeletionRequest, { foreignKey: 'user_id', as: 'deletionRequests' });
AccountDeletionRequest.belongsTo(User, { foreignKey: 'user_id', as: 'user' });
Business.hasMany(AccountDeletionRequest, { foreignKey: 'business_id', as: 'deletionRequests' });
AccountDeletionRequest.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(UserInvitation, { foreignKey: 'business_id', as: 'invitations' });
UserInvitation.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Role.hasMany(UserInvitation, { foreignKey: 'role_id', as: 'invitations' });
UserInvitation.belongsTo(Role, { foreignKey: 'role_id', as: 'role' });
User.hasMany(UserInvitation, { foreignKey: 'invited_by', as: 'sentInvitations' });
UserInvitation.belongsTo(User, { foreignKey: 'invited_by', as: 'inviter' });

// Inventory sequences, transfers & reservations
Business.hasMany(BusinessSequence, { foreignKey: 'business_id', as: 'sequences' });
BusinessSequence.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });

Business.hasMany(InventoryTransfer, { foreignKey: 'business_id', as: 'transfers' });
InventoryTransfer.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
InventoryTransfer.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
InventoryTransfer.belongsTo(Location, { foreignKey: 'origin_location_id', as: 'originLocation' });
InventoryTransfer.belongsTo(Location, { foreignKey: 'destination_location_id', as: 'destinationLocation' });
InventoryTransfer.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });
InventoryTransfer.hasMany(InventoryMovement, { foreignKey: 'transfer_id', as: 'movements' });
InventoryMovement.belongsTo(InventoryTransfer, { foreignKey: 'transfer_id', as: 'transfer' });

Business.hasMany(StockReservation, { foreignKey: 'business_id', as: 'reservations' });
StockReservation.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
StockReservation.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
StockReservation.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });
StockReservation.belongsTo(User, { foreignKey: 'created_by', as: 'creator' });

DeviceEvent.hasMany(Alert, { foreignKey: 'device_event_id', as: 'alerts' });
Alert.belongsTo(DeviceEvent, { foreignKey: 'device_event_id', as: 'deviceEvent' });

// Smart Warehouse Simulation & Monitoring
Business.hasMany(WarehouseMonitoringConfig, { foreignKey: 'business_id', as: 'warehouseMonitoringConfigs' });
WarehouseMonitoringConfig.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Location.hasOne(WarehouseMonitoringConfig, { foreignKey: 'warehouse_id', as: 'monitoringConfig' });
WarehouseMonitoringConfig.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseMonitoringConfig.belongsTo(User, { foreignKey: 'activated_by', as: 'activator' });

Business.hasMany(WarehouseMonitoringSession, { foreignKey: 'business_id', as: 'warehouseMonitoringSessions' });
WarehouseMonitoringSession.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
Location.hasMany(WarehouseMonitoringSession, { foreignKey: 'warehouse_id', as: 'monitoringSessions' });
WarehouseMonitoringSession.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseMonitoringSession.belongsTo(User, { foreignKey: 'started_by', as: 'starter' });
WarehouseMonitoringSession.belongsTo(User, { foreignKey: 'stopped_by', as: 'stopper' });

Business.hasMany(WarehouseSensorReading, { foreignKey: 'business_id', as: 'warehouseSensorReadings' });
WarehouseSensorReading.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
WarehouseSensorReading.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseSensorReading.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });
WarehouseSensorReading.belongsTo(IotDevice, { foreignKey: 'device_id', as: 'device' });
WarehouseSensorReading.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
WarehouseSensorReading.belongsTo(WarehouseMonitoringSession, { foreignKey: 'session_id', as: 'session' });

Business.hasMany(WarehouseSimulatedBalance, { foreignKey: 'business_id', as: 'warehouseSimulatedBalances' });
WarehouseSimulatedBalance.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
WarehouseSimulatedBalance.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseSimulatedBalance.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });
WarehouseSimulatedBalance.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });

Business.hasMany(WarehouseSimulatedMovement, { foreignKey: 'business_id', as: 'warehouseSimulatedMovements' });
WarehouseSimulatedMovement.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
WarehouseSimulatedMovement.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseSimulatedMovement.belongsTo(Location, { foreignKey: 'location_id', as: 'location' });
WarehouseSimulatedMovement.belongsTo(Product, { foreignKey: 'product_id', as: 'product' });
WarehouseSimulatedMovement.belongsTo(WarehouseMonitoringSession, { foreignKey: 'session_id', as: 'session' });
WarehouseSimulatedMovement.belongsTo(WarehouseSensorReading, { foreignKey: 'weight_reading_id', as: 'weightReading' });
WarehouseSimulatedMovement.belongsTo(WarehouseSensorReading, { foreignKey: 'camera_reading_id', as: 'cameraReading' });

Business.hasMany(WarehouseAgentInspection, { foreignKey: 'business_id', as: 'warehouseAgentInspections' });
WarehouseAgentInspection.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
WarehouseAgentInspection.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseAgentInspection.belongsTo(WarehouseMonitoringSession, { foreignKey: 'session_id', as: 'session' });
WarehouseAgentInspection.belongsTo(WarehouseSimulatedMovement, { foreignKey: 'movement_id', as: 'movement' });

Business.hasMany(WarehouseNotificationBatch, { foreignKey: 'business_id', as: 'warehouseNotificationBatches' });
WarehouseNotificationBatch.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
WarehouseNotificationBatch.belongsTo(Location, { foreignKey: 'warehouse_id', as: 'warehouse' });
WarehouseNotificationBatch.belongsTo(WarehouseMonitoringSession, { foreignKey: 'session_id', as: 'session' });

// RAG Knowledge Base (multi-tenant MySQL persistence)
Business.hasMany(KnowledgeDocument, { foreignKey: 'business_id', as: 'knowledgeDocuments' });
KnowledgeDocument.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
KnowledgeDocument.belongsTo(User, { foreignKey: 'ingested_by', as: 'ingestor' });
KnowledgeDocument.hasMany(KnowledgeChunk, { foreignKey: 'document_id', as: 'chunks' });
KnowledgeChunk.belongsTo(Business, { foreignKey: 'business_id', as: 'business' });
KnowledgeChunk.belongsTo(KnowledgeDocument, { foreignKey: 'document_id', as: 'document' });

module.exports = {
  sequelize,
  Sequelize,
  Business,
  User,
  Role,
  Permission,
  RolePermission,
  BusinessUserRole,
  UserSession,
  PasswordResetToken,
  Category,
  Supplier,
  Location,
  Product,
  InventoryBalance,
  InventoryMovement,
  ReplenishmentOrder,
  ReplenishmentOrderItem,
  Alert,
  IotDevice,
  SensorCalibration,
  DeviceEvent,
  WarehouseMonitoringConfig,
  WarehouseMonitoringSession,
  WarehouseSensorReading,
  WarehouseSimulatedBalance,
  WarehouseSimulatedMovement,
  WarehouseAgentInspection,
  WarehouseNotificationBatch,
  AiAgentRun,
  AiConversation,
  AiMessage,
  AiGeneratedReport,
  AiWelcomeBriefing,
  AiModelPricing,
  AiUsageLog,
  AiUsageBudget,
  AiUsageReservation,
  AiUsageAlert,
  AiBudgetChangeLog,
  AiBudgetRequest,
  ExternalApiLog,
  ExchangeRate,
  AuditLog,
  LegalDocumentVersion,
  ConsentRecord,
  AccountDeletionRequest,
  N8nWebhookEvent,
  UserInvitation,
  BusinessSequence,
  InventoryTransfer,
  StockReservation,
  KnowledgeDocument,
  KnowledgeChunk
};

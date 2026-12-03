const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const env = require('../config/env');
const models = require('../models');

const ROLES_CATALOG = [
  { code: 'admin', name: 'Administrador', description: 'Acceso total a empresa, usuarios, políticas, agentes y configuración.' },
  { code: 'manager', name: 'Encargado de inventario', description: 'Gestión operativa de catálogo, ubicaciones, movimientos, conteos, alertas e IoT.' },
  { code: 'operator', name: 'Operador de almacén', description: 'Escaneo QR/barras, consulta de catálogo y movimientos operativos autorizados.' },
  { code: 'purchasing', name: 'Responsable de compras', description: 'Directorio de proveedores, sugerencias de reposición y aprobación de órdenes.' },
  { code: 'auditor', name: 'Auditor', description: 'Consulta de solo lectura a bitácoras, trazabilidad IA, integraciones y gobernanza.' }
];

const PERMISSIONS_CATALOG = [
  { code: 'dashboard:read', module: 'dashboard', action: 'read' },
  { code: 'products:read', module: 'products', action: 'read' },
  { code: 'products:write', module: 'products', action: 'write' },
  { code: 'products:delete', module: 'products', action: 'delete' },
  { code: 'categories:read', module: 'categories', action: 'read' },
  { code: 'categories:write', module: 'categories', action: 'write' },
  { code: 'locations:read', module: 'locations', action: 'read' },
  { code: 'locations:write', module: 'locations', action: 'write' },
  { code: 'movements:read', module: 'movements', action: 'read' },
  { code: 'movements:create', module: 'movements', action: 'create' },
  { code: 'movements:adjust', module: 'movements', action: 'adjust' },
  { code: 'suppliers:read', module: 'suppliers', action: 'read' },
  { code: 'suppliers:write', module: 'suppliers', action: 'write' },
  { code: 'replenishment:read', module: 'replenishment', action: 'read' },
  { code: 'replenishment:create', module: 'replenishment', action: 'create' },
  { code: 'replenishment:approve', module: 'replenishment', action: 'approve' },
  { code: 'alerts:read', module: 'alerts', action: 'read' },
  { code: 'alerts:resolve', module: 'alerts', action: 'resolve' },
  { code: 'reports:read', module: 'reports', action: 'read' },
  { code: 'reports:export', module: 'reports', action: 'export' },
  { code: 'users:read', module: 'users', action: 'read' },
  { code: 'users:manage', module: 'users', action: 'manage' },
  { code: 'settings:read', module: 'settings', action: 'read' },
  { code: 'settings:write', module: 'settings', action: 'write' },
  { code: 'integrations:read', module: 'integrations', action: 'read' },
  { code: 'integrations:execute', module: 'integrations', action: 'execute' },
  { code: 'agents:read', module: 'agents', action: 'read' },
  { code: 'agents:run', module: 'agents', action: 'run' },
  { code: 'iot:read', module: 'iot', action: 'read' },
  { code: 'iot:manage', module: 'iot', action: 'manage' },
  { code: 'iot:review', module: 'iot', action: 'review' },
  { code: 'audit:read', module: 'audit', action: 'read' },
  { code: 'governance:read', module: 'governance', action: 'read' },
  { code: 'governance:manage', module: 'governance', action: 'manage' }
];

const ROLE_PERMISSION_MAP = {
  admin: PERMISSIONS_CATALOG.map(p => p.code),
  manager: [
    'dashboard:read', 'products:read', 'products:write', 'products:delete',
    'categories:read', 'categories:write', 'locations:read', 'locations:write',
    'movements:read', 'movements:create', 'movements:adjust',
    'suppliers:read', 'suppliers:write', 'replenishment:read', 'replenishment:create',
    'alerts:read', 'alerts:resolve', 'reports:read', 'reports:export',
    'settings:read', 'integrations:read', 'integrations:execute',
    'agents:read', 'agents:run', 'iot:read', 'iot:manage', 'iot:review',
    'governance:read'
  ],
  operator: [
    'dashboard:read', 'products:read', 'categories:read', 'locations:read',
    'movements:read', 'movements:create', 'alerts:read',
    'agents:read', 'agents:run', 'iot:read', 'governance:read'
  ],
  purchasing: [
    'dashboard:read', 'products:read', 'categories:read', 'locations:read',
    'movements:read', 'suppliers:read', 'suppliers:write',
    'replenishment:read', 'replenishment:create', 'replenishment:approve',
    'alerts:read', 'reports:read', 'integrations:read',
    'agents:read', 'agents:run', 'governance:read'
  ],
  auditor: [
    'dashboard:read', 'products:read', 'categories:read', 'locations:read',
    'movements:read', 'suppliers:read', 'replenishment:read', 'alerts:read',
    'reports:read', 'reports:export', 'users:read', 'settings:read',
    'integrations:read', 'agents:read', 'agents:run', 'iot:read',
    'audit:read', 'governance:read'
  ]
};

function hashDeviceKey(rawKey) {
  return crypto
    .createHmac('sha256', env.iotSharedPepper)
    .update(String(rawKey))
    .digest('hex');
}

async function seedRolesAndPermissions() {
  const roleMap = {};
  for (const r of ROLES_CATALOG) {
    const [role] = await models.Role.findOrCreate({ where: { code: r.code }, defaults: r });
    roleMap[r.code] = role;
  }

  const permMap = {};
  for (const p of PERMISSIONS_CATALOG) {
    const [perm] = await models.Permission.findOrCreate({ where: { code: p.code }, defaults: p });
    permMap[p.code] = perm;
  }

  for (const [roleCode, permCodes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const role = roleMap[roleCode];
    for (const pCode of permCodes) {
      await models.RolePermission.findOrCreate({
        where: { role_id: role.id, permission_id: permMap[pCode].id },
        defaults: { role_id: role.id, permission_id: permMap[pCode].id }
      });
    }
  }

  return { roleMap, permMap };
}

async function seedLegalDocuments() {
  const [privacy] = await models.LegalDocumentVersion.findOrCreate({
    where: { document_type: 'privacy_policy', version: '1.0' },
    defaults: {
      document_type: 'privacy_policy',
      version: '1.0',
      title: 'Política de Privacidad — StockPilot (Borrador informativo sujeto a revisión legal)',
      published_at: new Date('2026-11-24T00:00:00Z'),
      active: true,
      content_markdown: [
        '# Política de Privacidad — StockPilot (Versión 1.0 · Borrador)',
        '',
        '> **Aviso:** Texto propuesto para revisión legal antes de su uso como documento jurídico definitivo. Referencia: Ley N.° 8968 de Costa Rica.',
        '',
        '## 1. Datos tratados',
        'Datos de cuenta (nombre completo, correo electrónico, rol asignado), pertenencia a empresa, operaciones de inventario y registros técnicos indispensables para seguridad y auditoría.',
        '',
        '## 2. Finalidad',
        'Autenticación segura, control de inventario y trazabilidad multiempresa, generación de alertas, soporte técnico y cumplimiento de auditoría.',
        '',
        '## 3. Proveedores externos',
        'Banco Central de Costa Rica (BCCR) para tipo de cambio, Open Food Facts para metadatos de productos por código de barras y proveedor de IA configurado (DeepSeek) con minimización estricta de datos personales.',
        '',
        '## 4. Seguridad y conservación',
        'Acceso controlado por roles (RBAC), contraseñas cifradas con bcrypt, tokens JWT con expiración, bitácoras de auditoría y retención justificada para integridad contable/operativa.',
        '',
        '## 5. Derechos de la persona (ARCO / Ley N.° 8968)',
        'Acceso, rectificación y solicitud de supresión o anonimización verificada desde el perfil de usuario.'
      ].join('\n')
    }
  });

  const [terms] = await models.LegalDocumentVersion.findOrCreate({
    where: { document_type: 'terms_of_service', version: '1.0' },
    defaults: {
      document_type: 'terms_of_service',
      version: '1.0',
      title: 'Términos y Condiciones — StockPilot (Borrador informativo sujeto a revisión legal)',
      published_at: new Date('2026-11-24T00:00:00Z'),
      active: true,
      content_markdown: [
        '# Términos y Condiciones — StockPilot (Versión 1.0 · Borrador)',
        '',
        '> **Aviso:** Texto propuesto para revisión legal antes de su despliegue definitivo.',
        '',
        '## 1. Uso autorizado',
        'La cuenta debe utilizarse estrictamente conforme al rol asignado y las políticas internas de la empresa propietaria del espacio de trabajo.',
        '',
        '## 2. Responsabilidades operativas',
        'El usuario confirma cantidades, ubicaciones y movimientos antes de guardarlos. El sistema impide saldos negativos y registra trazabilidad completa.',
        '',
        '## 3. Agentes de IA y Bodega Inteligente',
        'Las respuestas de IA son asistivas y no sustituyen verificación ni aprobación humana. Los eventos IoT con incertidumbre requieren revisión humana.',
        '',
        '## 4. Disponibilidad',
        'Algunas funciones complementarias dependen de conectividad con proveedores externos (BCCR, Open Food Facts, proveedor IA).',
        '',
        '## 5. Propiedad y datos',
        'Cada empresa administra su información operativa con aislamiento lógico estricto por `business_id`.'
      ].join('\n')
    }
  });

  return { privacy, terms };
}

async function seedDemoData() {
  const { roleMap } = await seedRolesAndPermissions();
  const { privacy, terms } = await seedLegalDocuments();

  const existingAdmin = await models.User.findOne({ where: { email: 'admin@stockpilot.com' } });
  if (existingAdmin) {
    return { alreadySeeded: true };
  }

  // Businesses (2 tenants for strict isolation testing)
  const biz1 = await models.Business.create({
    name: 'StockPilot Demo S.A.',
    legal_name: 'StockPilot Soluciones PYME S.A.',
    industry: 'Multisector / Tecnología y Distribución',
    currency: 'CRC',
    timezone: 'America/Costa_Rica',
    plan: 'Profesional',
    status: 'active',
    settings_json: {
      notifications: { lowStockAlerts: true, emailNotifications: true },
      scanner: { cameraPreferred: true, manualFallback: true },
      iot: { minConfidenceAutoApprove: 0.98, requireHumanReviewOnLowConfidence: true }
    }
  });

  const biz2 = await models.Business.create({
    name: 'Ferretería El Roble S.A.',
    legal_name: 'Comercial El Roble de Alajuela S.A.',
    industry: 'Ferretería',
    currency: 'CRC',
    timezone: 'America/Costa_Rica',
    plan: 'Básico',
    status: 'active'
  });

  // Users with real bcrypt hashes
  const hash = (pw) => bcrypt.hashSync(pw, 10);

  const usersSpec = [
    { full_name: 'Ulysses Quirós', email: 'admin@stockpilot.com', pw: 'Admin123!', role: 'admin', biz: biz1, phone: '+506 8800-0001' },
    { full_name: 'María Rodríguez', email: 'manager@stockpilot.com', pw: 'Manager123!', role: 'manager', biz: biz1, phone: '+506 8800-0002' },
    { full_name: 'Carlos Vargas', email: 'operator@stockpilot.com', pw: 'Operator123!', role: 'operator', biz: biz1, phone: '+506 8800-0003' },
    { full_name: 'Alejandro Gómez', email: 'employee@stockpilot.com', pw: 'Employee123!', role: 'operator', biz: biz1, phone: '+506 8800-0004' },
    { full_name: 'Ana Solís', email: 'compras@stockpilot.com', pw: 'Compras123!', role: 'purchasing', biz: biz1, phone: '+506 8800-0005' },
    { full_name: 'Auditor Externo', email: 'auditor@stockpilot.com', pw: 'Auditor123!', role: 'auditor', biz: biz1, phone: '+506 8800-0006' },
    { full_name: 'Roberto Méndez', email: 'admin@elroble.cr', pw: 'Roble123!', role: 'admin', biz: biz2, phone: '+506 8800-0099' }
  ];

  const createdUsers = {};
  for (const u of usersSpec) {
    const user = await models.User.create({
      full_name: u.full_name,
      email: u.email,
      password_hash: hash(u.pw),
      phone: u.phone,
      language: 'es',
      status: 'active'
    });
    await models.BusinessUserRole.create({
      business_id: u.biz.id,
      user_id: user.id,
      role_id: roleMap[u.role].id,
      status: 'active',
      assigned_at: new Date()
    });
    await models.ConsentRecord.bulkCreate([
      {
        user_id: user.id,
        business_id: u.biz.id,
        document_version_id: privacy.id,
        consent_type: 'privacy_policy',
        accepted: true,
        accepted_at: new Date()
      },
      {
        user_id: user.id,
        business_id: u.biz.id,
        document_version_id: terms.id,
        consent_type: 'terms_of_service',
        accepted: true,
        accepted_at: new Date()
      }
    ]);
    createdUsers[u.email] = user;
  }

  const admin1 = createdUsers['admin@stockpilot.com'];
  const manager1 = createdUsers['manager@stockpilot.com'];
  const operator1 = createdUsers['operator@stockpilot.com'];
  const compras1 = createdUsers['compras@stockpilot.com'];

  // Categories for biz1
  const catAudio = await models.Category.create({ business_id: biz1.id, code: 'TEC', name: 'Tecnología y Electrónica', default_unit: 'Unidad', description: 'Audio, cómputo y periféricos.' });
  const catFer = await models.Category.create({ business_id: biz1.id, code: 'FER', name: 'Ferretería y Construcción', default_unit: 'Unidad', description: 'Herramientas y materiales.' });
  const catAli = await models.Category.create({ business_id: biz1.id, code: 'ALI', name: 'Alimentos y Bebidas', default_unit: 'Unidad', description: 'Insumos y abarrotes.' });
  const catOfi = await models.Category.create({ business_id: biz1.id, code: 'OFI', name: 'Oficina y Papelería', default_unit: 'Unidad', description: 'Consumibles de oficina.' });

  // Category for biz2 (tenant isolation)
  const catBiz2 = await models.Category.create({ business_id: biz2.id, code: 'FER', name: 'Herramientas Eléctricas', default_unit: 'Unidad', description: 'Catálogo exclusivo de Ferretería El Roble.' });

  // Suppliers for biz1
  const supTecno = await models.Supplier.create({
    business_id: biz1.id,
    name: 'TecnoDistribución CR',
    company: 'TecnoDistribución S.A.',
    email: 'compras@tecno.cr',
    phone: '+506 2200-1122',
    address: 'Parque Industrial Norte, San José',
    lead_time_days: 2,
    on_time_rate: 96.00
  });
  const supCentral = await models.Supplier.create({
    business_id: biz1.id,
    name: 'Importadora Central',
    company: 'Importadora Central S.A.',
    email: 'ventas@central.cr',
    phone: '+506 2440-8899',
    address: 'Av. Central 52, Alajuela',
    lead_time_days: 5,
    on_time_rate: 89.50
  });
  const supValle = await models.Supplier.create({
    business_id: biz1.id,
    name: 'Suministros del Valle',
    company: 'Agroindustrias del Valle S.R.L.',
    email: 'info@valle.cr',
    phone: '+506 2550-3344',
    address: 'Zona Franca Cartago',
    lead_time_days: 3,
    on_time_rate: 94.00
  });
  const supBiz2 = await models.Supplier.create({
    business_id: biz2.id,
    name: 'Proveedor Privado El Roble',
    company: 'Ferretería Mayorista S.A.',
    email: 'contacto@roblemayorista.cr',
    lead_time_days: 4
  });

  // Locations for biz1 (Warehouse -> Zones -> Shelves -> Compartments)
  const whMain = await models.Location.create({ business_id: biz1.id, code: 'BOD-A', name: 'Bodega A', location_type: 'warehouse', last_counted_at: new Date() });
  const zoneA = await models.Location.create({ business_id: biz1.id, parent_id: whMain.id, code: 'ZONA-A', name: 'Zona A · Estantería A', location_type: 'zone', last_counted_at: new Date() });
  const zoneB = await models.Location.create({ business_id: biz1.id, parent_id: whMain.id, code: 'ZONA-B', name: 'Zona B · Estantería B', location_type: 'zone', last_counted_at: new Date() });
  const locA101 = await models.Location.create({ business_id: biz1.id, parent_id: zoneA.id, code: 'A-101', name: 'Estantería A · Compartimento 01', location_type: 'compartment', last_counted_at: new Date() });
  const locA102 = await models.Location.create({ business_id: biz1.id, parent_id: zoneA.id, code: 'A-102', name: 'Estantería A · Compartimento 02', location_type: 'compartment', last_counted_at: new Date() });
  const locB201 = await models.Location.create({ business_id: biz1.id, parent_id: zoneB.id, code: 'B-201', name: 'Estantería B · Compartimento 01', location_type: 'compartment', last_counted_at: new Date() });
  const locC301 = await models.Location.create({ business_id: biz1.id, parent_id: whMain.id, code: 'C-301', name: 'Estantería C · Compartimento 01', location_type: 'compartment', last_counted_at: new Date() });

  const locBiz2 = await models.Location.create({ business_id: biz2.id, code: 'ROBLE-01', name: 'Bodega Principal El Roble', location_type: 'warehouse', last_counted_at: new Date() });

  // Products for biz1
  const p1 = await models.Product.create({
    business_id: biz1.id,
    category_id: catAudio.id,
    supplier_id: supTecno.id,
    sku: 'STK-00128',
    barcode: '7501234567890',
    qr_code: 'SP-PROD-00128',
    name: 'Audífonos Bluetooth',
    brand: 'AudioTech',
    description: 'Audífonos inalámbricos con cancelación de ruido para uso profesional.',
    unit: 'Unidad',
    cost: 18500,
    sale_price: 26500,
    unit_weight_kg: 0.15,
    minimum_stock: 10
  });
  const p2 = await models.Product.create({
    business_id: biz1.id,
    category_id: catAudio.id,
    supplier_id: supTecno.id,
    sku: 'STK-00126',
    barcode: '097855172345',
    qr_code: 'SP-PROD-00126',
    name: 'Mouse ergonómico',
    brand: 'Logitech',
    description: 'Mouse inalámbrico ergonómico 8000 DPI.',
    unit: 'Unidad',
    cost: 14000,
    sale_price: 21500,
    unit_weight_kg: 0.14,
    minimum_stock: 10
  });
  const p3 = await models.Product.create({
    business_id: biz1.id,
    category_id: catAudio.id,
    supplier_id: supCentral.id,
    sku: 'STK-00127',
    barcode: '884116345678',
    qr_code: 'SP-PROD-00127',
    name: 'Monitor 24 pulgadas',
    brand: 'Dell',
    description: 'Monitor IPS Full HD 24 pulgadas.',
    unit: 'Unidad',
    cost: 72000,
    sale_price: 105000,
    unit_weight_kg: 3.40,
    minimum_stock: 5
  });
  const p4 = await models.Product.create({
    business_id: biz1.id,
    category_id: catAudio.id,
    supplier_id: supTecno.id,
    sku: 'STK-00125',
    barcode: '764017239012',
    qr_code: 'SP-PROD-00125',
    name: 'Teclado inalámbrico',
    brand: 'Keychron',
    description: 'Teclado mecánico inalámbrico compacto.',
    unit: 'Unidad',
    cost: 28000,
    sale_price: 42000,
    unit_weight_kg: 0.65,
    minimum_stock: 8
  });
  const p5 = await models.Product.create({
    business_id: biz1.id,
    category_id: catAudio.id,
    supplier_id: supCentral.id,
    sku: 'STK-00129',
    barcode: '843556789012',
    qr_code: 'SP-PROD-00129',
    name: 'Memoria USB 32GB',
    brand: 'Kingston',
    description: 'Unidad flash USB 3.2 de 32GB.',
    unit: 'Unidad',
    cost: 3500,
    sale_price: 6200,
    unit_weight_kg: 0.02,
    minimum_stock: 8
  });
  const p6 = await models.Product.create({
    business_id: biz1.id,
    category_id: catOfi.id,
    supplier_id: supValle.id,
    sku: 'STK-00130',
    barcode: '7501055312345',
    qr_code: 'SP-PROD-00130',
    name: 'Cable HDMI 2m',
    brand: 'Ugreen',
    description: 'Cable HDMI 2.1 ultra alta velocidad 2 metros.',
    unit: 'Unidad',
    cost: 3200,
    sale_price: 5900,
    unit_weight_kg: 0.12,
    minimum_stock: 10
  });
  const p7 = await models.Product.create({
    business_id: biz1.id,
    category_id: catFer.id,
    supplier_id: supValle.id,
    sku: 'FER-TAL-200',
    barcode: '7501234990011',
    qr_code: 'SP-PROD-FER200',
    name: 'Taladro Percutor 20V',
    brand: 'DeWalt',
    description: 'Taladro inalámbrico industrial 20V con dos baterías.',
    unit: 'Unidad',
    cost: 68000,
    sale_price: 94000,
    unit_weight_kg: 1.85,
    minimum_stock: 4
  });
  const p8 = await models.Product.create({
    business_id: biz1.id,
    category_id: catAli.id,
    supplier_id: supValle.id,
    sku: 'ALI-CAF-500',
    barcode: '7622210449283',
    qr_code: 'SP-PROD-ALI500',
    name: 'Café Molido Tarrazú 500g',
    brand: 'Café Valle',
    description: 'Insumo de cafetería empresarial 100% arábica.',
    unit: 'Bolsa',
    cost: 3100,
    sale_price: 4900,
    unit_weight_kg: 0.50,
    minimum_stock: 10
  });

  // Product for biz2 (tenant isolation test target)
  const pBiz2 = await models.Product.create({
    business_id: biz2.id,
    category_id: catBiz2.id,
    supplier_id: supBiz2.id,
    sku: 'ROB-ESM-001',
    barcode: '7999990000011',
    qr_code: 'SP-PROD-ROB001',
    name: 'Esmeriladora Angular 4.5" El Roble',
    brand: 'Makita',
    unit: 'Unidad',
    cost: 42000,
    sale_price: 59000,
    minimum_stock: 3
  });

  // Inventory Balances
  await models.InventoryBalance.bulkCreate([
    { business_id: biz1.id, product_id: p1.id, location_id: locA101.id, quantity: 18, version: 1 },
    { business_id: biz1.id, product_id: p2.id, location_id: locA102.id, quantity: 8, version: 1 },
    { business_id: biz1.id, product_id: p3.id, location_id: locC301.id, quantity: 0, version: 1 },
    { business_id: biz1.id, product_id: p4.id, location_id: locA102.id, quantity: 24, version: 1 },
    { business_id: biz1.id, product_id: p5.id, location_id: locB201.id, quantity: 5, version: 1 },
    { business_id: biz1.id, product_id: p6.id, location_id: locB201.id, quantity: 42, version: 1 },
    { business_id: biz1.id, product_id: p7.id, location_id: locC301.id, quantity: 12, version: 1 },
    { business_id: biz1.id, product_id: p8.id, location_id: locB201.id, quantity: 16, version: 1 },
    { business_id: biz2.id, product_id: pBiz2.id, location_id: locBiz2.id, quantity: 9, version: 1 }
  ]);

  // Initial Movements (Kardex)
  await models.InventoryMovement.bulkCreate([
    {
      business_id: biz1.id,
      product_id: p1.id,
      location_id: locA101.id,
      user_id: admin1.id,
      movement_type: 'ENTRY',
      quantity: 20,
      stock_before: 0,
      stock_after: 20,
      source: 'purchase',
      reason: 'Entrada por compra inicial',
      idempotency_key: 'seed-mov-1'
    },
    {
      business_id: biz1.id,
      product_id: p1.id,
      location_id: locA101.id,
      user_id: operator1.id,
      movement_type: 'EXIT',
      quantity: 2,
      stock_before: 20,
      stock_after: 18,
      source: 'qr_scan',
      reason: 'Salida por despacho #101',
      idempotency_key: 'seed-mov-2'
    },
    {
      business_id: biz1.id,
      product_id: p2.id,
      location_id: locA102.id,
      user_id: manager1.id,
      movement_type: 'EXIT',
      quantity: 3,
      stock_before: 11,
      stock_after: 8,
      source: 'manual',
      reason: 'Salida operativa',
      idempotency_key: 'seed-mov-3'
    },
    {
      business_id: biz1.id,
      product_id: p4.id,
      location_id: locA102.id,
      user_id: admin1.id,
      movement_type: 'ENTRY',
      quantity: 24,
      stock_before: 0,
      stock_after: 24,
      source: 'purchase',
      reason: 'Ingreso de lote de teclados',
      idempotency_key: 'seed-mov-4'
    },
    {
      business_id: biz2.id,
      product_id: pBiz2.id,
      location_id: locBiz2.id,
      user_id: createdUsers['admin@elroble.cr'].id,
      movement_type: 'ENTRY',
      quantity: 9,
      stock_before: 0,
      stock_after: 9,
      source: 'manual',
      reason: 'Carga inicial El Roble',
      idempotency_key: 'seed-mov-biz2-1'
    }
  ]);

  // Alerts
  await models.Alert.bulkCreate([
    {
      business_id: biz1.id,
      product_id: p3.id,
      alert_type: 'out_of_stock',
      severity: 'critical',
      status: 'active',
      rule_description: 'Stock mínimo: 5',
      message: 'Monitor 24 pulgadas agotado (0 unidades).'
    },
    {
      business_id: biz1.id,
      product_id: p2.id,
      alert_type: 'low_stock',
      severity: 'warning',
      status: 'active',
      rule_description: 'Stock mínimo: 10',
      message: 'Mouse ergonómico en stock bajo (8 de 10 unidades).'
    },
    {
      business_id: biz1.id,
      product_id: p5.id,
      alert_type: 'low_stock',
      severity: 'warning',
      status: 'active',
      rule_description: 'Stock mínimo: 8',
      message: 'Memoria USB 32GB en stock bajo (5 de 8 unidades).'
    }
  ]);

  // Replenishment Orders (Mockup 25)
  const ord1 = await models.ReplenishmentOrder.create({
    business_id: biz1.id,
    supplier_id: supTecno.id,
    requested_by: compras1.id,
    order_code: 'OC-045',
    status: 'pending_approval',
    source: 'ai_suggestion',
    estimated_total: 248000,
    notes: 'Propuesta sugerida por AG-03 sujeta a aprobación humana.'
  });
  await models.ReplenishmentOrderItem.create({
    order_id: ord1.id,
    product_id: p2.id,
    quantity: 12,
    unit_cost: 14000,
    subtotal: 168000
  });
  await models.ReplenishmentOrderItem.create({
    order_id: ord1.id,
    product_id: p1.id,
    quantity: 4,
    unit_cost: 20000,
    subtotal: 80000
  });

  // IoT Devices, Calibration & Pending Event EVT-1042 (Mockups 09-12)
  const dev1 = await models.IotDevice.create({
    business_id: biz1.id,
    location_id: locA101.id,
    product_id: p1.id,
    device_code: 'ESP32-BODEGA-01',
    device_type: 'esp32_hx711',
    camera_code: 'CAM-01',
    sensor_capacity_kg: 5.0,
    api_key_hash: hashDeviceKey('dev-key-esp32-01'),
    status: 'online',
    last_seen_at: new Date()
  });
  await models.IotDevice.create({
    business_id: biz1.id,
    location_id: locB201.id,
    product_id: p6.id,
    device_code: 'ESP32-BODEGA-02',
    device_type: 'esp32_hx711',
    camera_code: 'CAM-02',
    sensor_capacity_kg: 5.0,
    api_key_hash: hashDeviceKey('dev-key-esp32-02'),
    status: 'online',
    last_seen_at: new Date()
  });
  await models.IotDevice.create({
    business_id: biz1.id,
    location_id: locC301.id,
    product_id: p3.id,
    device_code: 'ESP32-BODEGA-03',
    device_type: 'esp32_hx711',
    camera_code: null,
    sensor_capacity_kg: 5.0,
    api_key_hash: hashDeviceKey('dev-key-esp32-03'),
    status: 'offline',
    last_seen_at: new Date(Date.now() - 18 * 60 * 1000)
  });

  await models.SensorCalibration.create({
    business_id: biz1.id,
    device_id: dev1.id,
    product_id: p1.id,
    reference_weight: 0.45,
    unit_weight_kg: 0.15,
    min_change_threshold_kg: 0.08,
    raw_value: 45000,
    factor: 0.00001,
    active: true,
    calibrated_by: manager1.id,
    calibrated_at: new Date()
  });

  await models.DeviceEvent.create({
    business_id: biz1.id,
    device_id: dev1.id,
    product_id: p1.id,
    event_code: 'EVT-1042',
    event_key: 'seed-evt-1042',
    weight_before_kg: 2.70,
    weight_value_kg: 2.40,
    weight_delta_kg: -0.30,
    estimated_units: 2,
    barcode: '7501234567890',
    qr_detected: 'SP-PROD-00128',
    camera_evidence_note: '[SIMULACIÓN] QR coincidente detectado en Estantería A · Compartimento 01',
    event_origin: 'simulation',
    simulation_scenario: 'stable_exit',
    confidence: 0.94,
    status: 'pending_review',
    captured_at: new Date()
  });

  await models.Alert.create({
    business_id: biz1.id,
    product_id: p1.id,
    alert_type: 'iot_review',
    severity: 'medium',
    status: 'active',
    rule_description: 'Verificación cámara y peso',
    message: 'Evento IoT EVT-1042 pendiente de validación humana (-0.30 kg, 2 unidades estimadas).'
  });

  await models.AuditLog.create({
    business_id: biz1.id,
    user_id: admin1.id,
    action: 'SEED_DATABASE',
    entity_type: 'business',
    entity_id: String(biz1.id),
    after_data: { message: 'Inicialización de datos demo multiempresa StockPilot' }
  });

  return {
    alreadySeeded: false,
    businesses: { biz1Id: biz1.id, biz2Id: biz2.id },
    users: Object.keys(createdUsers)
  };
}

module.exports = {
  ROLES_CATALOG,
  PERMISSIONS_CATALOG,
  ROLE_PERMISSION_MAP,
  hashDeviceKey,
  seedRolesAndPermissions,
  seedLegalDocuments,
  seedDemoData
};

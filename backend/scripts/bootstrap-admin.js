#!/usr/bin/env node
'use strict';

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const bcrypt = require('bcryptjs');
const models = require('../src/models');
const { seedCoreCatalog } = require('../src/seeders/seedCoreCatalog');

async function bootstrapAdmin() {
  const businessName = (process.env.BOOTSTRAP_BUSINESS_NAME || '').trim();
  const fullName = (process.env.BOOTSTRAP_ADMIN_NAME || 'Administrador Principal').trim();
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';
  const currency = ['USD', 'CRC', 'EUR'].includes(process.env.BOOTSTRAP_CURRENCY)
    ? process.env.BOOTSTRAP_CURRENCY
    : 'CRC';

  if (!businessName || !email || !password) {
    throw new Error(
      'Defina BOOTSTRAP_BUSINESS_NAME, BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD.'
    );
  }
  if (password.length < 12) {
    throw new Error('BOOTSTRAP_ADMIN_PASSWORD debe tener al menos 12 caracteres.');
  }

  await models.sequelize.authenticate();
  await seedCoreCatalog();

  const existing = await models.User.findOne({ where: { email } });
  if (existing) {
    throw new Error(`El usuario ${email} ya existe en la base de datos.`);
  }

  const adminRole = await models.Role.findOne({ where: { code: 'admin' } });
  if (!adminRole) {
    throw new Error('Rol admin no inicializado.');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  await models.sequelize.transaction(async (transaction) => {
    const business = await models.Business.create(
      {
        name: businessName,
        industry: 'General',
        currency,
        timezone: 'America/Costa_Rica',
        plan: 'Empresarial',
        status: 'active'
      },
      { transaction }
    );

    const user = await models.User.create(
      {
        full_name: fullName,
        email,
        password_hash: passwordHash,
        language: 'es',
        status: 'active',
        password_changed_at: new Date()
      },
      { transaction }
    );

    await models.BusinessUserRole.create(
      {
        business_id: business.id,
        user_id: user.id,
        role_id: adminRole.id,
        member_display_name: fullName,
        status: 'active',
        assigned_at: new Date()
      },
      { transaction }
    );

    await models.Location.create(
      {
        business_id: business.id,
        code: 'BOD-01',
        name: 'Bodega Principal',
        location_type: 'warehouse',
        last_counted_at: new Date()
      },
      { transaction }
    );
  });

  console.log(`Enterprise '${businessName}' and admin '${email}' bootstrapped successfully.`);
  await models.sequelize.close();
}

bootstrapAdmin().catch(async (err) => {
  console.error('Bootstrap error:', err.message);
  await models.sequelize.close().catch(() => {});
  process.exit(1);
});

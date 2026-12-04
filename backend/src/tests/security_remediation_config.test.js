const env = require('../config/env');

describe('Remediación de seguridad — configuración de arranque', () => {
  const STRONG_JWT = 'a_very_strong_random_production_secret_key_64_chars_minimum_ok';
  const PROD_BASE = {
    NODE_ENV: 'production',
    JWT_SECRET: STRONG_JWT,
    IOT_SHARED_PEPPER: 'unique_prod_pepper_value_2026_stockpilot',
    CORS_ORIGINS: 'https://app.stockpilot.cr',
    APP_URL: 'https://app.stockpilot.cr',
    DB_DIALECT: 'mysql',
    DB_USER: 'stockpilot_app',
    DB_PASSWORD: 'StrongProdDbPassword#2026!',
    DB_SSL: 'true',
    N8N_WEBHOOK_ENABLED: 'false',
    AI_ENABLED: 'false'
  };

  test('sin NODE_ENV definido se aplican validaciones estrictas (no hay fallback de desarrollo)', () => {
    const { NODE_ENV, ...withoutNodeEnv } = PROD_BASE;
    expect(NODE_ENV).toBeDefined();
    expect(() => env.assertProductionSecurity({ ...withoutNodeEnv, JWT_SECRET: '' })).toThrow(/JWT_SECRET/);
  });

  test('NODE_ENV=production rechaza el secreto JWT por defecto de desarrollo', () => {
    expect(() =>
      env.assertProductionSecurity({ ...PROD_BASE, JWT_SECRET: 'stockpilot_dev_secret_key_change_in_production_32chars' })
    ).toThrow(/JWT_SECRET/);
  });

  test('desarrollo y pruebas explícitos no exigen validaciones de producción', () => {
    expect(env.assertProductionSecurity({ NODE_ENV: 'development' })).toBe(true);
    expect(env.assertProductionSecurity({ NODE_ENV: 'test' })).toBe(true);
  });

  test('cuenta de servicio n8n: clave parcial o corta bloquea el arranque en producción', () => {
    expect(() =>
      env.assertProductionSecurity({ ...PROD_BASE, N8N_SERVICE_API_KEY: 'corta' })
    ).toThrow(/N8N_SERVICE_API_KEY/);
    expect(() =>
      env.assertProductionSecurity({
        ...PROD_BASE,
        N8N_SERVICE_API_KEY: 'x'.repeat(40),
        N8N_SERVICE_USER_ID: '5'
      })
    ).toThrow(/N8N_SERVICE_API_KEY/);
  });

  test('cuenta de servicio n8n: solo se habilita con clave >= 32 caracteres, usuario y empresa', () => {
    const complete = {
      N8N_SERVICE_API_KEY: 'k'.repeat(40),
      N8N_SERVICE_USER_ID: '5',
      N8N_SERVICE_BUSINESS_ID: '1'
    };
    expect(env.getServiceAccountConfig(complete)).toMatchObject({ enabled: true, userId: 5, businessId: 1 });
    expect(env.getServiceAccountConfig({})).toMatchObject({ enabled: false, configured: false });
  });

  test('webhook de eliminación WF-03 es opt-in y exige secreto de al menos 16 caracteres', () => {
    expect(env.getDeletionWorkflowConfig({}).enabled).toBe(false);
    expect(
      env.getDeletionWorkflowConfig({ N8N_DELETION_WEBHOOK_URL: 'http://n8n/webhook/x', N8N_WEBHOOK_SECRET: 'corto' }).enabled
    ).toBe(false);
    expect(
      env.getDeletionWorkflowConfig({
        N8N_DELETION_WEBHOOK_URL: 'http://n8n/webhook/x',
        N8N_WEBHOOK_SECRET: 'secreto_de_16_plus_chars'
      }).enabled
    ).toBe(true);
  });
});

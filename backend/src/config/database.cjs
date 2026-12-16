const env = require('./env');

const sslConfig =
  env.db.ssl
    ? {
        ssl: {
          minVersion: 'TLSv1.2',
          rejectUnauthorized: env.db.sslRejectUnauthorized,
          ...(env.db.sslCa ? { ca: env.db.sslCa } : {}),
          ...(env.db.sslVerifyHostname === false ? { checkServerIdentity: () => undefined } : {})
        }
      }
    : {};

const commonMysqlOptions = {
  dialect: 'mysql',
  host: env.db.host,
  port: env.db.port,
  username: env.db.user,
  password: env.db.password,
  database: env.db.name,
  dialectOptions: {
    decimalNumbers: true,
    ...sslConfig
  },
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  logging: false,
  define: {
    underscored: true,
    timestamps: true
  }
};

const testConfig =
  env.db.dialect === 'sqlite'
    ? {
        dialect: 'sqlite',
        storage: env.db.storage,
        logging: false,
        define: {
          underscored: true,
          timestamps: true
        }
      }
    : {
        ...commonMysqlOptions,
        database: process.env.DB_TEST_NAME || (process.env.CI ? process.env.DB_NAME : null) || 'stockpilot_test_db'
      };

module.exports = {
  development: commonMysqlOptions,
  test: testConfig,
  production: {
    ...commonMysqlOptions,
    logging: false
  }
};

process.env.NODE_ENV = 'test';
if (!process.env.DB_DIALECT) {
  process.env.DB_DIALECT = 'sqlite';
}
if (process.env.DB_DIALECT === 'sqlite' && !process.env.DB_STORAGE) {
  process.env.DB_STORAGE = ':memory:';
}

const originalWarn = console.warn;
console.warn = (...args) => {
  const first = String(args[0] || '');
  if (first.includes("SQLite does not support 'BIGINT' with UNSIGNED") || first.includes("SQLite does not support 'INTEGER' with UNSIGNED")) {
    return;
  }
  originalWarn(...args);
};

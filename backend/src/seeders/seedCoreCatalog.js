'use strict';

const { seedRolesAndPermissions, seedLegalDocuments } = require('./seedDemoData');

async function seedCoreCatalog() {
  const { roleMap, permMap } = await seedRolesAndPermissions();
  const { privacy, terms } = await seedLegalDocuments();
  return {
    rolesCount: Object.keys(roleMap).length,
    permissionsCount: Object.keys(permMap).length,
    legalVersions: [privacy.version, terms.version]
  };
}

module.exports = {
  seedCoreCatalog
};

if (require.main === module) {
  seedCoreCatalog()
    .then((summary) => {
      console.log('Core catalog seeded safely without demo credentials:', summary);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Failed to seed core catalog:', err.message);
      process.exit(1);
    });
}

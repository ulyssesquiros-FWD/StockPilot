'use strict';

// Los estados de respaldo de agentes (p. ej. 'fallback_provider_unavailable', 29 caracteres)
// superaban VARCHAR(25). En MySQL estricto eso impedía registrar la ejecución y el agente fallaba
// en vez de devolver el análisis determinista. Se amplía la columna; no cambia ningún dato.
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.changeColumn('ai_agent_runs', 'status', {
      type: Sequelize.STRING(40),
      allowNull: false,
      defaultValue: 'completed'
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.changeColumn('ai_agent_runs', 'status', {
      type: Sequelize.STRING(25),
      allowNull: false,
      defaultValue: 'completed'
    });
  }
};

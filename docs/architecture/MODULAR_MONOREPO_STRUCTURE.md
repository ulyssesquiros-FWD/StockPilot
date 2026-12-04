# Estructura modular del repositorio

```
StockPilot/
├── frontend/            React + Vite (src, public, vite.config.js, jest.config.cjs)
├── backend/             Node.js + Express + Sequelize
│   └── src/{config,constants,controllers,events,jobs,middlewares,models,policies,repositories,routes,seeders,services,tests,utils,validators}
├── iot/
│   ├── firmware/        esp32_hx711_pilot, esp32_stockpilot_pilot
│   ├── simulator/
│   └── docs/
├── infrastructure/      docker, nginx, deployment, monitoring
├── n8n/                 WF-01, WF-02, WF-03
├── docs/
└── .github/workflows/   ci.yml, tests.yml
```

El `package.json` raíz actúa como orquestador (`workspaces: ["frontend"]`): `npm run dev`, `build`, `lint`, `test:frontend`, `test:backend`, `test:all`, `db:migrate`, `db:seed`.

La reorganización se hizo con `git mv`; el diseño visual y los logos originales (`frontend/src/assets/brand/`, `frontend/public/`) no cambiaron, y `visualQaAndLogos.test.jsx` sigue pasando.

Nota: `frontend/src/features/index.js` y `frontend/src/components/common/index.js` son índices de referencia; las páginas permanecen en `frontend/src/pages/` para no alterar rutas ni imports.

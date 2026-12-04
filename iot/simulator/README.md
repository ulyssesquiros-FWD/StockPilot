# StockPilot IoT Simulator

The interactive Smart Warehouse simulator lives in the frontend (`frontend/src/pages/iot/SmartWarehousePage.jsx`) and dispatches authenticated requests to `POST /api/v1/iot/events`, where the backend enforces `origin = 'simulation'` and never automatically modifies inventory prior to human review (`status = 'pending_review'`).

See `backend/src/services/iot/smartWarehouseService.js` for event validation, HX711 spread stabilization, and transactional `LOCK.UPDATE` human review.

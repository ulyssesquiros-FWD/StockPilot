const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { reservationSchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('locations:read'), controller.getBalances);
router.get('/reservations', requirePermission('movements:read'), controller.getReservations);
router.post('/reservations', requirePermission('movements:create'), validate(reservationSchema), controller.createReservation);
router.post('/reservations/:id/release', requirePermission('movements:create'), controller.releaseReservation);
router.post('/reservations/:id/consume', requirePermission('movements:create'), controller.consumeReservation);

module.exports = router;

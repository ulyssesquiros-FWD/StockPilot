const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { authorize, requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { productSchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('products:read'), controller.getProducts);
router.post('/', authorize({ permissions: ['products:create'] }), validate(productSchema), controller.createProduct);
router.get('/:id', requirePermission('products:read'), controller.getProduct);
router.patch('/:id', authorize({ permissions: ['products:update'] }), validate(productSchema.partial()), controller.updateProduct);
router.delete('/:id', authorize({ permissions: ['products:delete'] }), controller.deleteProduct);

module.exports = router;

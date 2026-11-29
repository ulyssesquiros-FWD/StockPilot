const express = require('express');
const authenticate = require('../middlewares/authenticate');
const { requirePermission } = require('../middlewares/authorize');
const validate = require('../middlewares/validate');
const controller = require('../controllers/inventoryController');
const { categorySchema } = require('../validators/inventoryValidator');

const router = express.Router();
router.use(authenticate);

router.get('/', requirePermission('categories:read'), controller.getCategories);
router.post('/', requirePermission('categories:write'), validate(categorySchema), controller.createCategory);
router.patch('/:id', requirePermission('categories:write'), validate(categorySchema.partial()), controller.updateCategory);

module.exports = router;

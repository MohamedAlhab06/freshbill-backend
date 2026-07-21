const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');

router.get('/low-stock', productController.getLowStockProducts); // must be before /:id
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);
router.post('/', productController.createProduct);
router.put('/:id', productController.updateProduct);
router.delete('/:id', productController.deleteProduct);

module.exports = router;

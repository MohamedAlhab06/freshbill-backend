const db = require('../config/db');

// POST /api/stock/adjust - manually add/remove stock
exports.adjustStock = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { product_id, movement_type, qty, reason } = req.body;
    if (!product_id || !movement_type || !qty) {
      return res.status(400).json({ success: false, message: 'product_id, movement_type, qty required' });
    }
    if (!['in', 'out', 'adjustment'].includes(movement_type)) {
      return res.status(400).json({ success: false, message: 'Invalid movement_type' });
    }

    await conn.beginTransaction();

    // update product stock
    const qtyChange = movement_type === 'out' ? -qty : qty;
    await conn.query('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?', [qtyChange, product_id]);

    // log movement
    await conn.query(
      `INSERT INTO stock_movements (product_id, movement_type, qty, reason) VALUES (?, ?, ?, ?)`,
      [product_id, movement_type, qty, reason || 'manual adjustment']
    );

    await conn.commit();
    res.json({ success: true, message: 'Stock updated' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/stock/movements/:productId - history for one product
exports.getStockMovements = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT * FROM stock_movements WHERE product_id = ? ORDER BY created_at DESC LIMIT 100`,
      [req.params.productId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

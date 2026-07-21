const db = require('../config/db');

// GET /api/products - list all active products (with optional search & category filter)
exports.getProducts = async (req, res) => {
  try {
    const { search, category_id } = req.query;
    let query = `
      SELECT p.*, c.name AS category_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.is_active = 1
    `;
    const params = [];

    if (search) {
      query += ` AND p.name LIKE ?`;
      params.push(`%${search}%`);
    }
    if (category_id) {
      query += ` AND p.category_id = ?`;
      params.push(category_id);
    }
    query += ` ORDER BY p.name ASC`;

    const [rows] = await db.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/products/:id
exports.getProductById = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM products WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/products - add new product
exports.createProduct = async (req, res) => {
  try {
    const { name, category_id, price, unit, stock_qty, low_stock_threshold } = req.body;
    if (!name || price === undefined) {
      return res.status(400).json({ success: false, message: 'name and price are required' });
    }
    const [result] = await db.query(
      `INSERT INTO products (name, category_id, price, unit, stock_qty, low_stock_threshold)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, category_id || null, price, unit || 'pcs', stock_qty || 0, low_stock_threshold || 5]
    );

    // log initial stock as 'in' movement if stock_qty given
    if (stock_qty && stock_qty > 0) {
      await db.query(
        `INSERT INTO stock_movements (product_id, movement_type, qty, reason) VALUES (?, 'in', ?, 'initial stock')`,
        [result.insertId, stock_qty]
      );
    }

    res.status(201).json({ success: true, data: { id: result.insertId } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/products/:id - update product
exports.updateProduct = async (req, res) => {
  try {
    const { name, category_id, price, unit, low_stock_threshold } = req.body;
    await db.query(
      `UPDATE products SET name=?, category_id=?, price=?, unit=?, low_stock_threshold=? WHERE id=?`,
      [name, category_id || null, price, unit, low_stock_threshold, req.params.id]
    );
    res.json({ success: true, message: 'Product updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/products/:id - soft delete
exports.deleteProduct = async (req, res) => {
  try {
    await db.query('UPDATE products SET is_active = 0 WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: 'Product deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/products/low-stock - alerts
exports.getLowStockProducts = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT * FROM products WHERE is_active = 1 AND stock_qty <= low_stock_threshold ORDER BY stock_qty ASC`
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

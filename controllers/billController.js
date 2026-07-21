const db = require('../config/db');

// Helper: generate bill number like TS-20260715-001
async function generateBillNo(conn) {
  const today = new Date();
  const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
  const [rows] = await conn.query(
    `SELECT COUNT(*) AS cnt FROM bills WHERE bill_no LIKE ?`,
    [`TS-${dateStr}-%`]
  );
  const seq = String(rows[0].cnt + 1).padStart(3, '0');
  return `TS-${dateStr}-${seq}`;
}

// POST /api/bills - create new bill (billing screen "checkout")
// body: { customer_name, customer_phone, items: [{product_id, qty}], discount_amount, payment_mode }
exports.createBill = async (req, res) => {
  const conn = await db.getConnection();
  try {
    const { customer_name, customer_phone, items, discount_amount, payment_mode } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'items array is required' });
    }

    await conn.beginTransaction();

    // fetch tax percent from shop settings
    const [settingsRows] = await conn.query('SELECT tax_percent FROM shop_settings LIMIT 1');
    const taxPercent = settingsRows[0]?.tax_percent || 0;

    let subtotal = 0;
    const billItemsData = [];

    for (const item of items) {
      const [productRows] = await conn.query('SELECT * FROM products WHERE id = ? FOR UPDATE', [item.product_id]);
      if (!productRows.length) throw new Error(`Product id ${item.product_id} not found`);
      const product = productRows[0];

      if (product.stock_qty < item.qty) {
        throw new Error(`Insufficient stock for ${product.name}. Available: ${product.stock_qty}`);
      }

      const itemTotal = parseFloat(product.price) * parseFloat(item.qty);
      subtotal += itemTotal;

      billItemsData.push({
        product_id: product.id,
        product_name: product.name,
        price: product.price,
        qty: item.qty,
        item_total: itemTotal
      });
    }

    const discount = discount_amount || 0;
    const taxAmount = ((subtotal - discount) * taxPercent) / 100;
    const totalAmount = subtotal - discount + taxAmount;

    const billNo = await generateBillNo(conn);

    const [billResult] = await conn.query(
      `INSERT INTO bills (bill_no, customer_name, customer_phone, subtotal, tax_amount, discount_amount, total_amount, payment_mode)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [billNo, customer_name || 'Walk-in Customer', customer_phone || null, subtotal, taxAmount, discount, totalAmount, payment_mode || 'cash']
    );
    const billId = billResult.insertId;

    for (const bi of billItemsData) {
      await conn.query(
        `INSERT INTO bill_items (bill_id, product_id, product_name, price, qty, item_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [billId, bi.product_id, bi.product_name, bi.price, bi.qty, bi.item_total]
      );

      // deduct stock
      await conn.query('UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?', [bi.qty, bi.product_id]);

      // log stock movement
      await conn.query(
        `INSERT INTO stock_movements (product_id, movement_type, qty, reason, reference_bill_id)
         VALUES (?, 'out', ?, 'sale', ?)`,
        [bi.product_id, bi.qty, billId]
      );
    }

    await conn.commit();

    // fetch shop settings for printing on frontend
    const [shopRows] = await conn.query('SELECT * FROM shop_settings LIMIT 1');

    res.status(201).json({
      success: true,
      data: {
        bill: { id: billId, bill_no: billNo, customer_name, subtotal, tax_amount: taxAmount, discount_amount: discount, total_amount: totalAmount, payment_mode: payment_mode || 'cash' },
        items: billItemsData,
        shop: shopRows[0]
      }
    });
  } catch (err) {
    await conn.rollback();
    res.status(400).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
};

// GET /api/bills - list with pagination & date filter
exports.getBills = async (req, res) => {
  try {
    const { from_date, to_date, page = 1, limit = 20 } = req.query;
    let query = 'SELECT * FROM bills WHERE 1=1';
    const params = [];

    if (from_date) {
      query += ' AND DATE(created_at) >= ?';
      params.push(from_date);
    }
    if (to_date) {
      query += ' AND DATE(created_at) <= ?';
      params.push(to_date);
    }
    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), (parseInt(page) - 1) * parseInt(limit));

    const [rows] = await db.query(query, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/bills/:id - full bill with items (for reprint)
exports.getBillById = async (req, res) => {
  try {
    const [billRows] = await db.query('SELECT * FROM bills WHERE id = ?', [req.params.id]);
    if (!billRows.length) return res.status(404).json({ success: false, message: 'Bill not found' });

    const [itemRows] = await db.query('SELECT * FROM bill_items WHERE bill_id = ?', [req.params.id]);
    const [shopRows] = await db.query('SELECT * FROM shop_settings LIMIT 1');

    res.json({ success: true, data: { bill: billRows[0], items: itemRows, shop: shopRows[0] } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/bills/:id/print-status
exports.updatePrintStatus = async (req, res) => {
  try {
    const { print_status } = req.body;
    await db.query('UPDATE bills SET print_status = ? WHERE id = ?', [print_status, req.params.id]);
    res.json({ success: true, message: 'Print status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const db = require('../config/db');

// GET /api/reports/daily?date=2026-07-15
exports.getDailyReport = async (req, res) => {
  try {
    const date = req.query.date || new Date().toISOString().slice(0, 10);

    const [summary] = await db.query(
      `SELECT COUNT(*) AS total_bills, COALESCE(SUM(total_amount),0) AS total_sales,
              COALESCE(SUM(tax_amount),0) AS total_tax, COALESCE(SUM(discount_amount),0) AS total_discount
       FROM bills WHERE DATE(created_at) = ?`,
      [date]
    );

    const [paymentBreakup] = await db.query(
      `SELECT payment_mode, COUNT(*) AS count, COALESCE(SUM(total_amount),0) AS amount
       FROM bills WHERE DATE(created_at) = ? GROUP BY payment_mode`,
      [date]
    );

    const [topItems] = await db.query(
      `SELECT bi.product_name, SUM(bi.qty) AS total_qty, SUM(bi.item_total) AS total_amount
       FROM bill_items bi
       JOIN bills b ON bi.bill_id = b.id
       WHERE DATE(b.created_at) = ?
       GROUP BY bi.product_name
       ORDER BY total_qty DESC
       LIMIT 10`,
      [date]
    );

    res.json({ success: true, data: { date, summary: summary[0], paymentBreakup, topItems } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/monthly?month=2026-07
exports.getMonthlyReport = async (req, res) => {
  try {
    const month = req.query.month || new Date().toISOString().slice(0, 7);

    const [summary] = await db.query(
      `SELECT COUNT(*) AS total_bills, COALESCE(SUM(total_amount),0) AS total_sales,
              COALESCE(SUM(tax_amount),0) AS total_tax, COALESCE(SUM(discount_amount),0) AS total_discount
       FROM bills WHERE DATE_FORMAT(created_at, '%Y-%m') = ?`,
      [month]
    );

    const [dailyBreakup] = await db.query(
      `SELECT DATE(created_at) AS day, COUNT(*) AS bills, COALESCE(SUM(total_amount),0) AS sales
       FROM bills WHERE DATE_FORMAT(created_at, '%Y-%m') = ?
       GROUP BY DATE(created_at) ORDER BY day ASC`,
      [month]
    );

    const [topItems] = await db.query(
      `SELECT bi.product_name, SUM(bi.qty) AS total_qty, SUM(bi.item_total) AS total_amount
       FROM bill_items bi
       JOIN bills b ON bi.bill_id = b.id
       WHERE DATE_FORMAT(b.created_at, '%Y-%m') = ?
       GROUP BY bi.product_name
       ORDER BY total_qty DESC
       LIMIT 10`,
      [month]
    );

    res.json({ success: true, data: { month, summary: summary[0], dailyBreakup, topItems } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/reports/low-stock - quick alert count for dashboard
exports.getLowStockCount = async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS count FROM products WHERE is_active = 1 AND stock_qty <= low_stock_threshold`
    );
    res.json({ success: true, data: { low_stock_count: rows[0].count } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

const db = require('../config/db');

// GET /api/settings
exports.getSettings = async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM shop_settings LIMIT 1');
    res.json({ success: true, data: rows[0] || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/settings
exports.updateSettings = async (req, res) => {
  try {
    const { shop_name, address, phone, gstin, printer_ip, printer_port, tax_percent } = req.body;
    const [rows] = await db.query('SELECT id FROM shop_settings LIMIT 1');

    if (rows.length) {
      await db.query(
        `UPDATE shop_settings SET shop_name=?, address=?, phone=?, gstin=?, printer_ip=?, printer_port=?, tax_percent=? WHERE id=?`,
        [shop_name, address, phone, gstin, printer_ip, printer_port, tax_percent, rows[0].id]
      );
    } else {
      await db.query(
        `INSERT INTO shop_settings (shop_name, address, phone, gstin, printer_ip, printer_port, tax_percent)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [shop_name, address, phone, gstin, printer_ip, printer_port, tax_percent]
      );
    }
    res.json({ success: true, message: 'Settings updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

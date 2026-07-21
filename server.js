const express = require('express');
const cors = require('cors');
require('dotenv').config();
const authMiddleware = require('./middleware/authMiddleware');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Public routes (no login required)
app.use('/api/auth', require('./routes/authRoutes'));

// Protected routes (require a valid login token)
app.use('/api/products', authMiddleware, require('./routes/productRoutes'));
app.use('/api/bills', authMiddleware, require('./routes/billRoutes'));
app.use('/api/stock', authMiddleware, require('./routes/stockRoutes'));
app.use('/api/reports', authMiddleware, require('./routes/reportRoutes'));
app.use('/api/settings', authMiddleware, require('./routes/settingsRoutes'));
app.use('/api/categories', authMiddleware, require('./routes/categoryRoutes'));

// health check
app.get('/', (req, res) => {
  res.json({ success: true, message: 'E-Invoice Billing API running' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Internal server error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 Accessible on your network at http://<your-ip>:${PORT}`);
});
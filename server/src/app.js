const express = require('express');
const cors = require('cors');
const healthRoutes = require('./routes/healthRoutes');
const assetRoutes = require('./routes/assetRoutes');
const memberRoutes = require('./routes/memberRoutes');
const loanRoutes = require('./routes/loanRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
  })
);
app.use(express.json());

// Routes
app.use('/api', healthRoutes);
app.use('/api/assets', assetRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/loans', loanRoutes);

// Error Handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;

const express = require('express');
const cors = require('cors');
const { getConfig } = require('../server/config');

const authRoutes = require('../server/routes/authRoutes');
const databaseRoutes = require('../server/routes/databaseRoutes');
const dataRoutes = require('../server/routes/dataRoutes');

const app = express();

// Enable CORS for client app
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Parse JSON bodies
app.use(express.json({ limit: '10mb' }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'Invoice ERP Secure API Gateway (Vercel Serverless)',
    serverTime: new Date().toISOString(),
    auth: 'JWT Bearer token enabled',
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/database', databaseRoutes);
app.use('/api/data', dataRoutes);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('[API Server Error]:', err);
  res.status(500).json({
    success: false,
    error: err.message || 'Internal Server Error',
  });
});

// Export Express app as Vercel serverless function
module.exports = app;

// Suppress util._extend deprecation from pdf-parse at startup
const { emitWarning } = process;
process.emitWarning = (warning, ...args) => {
  if (warning && warning.message && warning.message.includes('util._extend')) return;
  if (typeof warning === 'string' && warning.includes('util._extend')) return;
  emitWarning.call(process, warning, ...args);
};

const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();

app.use(cors({
  origin: function(origin, callback) {
    callback(null, true); // Allow all origins in dev
  },
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'curalink-backend' }));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/research', require('./routes/research'));
app.use('/api/report', require('./routes/report'));
app.use('/api/notifications', require('./routes/notifications'));

// Serve frontend in production only
if (process.env.NODE_ENV === 'production') {
  const buildPath = path.join(__dirname, '../../frontend/build');
  app.use(express.static(buildPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(buildPath, 'index.html'));
  });
}

const PORT = process.env.PORT || 5001;

mongoose.connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ MongoDB connected');
    app.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
  })
  .catch(err => {
    console.error('❌ DB connection error:', err.message);
    process.exit(1);
  });
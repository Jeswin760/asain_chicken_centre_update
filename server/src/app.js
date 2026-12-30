require('dotenv').config();
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const routeModule = require('./routes/index.js');
const routes = routeModule.default || routeModule;
const {
  notFound,
  errorHandler
} = require('./middleware/errors');
const payments = require('./controllers/payments');
const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(cors({
  origin: (origin, cb) => {
    const allowed = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(x => x.trim());
    if (process.env.VERCEL_URL) allowed.push(`https://${process.env.VERCEL_URL}`);
    if (!origin || allowed.includes(origin)) return cb(null, true);
    cb(new Error('Origin not allowed'));
  },
  credentials: true
}));
app.post('/api/payments/webhook', express.raw({
  type: 'application/json'
}), payments.webhook);
app.use(express.json({
  limit: '1mb'
}));
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false
}));
app.use('/api/auth', rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false
}));
app.get('/health', (req, res) => res.json({
  ok: true,
  service: 'asian-chicken-centre-api'
}));
app.use('/uploads', express.static(path.resolve(process.env.UPLOAD_DIR || 'uploads'), {
  maxAge: '7d',
  immutable: true,
  setHeaders: res => res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin')
}));
app.use('/api', routes);
app.use(notFound);
app.use(errorHandler);
module.exports = app;

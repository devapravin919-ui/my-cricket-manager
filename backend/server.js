require('dotenv').config();
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('./config/db');

const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const userRoutes = require('./routes/userRoutes');
const playerRoutes = require('./routes/playerRoutes');
const teamRoutes = require('./routes/teamRoutes');
const matchRoutes = require('./routes/matchRoutes');
const scoringRoutes = require('./routes/scoringRoutes');
const statsRoutes = require('./routes/statsRoutes');

const app = express();
app.set('trust proxy', 1);

const allowedOrigin = process.env.CORS_ORIGIN;
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || !allowedOrigin || allowedOrigin === '*') return cb(null, true);
      const list = allowedOrigin.split(',').map((o) => o.trim());
      if (list.includes(origin)) return cb(null, true);
      return cb(new Error('CORS policy blocked this origin'));
    },
    credentials: true
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'My Cricket Manager API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/users', userRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/scoring', scoringRoutes);
app.use('/api', statsRoutes);

// Serve built PWA frontend in production / standalone mode
const frontendDistDir = path.resolve(__dirname, '../frontend/dist');
if (process.env.SERVE_FRONTEND !== 'false' && fs.existsSync(path.join(frontendDistDir, 'index.html'))) {
  app.use(
    express.static(frontendDistDir, {
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('sw.js') ||
          filePath.endsWith('registerSW.js') ||
          filePath.endsWith('manifest.webmanifest') ||
          filePath.endsWith('index.html')
        ) {
          res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    })
  );

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.sendFile(path.join(frontendDistDir, 'index.html'));
  });
}

// Global error handler
app.use((err, req, res, next) => {
  const status = err.status || 500;
  console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${status}:`, err.message);
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ message: messages.join(', ') });
  }
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate entry detected.' });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid record identifier.' });
  }
  const safeMessage =
    process.env.NODE_ENV === 'production' && status >= 500
      ? 'Internal server error'
      : err.message || 'Internal server error';
  res.status(status).json({ message: safeMessage });
});

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`My Cricket Manager backend running on http://localhost:${PORT}`);
  });
});

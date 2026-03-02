// Vercel serverless entry point — wraps the Express app
import express from 'express';
import { registerRoutes } from '../server/routes';

const app = express();

// CORS
app.use((req, res, next) => {
  const origin = req.header('origin');
  if (origin) {
    res.header('Access-Control-Allow-Origin', origin);
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.header('Access-Control-Allow-Credentials', 'true');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Health check / root
app.get('/', (_req, res) => {
  res.json({ status: 'ok', app: 'Fit-Streak API' });
});

// Register all routes (ignore returned httpServer — Vercel handles the server)
registerRoutes(app);

export default app;

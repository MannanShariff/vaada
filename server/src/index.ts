import cors from 'cors';
import express from 'express';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDb } from './db/connect.js';
import { Shop, Invoice } from './models/index.js';
import { apiRouter } from './routes/api.js';
import { sieClient } from './services/sieClient.js';

export function createApp() {
  const app = express();
  app.use(cors());
  app.use(express.json());

  app.get('/api/health', async (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    let counts = { shops: 0, invoices: 0 };
    if (dbConnected) {
      const [shops, invoices] = await Promise.all([
        Shop.countDocuments(),
        Invoice.countDocuments(),
      ]);
      counts = { shops, invoices };
    }
    const sie = await sieClient.checkHealth();
    res.json({
      ok: true,
      service: 'vaada-server',
      dbConnected,
      counts,
      sie,
      simulatedToday: env.SIMULATED_TODAY,
    });
  });

  app.use('/api', apiRouter);

  return app;
}

const isMain = process.argv[1]?.endsWith('index.ts') || process.argv[1]?.endsWith('index.js');
if (isMain) {
  connectDb()
    .then(() => {
      const app = createApp();
      app.listen(env.PORT, () => {
        console.log(`Vaada server listening on http://localhost:${env.PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

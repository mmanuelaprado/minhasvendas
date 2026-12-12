import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { readDatabase, resetToInitialRealDatabase, writeDatabase } from './server/db.ts';
import type { AppDatabase } from './src/types/finance.ts';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '5mb' }));

  // Ensure initial real dataset is seeded on boot
  readDatabase();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/state', (_req, res) => {
    try {
      const db = readDatabase();
      res.json(db);
    } catch (err) {
      console.error('GET /api/state failed:', err);
      res.status(500).json({ error: 'Falha ao carregar dados financeiros.' });
    }
  });

  app.put('/api/state', (req, res) => {
    try {
      const body = req.body as Partial<AppDatabase>;
      if (!body || !Array.isArray(body.products) || !Array.isArray(body.sales)) {
        res.status(400).json({ error: 'Estrutura de dados inválida.' });
        return;
      }

      const current = readDatabase();
      const merged: AppDatabase = {
        products: body.products,
        sales: body.sales,
        payments: Array.isArray(body.payments) ? body.payments : current.payments,
        purchases: Array.isArray(body.purchases) ? body.purchases : current.purchases,
        expenses: Array.isArray(body.expenses) ? body.expenses : current.expenses,
        movements: Array.isArray(body.movements) ? body.movements : current.movements,
        settings: body.settings || current.settings,
      };

      const saved = writeDatabase(merged);
      res.json(saved);
    } catch (err) {
      console.error('PUT /api/state failed:', err);
      res.status(500).json({ error: 'Falha ao salvar dados financeiros.' });
    }
  });

  app.post('/api/reset-initial', (_req, res) => {
    try {
      const reset = resetToInitialRealDatabase();
      res.json(reset);
    } catch (err) {
      console.error('POST /api/reset-initial failed:', err);
      res.status(500).json({ error: 'Falha ao restaurar dados iniciais.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Aureon server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();

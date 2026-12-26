/**
 * Express Server Entry Point (Port 3000) with Vite Middleware in Development.
 */

import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createApplicationContainer } from './backend/core/bootstrap/container.ts';
import { createApiRouter } from './backend/product/api/routes.ts';

async function bootstrapServer() {
  const app = express();
  const port = 3000;

  app.use(express.json({ limit: '2mb' }));

  const container = createApplicationContainer();
  app.use('/api', createApiRouter(container));

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Skill Intelligence Workbench server listening on http://0.0.0.0:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      container.close();
      process.exit(0);
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

void bootstrapServer();

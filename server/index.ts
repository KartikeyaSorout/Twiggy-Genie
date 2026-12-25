import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { getDb, seedDatabase } from './db.js';
import { startOrderSimulator } from './commerce.js';
import { handleMcpRequest } from './mcp-server.js';
import { authRouter } from './routes/auth.js';
import { evalRouter } from './routes/eval.js';
import { commerceRouter } from './routes/commerce.js';
import { chatRouter } from './routes/chat.js';
import { groupRouter } from './routes/group.js';

export function createApp() {
  const db = getDb();
  seedDatabase(db);

  const app = express();
  app.use(
    cors({
      origin: true,
      credentials: true,
      exposedHeaders: ['mcp-session-id'],
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'twiggy-genie', timestamp: new Date().toISOString() });
  });

  // Auth, Eval Token, Commerce, Chat, Group Orders
  app.use('/api/auth', authRouter);
  app.use('/api/eval', evalRouter);
  app.use('/api/chat', chatRouter);
  app.use('/api/groups', groupRouter);
  app.use('/api', commerceRouter);

  // Remote Streamable HTTP MCP Endpoint
  app.post('/mcp', handleMcpRequest);
  app.get('/mcp', handleMcpRequest);
  app.delete('/mcp', handleMcpRequest);

  // Serve built React frontend in production if available
  const webDist = path.resolve(process.cwd(), 'web', 'dist');
  if (fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get(/^(?!\/api|\/mcp|\/health).*/, (_req, res) => {
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  return app;
}

const isMain =
  import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` ||
  process.argv[1]?.endsWith('server/index.ts') ||
  process.argv[1]?.endsWith('server/index.js') ||
  process.argv[1]?.endsWith('server\\index.ts') ||
  process.argv[1]?.endsWith('server\\index.js');

if (isMain) {
  const port = Number(process.env.PORT || 3001);
  const app = createApp();
  app.set('port', port);
  startOrderSimulator();

  app.listen(port, '0.0.0.0', () => {
    console.log(`Twiggy Genie server running at http://localhost:${port}`);
    console.log(`  - MCP Streamable HTTP endpoint: http://localhost:${port}/mcp`);
    console.log(`  - Eval Token endpoint:         POST http://localhost:${port}/api/eval/token`);
  });
}

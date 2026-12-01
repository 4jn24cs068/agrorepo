import express from 'express';
import http from 'http';
import path from 'path';
import { Server as SocketIOServer } from 'socket.io';
import { getDb } from './db.ts';
import { seedDatabaseIfEmpty } from './seed.ts';
import authRoutes from './routes/auth.ts';
import marketplaceRoutes from './routes/marketplace.ts';
import { createBiddingRouter } from './routes/bidding.ts';
import walletRoutes from './routes/wallet.ts';
import rewardsRoutes from './routes/rewards.ts';
import equipmentRoutes from './routes/equipment.ts';
import analyticsRoutes from './routes/analytics.ts';
import agribotRoutes from './routes/agribot.ts';
import adminRoutes from './routes/admin.ts';

export function createAppServer(options?: { enableSockets?: boolean; dbPath?: string }) {
  const db = getDb(options?.dbPath);
  seedDatabaseIfEmpty(db);

  const app = express();
  const server = http.createServer(app);

  let io: SocketIOServer | undefined;
  if (options?.enableSockets !== false) {
    io = new SocketIOServer(server, {
      cors: {
        origin: true,
        methods: ['GET', 'POST'],
      },
      transports: ['websocket', 'polling'],
    });

    io.on('connection', (socket) => {
      socket.on('join:listing', (productId: number | string) => {
        socket.join(`listing:${productId}`);
      });
      socket.on('leave:listing', (productId: number | string) => {
        socket.leave(`listing:${productId}`);
      });
      socket.on('join:user', (userId: number | string) => {
        socket.join(`user:${userId}`);
      });
    });
  }
  app.set('socketIO', io);

  app.use(express.json({ limit: '2mb' }));
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

  // Health check
  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY &&
        process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY' &&
        process.env.GEMINI_API_KEY.trim().length > 10
    );
    res.json({
      status: 'ok',
      platform: 'AgriConnect AI',
      institution: 'JNN College of Engineering, Shivamogga',
      geminiConfigured,
    });
  });

  // Mount API routes
  app.use('/api/auth', authRoutes);
  app.use('/api', marketplaceRoutes);
  app.use('/api', createBiddingRouter(io));
  app.use('/api', walletRoutes);
  app.use('/api', rewardsRoutes);
  app.use('/api', equipmentRoutes);
  app.use('/api', analyticsRoutes);
  app.use('/api', agribotRoutes);
  app.use('/api', adminRoutes);

  // Global error handler for multer & unexpected errors
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err?.status || 400;
    res.status(status).json({ error: err?.message || 'Unexpected server error.' });
  });

  return { app, server, io, db };
}

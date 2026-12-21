import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { requireAuth } from './auth.js';
import { errorHandler } from './lib/http.js';
import { authRouter } from './routes/auth.js';
import { huntersRouter, UPLOAD_DIR } from './routes/hunters.js';
import { meRouter } from './routes/me.js';
import { missionsRouter } from './routes/missions.js';
import { licensesRouter } from './routes/licenses.js';
import { rankingsRouter } from './routes/rankings.js';
import { dashboardRouter } from './routes/dashboard.js';
import { statsRouter } from './routes/stats.js';
import { publicSettingsRouter, reportsRouter, settingsRouter, usersRouter } from './routes/admin.js';
import { requireAdmin } from './auth.js';
import { prisma, syncExpiredLicenses } from './db.js';

const app = express();
const PORT = Number(process.env.PORT ?? 4000);

app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5197' }));
app.use(express.json({ limit: '4mb' }));
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRouter);
app.use('/api/settings/public', publicSettingsRouter);

// Everything below requires a valid session.
app.use('/api', requireAuth);
app.use('/api/me', meRouter);
app.use('/api/hunters', requireAdmin, huntersRouter);
app.use('/api/missions', missionsRouter); // read access filtered per role inside
app.use('/api/licenses', licensesRouter);
app.use('/api/rankings', rankingsRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/stats', statsRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/users', usersRouter);
app.use('/api/settings', settingsRouter);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
app.use(errorHandler);

// Production: serve the built client from the same origin.
const clientDist = path.resolve(process.cwd(), '../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/^(?!\/api|\/uploads).*/, (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
}

app.listen(PORT, async () => {
  await syncExpiredLicenses();
  console.log(`Hunter Association API listening on http://localhost:${PORT}`);
});

process.on('SIGINT', async () => { await prisma.$disconnect(); process.exit(0); });

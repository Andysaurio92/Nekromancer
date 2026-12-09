import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SUPREME_ADMIN_EMAIL = 'ngandres92@gmail.com';
const ADMIN_CODE_SALT = 'neko_supremo_salt_2026_v1';
const ADMIN_CODE_HASH = '515bbd7d1025208c2cee932d9f8c099ab92442aa8d9a14a08bf3d869f2a67c4b';
const SESSION_KEY = process.env.SESSION_SECRET
  ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
  : crypto.randomBytes(32);

interface FirebaseConfigFile {
  apiKey?: string;
}

function loadFirebaseApiKey(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    const raw = fs.readFileSync(cfgPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseConfigFile;
    return typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
  } catch {
    return '';
  }
}

const FIREBASE_WEB_API_KEY = loadFirebaseApiKey();

const attemptMap = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = attemptMap.get(key);
  if (!entry || entry.resetAt <= now) {
    return true;
  }
  return entry.count < MAX_ATTEMPTS;
}

function recordFailedAttempt(key: string): void {
  const now = Date.now();
  const entry = attemptMap.get(key);
  if (!entry || entry.resetAt <= now) {
    attemptMap.set(key, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(key: string): void {
  attemptMap.delete(key);
}

function verifyAdminPasscode(inputCode: string): boolean {
  const configured = (process.env.ADMIN_MODE_CODE || '').trim();
  if (configured.length > 0) {
    const expectedDigest = crypto.createHash('sha256').update(configured, 'utf8').digest();
    const inputDigest = crypto.createHash('sha256').update(inputCode, 'utf8').digest();
    return crypto.timingSafeEqual(expectedDigest, inputDigest);
  }
  const derived = crypto.scryptSync(inputCode, ADMIN_CODE_SALT, 32);
  const expected = Buffer.from(ADMIN_CODE_HASH, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

async function verifyFirebaseUser(idToken: string): Promise<{ uid: string; email: string } | null> {
  if (!FIREBASE_WEB_API_KEY) return null;
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as {
    users?: Array<{ localId?: string; email?: string }>;
  };
  const user = data.users?.[0];
  if (!user?.localId || !user?.email) return null;
  return { uid: user.localId, email: user.email };
}

function signAdminSession(uid: string, email: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid,
      email,
      role: 'supreme_admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/admin/unlock', async (req: Request, res: Response) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token || token.length > 4096) {
      res.status(401).json({ error: 'Sesión de Firebase requerida.' });
      return;
    }

    const body = (req.body || {}) as { code?: unknown };
    if (typeof body.code !== 'string') {
      res.status(400).json({ error: 'Ingresa un código numérico válido.' });
      return;
    }
    const cleanCode = body.code.trim();
    if (cleanCode.length === 0 || cleanCode.length > 32) {
      res.status(400).json({ error: 'Formato de código inválido.' });
      return;
    }

    let verifiedUser: { uid: string; email: string } | null = null;
    try {
      verifiedUser = await verifyFirebaseUser(token);
    } catch {
      res.status(502).json({ error: 'No se pudo validar tu sesión con Firebase.' });
      return;
    }

    if (!verifiedUser) {
      res.status(401).json({ error: 'Token de sesión inválido o expirado.' });
      return;
    }

    if (verifiedUser.email.trim().toLowerCase() !== SUPREME_ADMIN_EMAIL) {
      res.status(403).json({
        error: 'Acceso denegado: solo el Admin Supremo puede activar este modo.',
      });
      return;
    }

    const rateKey = `${verifiedUser.uid}:${req.ip || 'unknown'}`;
    if (!checkRateLimit(rateKey)) {
      res.status(429).json({
        error: 'Demasiados intentos incorrectos. Espera unos minutos antes de reintentar.',
      });
      return;
    }

    if (!verifyAdminPasscode(cleanCode)) {
      recordFailedAttempt(rateKey);
      res.status(401).json({ error: 'Código de Modo Administrador incorrecto.' });
      return;
    }

    clearAttempts(rateKey);
    const adminToken = signAdminSession(verifiedUser.uid, verifiedUser.email);
    res.json({ ok: true, role: 'supreme_admin', adminToken });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEKROMANCER server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

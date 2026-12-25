import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, resolveCityInfo, rowToUser, type UserDiet, type UserRow } from './db.js';
import { normalizeAllergenList, normalizeDiet } from './guardrails.js';

export interface AuthedRequest extends Request {
  user?: UserRow;
  token?: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

const TOKEN_SECRET =
  process.env.AUTH_SECRET || process.env.VERCEL_PROJECT_ID || 'twiggy-genie-hmac-secret-2026';

interface SignedTokenPayload {
  uid: string;
  email: string | null;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: UserDiet;
  allergens: string[];
  budget: number;
  is_eval: boolean;
  exp: number;
}

function signPayload(payload: SignedTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');
  return `twg_${body}.${sig}`;
}

function verifySignedToken(token: string): SignedTokenPayload | null {
  if (!token.startsWith('twg_') || !token.includes('.')) return null;
  const raw = token.slice(4);
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const body = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(body).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf-8')) as SignedTokenPayload;
    if (!parsed.uid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function issueToken(userId: string): string {
  const db = getDb();
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  const expiresMs = Date.now() + 1000 * 60 * 60 * 24 * 30;
  const now = new Date();

  let token: string;
  if (row) {
    const u = rowToUser(row);
    token = signPayload({
      uid: u.id,
      email: u.email,
      name: u.name,
      address: u.address,
      city: u.city,
      lat: u.lat,
      lng: u.lng,
      diet: u.diet,
      allergens: u.allergens,
      budget: u.budget,
      is_eval: u.is_eval,
      exp: expiresMs,
    });
  } else {
    token = `twg_${crypto.randomBytes(24).toString('hex')}`;
  }

  db.prepare(
    'INSERT OR REPLACE INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, now.toISOString(), new Date(expiresMs).toISOString());
  return token;
}

export function getUserByToken(token: string): UserRow | null {
  if (!token) return null;
  const db = getDb();

  // 1. Check local SQLite sessions table first
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as (Record<string, unknown> & { expires_at: string }) | undefined;

  if (row) {
    if (new Date(row.expires_at).getTime() < Date.now()) {
      return null;
    }
    return rowToUser(row);
  }

  // 2. Stateless HMAC fallback (supports multi-instance serverless like Vercel)
  const payload = verifySignedToken(token);
  if (!payload) return null;

  const existingUser = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid) as
    | Record<string, unknown>
    | undefined;
  if (existingUser) {
    return rowToUser(existingUser);
  }

  // Hydrate user into this serverless instance's DB
  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR IGNORE INTO users (id, email, password_hash, name, address, city, lat, lng, diet, allergens_json, budget, is_eval, created_at)
    VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    payload.uid,
    payload.email,
    payload.name,
    payload.address,
    payload.city,
    payload.lat,
    payload.lng,
    payload.diet,
    JSON.stringify(payload.allergens || []),
    payload.budget,
    payload.is_eval ? 1 : 0,
    now
  );

  const hydrated = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.uid) as
    | Record<string, unknown>
    | undefined;
  return hydrated ? rowToUser(hydrated) : null;
}

export function createUserAccount(input: {
  email?: string;
  password?: string;
  name?: string;
  address?: string;
  city?: string;
  diet?: string;
  allergens?: string[];
  budget?: number;
  isEval?: boolean;
}): { user: UserRow; token: string } {
  const db = getDb();
  const cityInfo = resolveCityInfo(input.city);
  const diet: UserDiet = normalizeDiet(input.diet || 'veg');
  const allergens = normalizeAllergenList(input.allergens || []);
  const budget = Math.max(50, Math.round(Number(input.budget ?? 500)));
  const userId = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  const email = input.email ? input.email.trim().toLowerCase() : null;
  const passwordHash = input.password ? hashPassword(input.password) : null;
  const name = (input.name || (input.isEval ? `Eval User (${cityInfo.city})` : 'Twiggy User')).trim();
  const address = (input.address || cityInfo.defaultArea).trim();

  db.prepare(`
    INSERT INTO users (id, email, password_hash, name, address, city, lat, lng, diet, allergens_json, budget, is_eval, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    email,
    passwordHash,
    name,
    address,
    cityInfo.city,
    cityInfo.lat,
    cityInfo.lng,
    diet,
    JSON.stringify(allergens),
    budget,
    input.isEval ? 1 : 0,
    now
  );

  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as Record<string, unknown>;
  const user = rowToUser(row);
  const token = issueToken(user.id);
  return { user, token };
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim()) {
    return queryToken.trim();
  }
  return null;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Missing Authorization: Bearer <token> header.' });
    return;
  }
  const user = getUserByToken(token);
  if (!user) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Invalid or expired bearer token.' });
    return;
  }
  req.user = user;
  req.token = token;
  next();
}

export function publicUserDto(user: UserRow) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    address: user.address,
    city: user.city,
    lat: user.lat,
    lng: user.lng,
    diet: user.diet,
    allergens: user.allergens,
    budget: user.budget,
    created_at: user.created_at,
  };
}

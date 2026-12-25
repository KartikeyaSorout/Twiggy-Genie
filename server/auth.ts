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

export function issueToken(userId: string): string {
  const db = getDb();
  const token = `twg_${crypto.randomBytes(24).toString('hex')}`;
  const now = new Date();
  const expires = new Date(now.getTime() + 1000 * 60 * 60 * 24 * 30); // 30 days
  db.prepare(
    'INSERT INTO sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)'
  ).run(token, userId, now.toISOString(), expires.toISOString());
  return token;
}

export function getUserByToken(token: string): UserRow | null {
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token) as (Record<string, unknown> & { expires_at: string }) | undefined;

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    return null;
  }
  return rowToUser(row);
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

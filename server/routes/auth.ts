import { Router } from 'express';
import { z } from 'zod';
import {
  createUserAccount,
  issueToken,
  publicUserDto,
  requireAuth,
  verifyPassword,
  type AuthedRequest,
} from '../auth.js';
import { getDb, resolveCityInfo, rowToUser } from '../db.js';
import { normalizeAllergenList, normalizeDiet } from '../guardrails.js';

export const authRouter = Router();

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(4),
  name: z.string().min(1).max(80),
  address: z.string().min(3).max(200).optional(),
  city: z.string().default('Bengaluru'),
  diet: z.string().default('veg'),
  allergens: z.array(z.string()).default([]),
  budget: z.number().min(50).max(50000).default(500),
});

authRouter.post('/signup', (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(parsed.data.email.trim().toLowerCase());
  if (existing) {
    res.status(409).json({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' });
    return;
  }

  const { user, token } = createUserAccount(parsed.data);
  res.status(201).json({ token, user: publicUserDto(user) });
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT * FROM users WHERE email = ?')
    .get(parsed.data.email.trim().toLowerCase()) as Record<string, unknown> | undefined;

  if (!row || !row.password_hash || !verifyPassword(parsed.data.password, String(row.password_hash))) {
    res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    return;
  }

  const user = rowToUser(row);
  const token = issueToken(user.id);
  res.json({ token, user: publicUserDto(user) });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: publicUserDto(req.user!) });
});

const profileUpdateSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  address: z.string().min(3).max(200).optional(),
  city: z.string().optional(),
  diet: z.string().optional(),
  allergens: z.array(z.string()).optional(),
  budget: z.number().min(50).max(50000).optional(),
});

authRouter.patch('/profile', requireAuth, (req: AuthedRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    return;
  }

  const user = req.user!;
  const cityInfo = parsed.data.city ? resolveCityInfo(parsed.data.city) : null;
  const nextName = parsed.data.name?.trim() || user.name;
  const nextAddress = parsed.data.address?.trim() || user.address;
  const nextCity = cityInfo ? cityInfo.city : user.city;
  const nextLat = cityInfo ? cityInfo.lat : user.lat;
  const nextLng = cityInfo ? cityInfo.lng : user.lng;
  const nextDiet = parsed.data.diet ? normalizeDiet(parsed.data.diet) : user.diet;
  const nextAllergens = parsed.data.allergens
    ? normalizeAllergenList(parsed.data.allergens)
    : user.allergens;
  const nextBudget = parsed.data.budget ? Math.round(parsed.data.budget) : user.budget;

  const db = getDb();
  db.prepare(`
    UPDATE users
    SET name = ?, address = ?, city = ?, lat = ?, lng = ?, diet = ?, allergens_json = ?, budget = ?
    WHERE id = ?
  `).run(
    nextName,
    nextAddress,
    nextCity,
    nextLat,
    nextLng,
    nextDiet,
    JSON.stringify(nextAllergens),
    nextBudget,
    user.id
  );

  const updated = rowToUser(
    db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>
  );
  const refreshedToken = issueToken(updated.id);
  res.json({ token: refreshedToken, user: publicUserDto(updated) });
});

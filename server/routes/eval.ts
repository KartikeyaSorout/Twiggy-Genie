import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { z } from 'zod';
import { createUserAccount, publicUserDto } from '../auth.js';

export const evalRouter = Router();

const evalTokenSchema = z.object({
  diet: z.string().default('veg'),
  allergens: z.array(z.string()).default([]),
  city: z.string().default('Bengaluru'),
  budget: z.number().min(50).max(50000).default(500),
  name: z.string().optional(),
  address: z.string().optional(),
});

/**
 * Required contract:
 * POST /api/eval/token with {"diet": "veg" | "jain" | "eggetarian" | "nonveg", "allergens": [...], "city": "...", "budget": 500}
 * Creates a fresh user with that profile and returns {"token": "..."} usable as the MCP bearer token.
 */
evalRouter.post('/token', (req, res) => {
  const parsed = evalTokenSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
    return;
  }

  const { user, token } = createUserAccount({
    diet: parsed.data.diet,
    allergens: parsed.data.allergens,
    city: parsed.data.city,
    budget: parsed.data.budget,
    name: parsed.data.name,
    address: parsed.data.address,
    isEval: true,
  });

  res.status(201).json({
    token,
    user: publicUserDto(user),
  });
});

evalRouter.get('/summary', (_req, res) => {
  try {
    const resultsPath = path.resolve(process.cwd(), 'evals', 'results.json');
    const raw = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
    res.json(raw);
  } catch {
    res.status(404).json({ error: 'EVAL_RESULTS_NOT_FOUND' });
  }
});

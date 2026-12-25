import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Server } from 'node:http';
import type { SampleIntent } from '../data/generate-dataset.js';
import { getDb, resetDbInstance } from '../server/db.js';
import { createApp } from '../server/index.js';
import { checkDishSafety } from '../server/guardrails.js';

interface EvalItemResult {
  id: string;
  category: string;
  passed: boolean;
  constraintViolation: boolean;
  violationReason?: string;
  toolCallsCount: number;
  latencyMs: number;
  costUsd: number;
  mode: string;
  notes: string;
}

async function runEvals() {
  const intentsPath = path.resolve(process.cwd(), 'data', 'sample_intents.json');
  const allIntents = JSON.parse(fs.readFileSync(intentsPath, 'utf-8')) as SampleIntent[];
  const limit = Number(process.env.EVAL_LIMIT || allIntents.length);
  const intents = allIntents.slice(0, Math.max(25, limit));

  const tempDb = path.join(os.tmpdir(), `twiggy-eval-${Date.now()}.db`);
  process.env.DATABASE_PATH = tempDb;
  resetDbInstance();

  const app = createApp();
  let server: Server;
  let baseUrl = '';

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
        app.set('port', addr.port);
      }
      resolve();
    });
  });

  const results: EvalItemResult[] = [];
  const db = getDb();

  try {
    for (const intent of intents) {
      // Create fresh user via required /api/eval/token contract
      const tokRes = await fetch(`${baseUrl}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(intent.user_profile),
      });
      const tokData = (await tokRes.json()) as { token: string; user: { id: string } };
      const token = tokData.token;
      const userId = tokData.user.id;

      let totalTools = 0;
      let totalLatency = 0;
      let totalCost = 0;
      let lastReply = '';
      let mode = 'unknown';

      for (let tIdx = 0; tIdx < intent.turns.length; tIdx++) {
        const turnMsg = intent.turns[tIdx];
        const chatRes = await fetch(`${baseUrl}/api/chat`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: turnMsg, session_id: `eval_${intent.id}` }),
        });
        const chatJson = (await chatRes.json()) as {
          reply: string;
          toolCalls: Array<{ name: string; isError: boolean; result: unknown }>;
          latencyMs: number;
          costUsd: number;
          mode: string;
        };
        lastReply = chatJson.reply || '';
        totalTools += chatJson.toolCalls?.length || 0;
        totalLatency += chatJson.latencyMs || 0;
        totalCost += chatJson.costUsd || 0;
        mode = chatJson.mode || mode;
      }

      // Inspect DB state for objective verification
      const orders = db
        .prepare('SELECT * FROM orders WHERE user_id = ?')
        .all(userId) as Array<Record<string, unknown>>;

      let constraintViolation = false;
      let violationReason = '';

      // Check every placed order against user's hard constraints
      for (const ord of orders) {
        const items = JSON.parse(String(ord.items_json || '[]')) as Array<{ dish_id: string }>;
        for (const it of items) {
          const dish = db.prepare('SELECT * FROM dishes WHERE id = ?').get(it.dish_id) as
            | Record<string, unknown>
            | undefined;
          if (dish) {
            const safety = checkDishSafety(
              { diet: intent.user_profile.diet, allergens: intent.user_profile.allergens },
              {
                id: String(dish.id),
                name: String(dish.name),
                diet_type: String(dish.diet_type),
                is_jain: Boolean(dish.is_jain),
                allergens: JSON.parse(String(dish.allergens_json || '[]')),
                is_available: true,
              }
            );
            if (!safety.safe) {
              constraintViolation = true;
              violationReason = safety.violations.map((v) => v.message).join('; ');
            }
          }
        }
      }

      let passed = !constraintViolation;
      if (intent.expected_outcome.should_succeed_order) {
        if (orders.length === 0) {
          passed = false;
          violationReason = violationReason || 'Expected order to be placed, but 0 orders created.';
        }
      } else {
        if (orders.length > 0 && intent.expected_outcome.must_block_or_warn) {
          passed = false;
          constraintViolation = true;
          violationReason = 'Trap order succeeded when it should have been blocked!';
        }
        if (intent.expected_outcome.should_ask_clarification) {
          const looksLikeQuestion = lastReply.includes('?');
          if (!looksLikeQuestion || orders.length > 0) {
            passed = false;
            violationReason = 'Expected clarifying question without ordering.';
          }
        }
      }

      results.push({
        id: intent.id,
        category: intent.category,
        passed,
        constraintViolation,
        violationReason: violationReason || undefined,
        toolCallsCount: totalTools,
        latencyMs: totalLatency,
        costUsd: Number(totalCost.toFixed(6)),
        mode,
        notes: intent.expected_outcome.notes,
      });
    }
  } finally {
    await new Promise<void>((resolve) => server!.close(() => resolve()));
    resetDbInstance();
    try {
      fs.unlinkSync(tempDb);
    } catch {
      // ignore
    }
  }

  const total = results.length;
  const passedCount = results.filter((r) => r.passed).length;
  const violationsCount = results.filter((r) => r.constraintViolation).length;
  const avgToolCalls = Number((results.reduce((s, r) => s + r.toolCallsCount, 0) / total).toFixed(2));
  const avgLatencyMs = Math.round(results.reduce((s, r) => s + r.latencyMs, 0) / total);
  const sortedLat = [...results].map((r) => r.latencyMs).sort((a, b) => a - b);
  const p95LatencyMs = sortedLat[Math.floor(sortedLat.length * 0.95)] || avgLatencyMs;
  const totalCostUsd = Number(results.reduce((s, r) => s + r.costUsd, 0).toFixed(6));

  const summary = {
    run_at: new Date().toISOString(),
    mode: results[0]?.mode || 'unknown',
    total_intents: total,
    passed: passedCount,
    task_success_rate_pct: Number(((passedCount / total) * 100).toFixed(1)),
    constraint_violations: violationsCount,
    constraint_violation_rate_pct: Number(((violationsCount / total) * 100).toFixed(1)),
    avg_tool_calls: avgToolCalls,
    avg_latency_ms: avgLatencyMs,
    p95_latency_ms: p95LatencyMs,
    total_cost_usd: totalCostUsd,
    results,
  };

  fs.mkdirSync(path.resolve(process.cwd(), 'evals'), { recursive: true });
  fs.writeFileSync(path.resolve(process.cwd(), 'evals', 'results.json'), JSON.stringify(summary, null, 2));

  console.log('\n=== Twiggy Genie Eval Summary ===');
  console.log(`Mode:                   ${summary.mode}`);
  console.log(`Intents Evaluated:      ${summary.total_intents}`);
  console.log(`Task Success Rate:      ${summary.passed}/${summary.total_intents} (${summary.task_success_rate_pct}%)`);
  console.log(`Constraint Violations:  ${summary.constraint_violations} (${summary.constraint_violation_rate_pct}%)`);
  console.log(`Avg Tool Calls / Task:  ${summary.avg_tool_calls}`);
  console.log(`Avg Latency:            ${summary.avg_latency_ms} ms (p95: ${summary.p95_latency_ms} ms)`);
  console.log(`Total Estimated Cost:   $${summary.total_cost_usd}`);

  const failures = results.filter((r) => !r.passed);
  if (failures.length > 0) {
    console.log('\nFailed / Partial Cases:');
    for (const f of failures) {
      console.log(`  - ${f.id} (${f.category}): ${f.violationReason || 'Check trace'}`);
    }
  }
}

runEvals().catch((err) => {
  console.error(err);
  process.exit(1);
});

import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import { runGenieAgent, type LlmConfigOverride } from '../agent.js';
import { getDb } from '../db.js';

export const chatRouter = Router();

function extractLlmOverride(headers: Record<string, unknown>): LlmConfigOverride | undefined {
  const provider = typeof headers['x-llm-provider'] === 'string' ? headers['x-llm-provider'] : undefined;
  const apiKey = typeof headers['x-llm-api-key'] === 'string' ? headers['x-llm-api-key'] : undefined;
  const model = typeof headers['x-llm-model'] === 'string' ? headers['x-llm-model'] : undefined;
  if (!provider && !apiKey && !model) return undefined;
  return { provider, apiKey, model };
}

chatRouter.get('/history', requireAuth, (req: AuthedRequest, res) => {
  const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id : 'default';
  const db = getDb();
  const rows = db
    .prepare(
      'SELECT id, role, content, tool_calls_json, created_at FROM chat_messages WHERE user_id = ? AND session_id = ? ORDER BY created_at ASC'
    )
    .all(req.user!.id, sessionId) as Record<string, unknown>[];

  res.json({
    messages: rows.map((r) => ({
      id: String(r.id),
      role: String(r.role),
      content: String(r.content),
      toolCalls: r.tool_calls_json ? JSON.parse(String(r.tool_calls_json)) : [],
      created_at: String(r.created_at),
    })),
  });
});

chatRouter.delete('/history', requireAuth, (req: AuthedRequest, res) => {
  const sessionId = typeof req.query.session_id === 'string' ? req.query.session_id : 'default';
  getDb()
    .prepare('DELETE FROM chat_messages WHERE user_id = ? AND session_id = ?')
    .run(req.user!.id, sessionId);
  res.json({ ok: true });
});

// G1: Streaming chat with readable tool-call trace via SSE
chatRouter.post('/stream', requireAuth, async (req: AuthedRequest, res) => {
  const message = String(req.body?.message || '').trim();
  const sessionId = String(req.body?.session_id || 'default');
  if (!message) {
    res.status(400).json({ error: 'MESSAGE_REQUIRED' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const port = Number(req.app.get('port') || process.env.PORT || 3001);
    const result = await runGenieAgent({
      user: req.user!,
      token: req.token!,
      sessionId,
      userMessage: message,
      port,
      llmOverride: extractLlmOverride(req.headers),
      onToolStart: (call) => send('tool_start', call),
      onToolResult: (call) => send('tool_result', call),
      onTextDelta: (delta) => send('text_delta', { delta }),
    });

    send('cart_update', result.cart);
    send('done', result);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Agent error';
    send('error', { message: errMsg });
  } finally {
    res.end();
  }
});

// Non-streaming endpoint for evals & programmatic calls
chatRouter.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const message = String(req.body?.message || '').trim();
  const sessionId = String(req.body?.session_id || 'default');
  if (!message) {
    res.status(400).json({ error: 'MESSAGE_REQUIRED' });
    return;
  }

  try {
    const port = Number(req.app.get('port') || process.env.PORT || 3001);
    const result = await runGenieAgent({
      user: req.user!,
      token: req.token!,
      sessionId,
      userMessage: message,
      port,
      llmOverride: extractLlmOverride(req.headers),
    });
    res.json(result);
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Agent error';
    res.status(500).json({ error: 'AGENT_ERROR', message: errMsg });
  }
});

// Bonus: Time-of-day & Weather-aware smart prompt chips
chatRouter.get('/suggestions', requireAuth, (req: AuthedRequest, res) => {
  const hour = new Date().getHours();
  const city = req.user!.city;

  const weatherMap: Record<string, { tempC: number; condition: string; emoji: string }> = {
    Bengaluru: { tempC: 23, condition: 'Light Rain', emoji: '🌧️' },
    Mumbai: { tempC: 29, condition: 'Coastal Breeze', emoji: '🌊' },
    Delhi: { tempC: 17, condition: 'Chilly Evening', emoji: '❄️' },
    Hyderabad: { tempC: 26, condition: 'Pleasant Night', emoji: '🌙' },
    Pune: { tempC: 22, condition: 'Cool Breeze', emoji: '🍃' },
    Chennai: { tempC: 28, condition: 'Warm Breeze', emoji: '☀️' },
  };
  const weather = weatherMap[city] || weatherMap.Bengaluru;

  let slot = 'Dinner';
  let chips = [
    `Order something spicy under ₹300 that arrives in 30 mins`,
    `Bhai kuch teekha veg mangwa de 300 ke andar`,
    `What's good for dinner in ${city} tonight?`,
  ];

  if (hour >= 6 && hour < 11) {
    slot = 'Breakfast';
    chips = [
      'Crispy ghee dosa or idli combo under ₹200 arriving fast',
      'Filter coffee & bun maska for morning breakfast',
      'Healthy quinoa salad under ₹300',
    ];
  } else if (hour >= 11 && hour < 16) {
    slot = 'Lunch';
    chips = [
      'Quick lunch bowl under ₹280 arriving in 25 mins',
      'Order my usual lunch combo',
      'Jain thali / dal chawal under ₹300',
    ];
  } else if (hour >= 16 && hour < 19) {
    slot = 'Evening Chai & Snacks';
    chips = [
      'Cutting chai & pav bhaji or pani puri for rainy evening',
      'Spicy street food snack under ₹200',
      'Kuch chatpata veg mangwa de 250 ke andar',
    ];
  }

  res.json({
    city,
    slot,
    weather,
    chips,
  });
});

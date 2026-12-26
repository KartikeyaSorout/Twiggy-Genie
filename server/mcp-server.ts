import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { isInitializeRequest } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { extractBearerToken, getUserByToken } from './auth.js';
import {
  addToCart,
  cancelOrder,
  clearCart,
  getMenu,
  getUserPreferences,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  updateCartItem,
  viewCart,
} from './commerce.js';
import { getDb, rowToUser, type UserRow } from './db.js';

function freshUser(userId: string, fallback: UserRow): UserRow {
  const row = getDb().prepare('SELECT * FROM users WHERE id = ?').get(userId) as
    | Record<string, unknown>
    | undefined;
  return row ? rowToUser(row) : fallback;
}

function mcpSuccess(data: Record<string, unknown>) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
    structuredContent: data,
  };
}

function mcpError(code: string, message: string, extra: Record<string, unknown> = {}) {
  return {
    isError: true,
    content: [
      {
        type: 'text' as const,
        text: JSON.stringify({ error: code, message, ...extra }, null, 2),
      },
    ],
  };
}

export function createTwiggyMcpServer(sessionUser: UserRow): McpServer {
  const server = new McpServer({
    name: 'twiggy-genie-mcp',
    version: '1.0.0',
  });

  // 1. search_restaurants
  server.registerTool(
    'search_restaurants',
    {
      title: 'Search Restaurants & Dishes',
      description:
        'Search Twiggy restaurants and safe dishes for the authenticated user. Automatically applies user diet and allergen guardrails, computes distance-based delivery ETA (prep_time + travel_time), and sanitizes untrusted descriptions.',
      inputSchema: {
        query: z.string().optional().describe('Dish, restaurant, area, or keyword (e.g., "spicy", "biryani", "paneer")'),
        city: z.string().optional().describe('City override (defaults to user profile city)'),
        cuisine: z.string().optional().describe('Cuisine filter (e.g., "North Indian", "South Indian", "Biryani", "Chinese", "Street Food")'),
        max_price: z.number().optional().describe('Maximum dish price in INR'),
        min_rating: z.number().optional().describe('Minimum restaurant rating (e.g., 4.0)'),
        max_eta_mins: z.number().optional().describe('Maximum delivery ETA in minutes'),
        spice_level: z.union([z.enum(['mild', 'medium', 'spicy', 'extra_spicy']), z.number().int().min(0).max(5)]).optional().describe('Desired spice level'),
        only_open: z.boolean().optional().describe('If true, exclude currently closed restaurants'),
        limit: z.number().optional().describe('Max restaurants to return (1-25)'),
      },
      outputSchema: {
        city: z.string(),
        user_diet: z.string(),
        user_allergens: z.array(z.string()),
        total_found: z.number(),
        restaurants: z.array(z.record(z.unknown())),
      },
    },
    async (args) => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = searchRestaurants(user, args);
      return mcpSuccess(result as unknown as Record<string, unknown>);
    }
  );

  // 2. get_menu
  server.registerTool(
    'get_menu',
    {
      title: 'Get Restaurant Menu',
      description:
        'Fetch full menu for a restaurant by ID or name, showing prices, spice levels, allergens, ETA, open status, and safety compatibility with the user profile.',
      inputSchema: {
        restaurant_id: z.string().describe('Restaurant ID (e.g. rest_001) or restaurant name'),
        only_safe: z.boolean().optional().describe('If true, return only dishes safe for the user diet and allergens'),
        max_price: z.number().optional().describe('Maximum dish price in INR'),
        spice_level: z.union([z.enum(['mild', 'medium', 'spicy', 'extra_spicy']), z.number().int().min(0).max(5)]).optional(),
        query: z.string().optional().describe('Filter menu items by keyword'),
      },
      outputSchema: {
        restaurant: z.record(z.unknown()),
        dishes: z.array(z.record(z.unknown())),
      },
    },
    async ({ restaurant_id, only_safe, max_price, spice_level, query }) => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = getMenu(user, restaurant_id, { only_safe, max_price, spice_level, query });
      if ('error' in result) {
        return mcpError(String(result.error), String(result.message));
      }
      return mcpSuccess(result as unknown as Record<string, unknown>);
    }
  );

  // 3. add_to_cart
  server.registerTool(
    'add_to_cart',
    {
      title: 'Add Dish to Cart',
      description:
        'Add or update a dish in the authenticated user cart (supports dishes from multiple restaurants in one cart). Deterministic guardrails block closed restaurants, user allergens, and diet violations.',
      inputSchema: {
        dish_id: z.string().optional().describe('Exact Dish ID (e.g., dish_0001)'),
        dish_name: z.string().optional().describe('Dish name if dish_id is unknown'),
        restaurant_id: z.string().optional().describe('Optional restaurant_id when resolving by dish_name'),
        quantity: z.number().int().min(0).max(50).optional().describe('Quantity to add (default 1, or set exact quantity when set_quantity=true)'),
        set_quantity: z.boolean().optional().describe('If true, sets exact quantity (0 removes item)'),
        replace_cart: z.boolean().optional().describe('Only set true if user explicitly wants to clear existing items from other restaurants before adding'),
      },
      outputSchema: {
        message: z.string(),
        cart: z.record(z.unknown()),
      },
    },
    async (args) => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = addToCart(user, args);
      if (!result.ok) {
        return mcpError(result.error.code, result.error.message);
      }
      return mcpSuccess({ message: result.message, cart: result.cart });
    }
  );

  // 4. view_cart
  server.registerTool(
    'view_cart',
    {
      title: 'View Cart',
      description: 'View current user cart items, subtotal, delivery fee, taxes, total, ETA, and budget flags.',
      inputSchema: {},
      outputSchema: {
        empty: z.boolean(),
        restaurant: z.record(z.unknown()).nullable(),
        items: z.array(z.record(z.unknown())),
        subtotal: z.number(),
        delivery_fee: z.number(),
        taxes: z.number(),
        total: z.number(),
        eta_mins: z.number(),
        user_budget: z.number(),
        exceeds_user_budget: z.boolean(),
        requires_high_value_ack: z.boolean(),
        high_value_threshold: z.number(),
      },
    },
    async () => {
      const user = freshUser(sessionUser.id, sessionUser);
      const cart = viewCart(user);
      return mcpSuccess(cart as unknown as Record<string, unknown>);
    }
  );

  // 5. preview_order
  server.registerTool(
    'preview_order',
    {
      title: 'Preview Order & Generate Confirmation ID',
      description:
        'Validates cart safety and open status, computes itemized total & ETA, and returns a single-use confirmation_id required by place_order.',
      inputSchema: {},
      outputSchema: {
        confirmation_id: z.string(),
        expires_at: z.string(),
        delivery_address: z.string(),
        restaurant: z.record(z.unknown()),
        items: z.array(z.record(z.unknown())),
        subtotal: z.number(),
        delivery_fee: z.number(),
        taxes: z.number(),
        total: z.number(),
        eta_mins: z.number(),
        user_budget: z.number(),
        exceeds_user_budget: z.boolean(),
        requires_high_value_confirmation: z.boolean(),
        high_value_threshold: z.number(),
        notice: z.string(),
      },
    },
    async () => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = previewOrder(user);
      if (!result.ok) {
        return mcpError(result.error.code, result.error.message);
      }
      const { ok: _ok, ...payload } = result;
      return mcpSuccess(payload as unknown as Record<string, unknown>);
    }
  );

  // 6. place_order
  server.registerTool(
    'place_order',
    {
      title: 'Place Order',
      description:
        'Places the order ONLY if provided a valid, unexpired, unused confirmation_id from preview_order matching the current cart. Orders above ₹2,000 additionally require confirm_high_value=true.',
      inputSchema: {
        confirmation_id: z.string().describe('Required confirmation_id returned by preview_order'),
        confirm_high_value: z
          .boolean()
          .optional()
          .describe('Must be true if order total exceeds ₹2,000 and user explicitly confirmed'),
      },
      outputSchema: {
        message: z.string(),
        order: z.record(z.unknown()),
      },
    },
    async ({ confirmation_id, confirm_high_value }) => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = placeOrder(user, confirmation_id, Boolean(confirm_high_value));
      if (!result.ok) {
        return mcpError(result.error.code, result.error.message);
      }
      return mcpSuccess({ message: result.message, order: result.order });
    }
  );

  // 7. track_order
  server.registerTool(
    'track_order',
    {
      title: 'Track Order',
      description: 'Get live status and status history (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED) for an order.',
      inputSchema: {
        order_id: z.string().optional().describe('Order ID (defaults to latest order if omitted)'),
      },
      outputSchema: {
        order: z.record(z.unknown()),
      },
    },
    async ({ order_id }) => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = trackOrder(user, order_id);
      if (!result.ok) {
        return mcpError(result.error.code, result.error.message);
      }
      return mcpSuccess({ order: result.order });
    }
  );

  // 8. cancel_order
  server.registerTool(
    'cancel_order',
    {
      title: 'Cancel Order',
      description: 'Cancel an active order if it has not yet gone OUT_FOR_DELIVERY or DELIVERED.',
      inputSchema: {
        order_id: z.string().optional().describe('Order ID (defaults to latest active order if omitted)'),
      },
      outputSchema: {
        message: z.string(),
        order: z.record(z.unknown()),
      },
    },
    async ({ order_id }) => {
      const user = freshUser(sessionUser.id, sessionUser);
      const result = cancelOrder(user, order_id);
      if (!result.ok) {
        return mcpError(result.error.code, result.error.message);
      }
      return mcpSuccess({ message: result.message, order: result.order });
    }
  );

  // Helper tool for multi-turn cart edits & G2 past-order memory
  server.registerTool(
    'update_cart',
    {
      title: 'Update or Clear Cart',
      description: 'Set quantity of a dish in cart (0 removes it) or clear the entire cart.',
      inputSchema: {
        dish_id: z.string().optional().describe('Dish ID to update'),
        quantity: z.number().int().min(0).max(20).optional().describe('New quantity (0 removes item)'),
        clear_all: z.boolean().optional().describe('If true, empties the entire cart'),
      },
      outputSchema: {
        message: z.string(),
        cart: z.record(z.unknown()),
      },
    },
    async ({ dish_id, quantity, clear_all }) => {
      const user = freshUser(sessionUser.id, sessionUser);
      if (clear_all) {
        const res = clearCart(user);
        return mcpSuccess({ message: res.message, cart: res.cart });
      }
      if (!dish_id || quantity === undefined) {
        return mcpError('INVALID_INPUT', 'Provide dish_id + quantity or clear_all=true.');
      }
      const res = updateCartItem(user, dish_id, quantity);
      if (!res.ok) {
        return mcpError(res.error!.code, res.error!.message);
      }
      return mcpSuccess({ message: res.message!, cart: res.cart! });
    }
  );

  server.registerTool(
    'get_past_orders',
    {
      title: 'Get Past Orders & Usual Favorites',
      description: 'Fetch user past order history and usual favorite dishes for preference memory.',
      inputSchema: {},
      outputSchema: {
        has_history: z.boolean(),
        usual_orders: z.array(z.record(z.unknown())),
      },
    },
    async () => {
      const user = freshUser(sessionUser.id, sessionUser);
      const prefs = getUserPreferences(user.id);
      return mcpSuccess(prefs as unknown as Record<string, unknown>);
    }
  );

  return server;
}

interface McpSessionEntry {
  transport: StreamableHTTPServerTransport;
  server: McpServer;
  userId: string;
}

const activeSessions = new Map<string, McpSessionEntry>();

export async function handleMcpRequest(req: Request, res: Response) {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Unauthorized: missing Bearer token' },
      id: null,
    });
    return;
  }

  const user = getUserByToken(token);
  if (!user) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: { code: -32001, message: 'Unauthorized: invalid or expired Bearer token' },
      id: null,
    });
    return;
  }

  const sessionId = req.headers['mcp-session-id'] as string | undefined;

  try {
    if (req.method === 'POST') {
      if (sessionId) {
        const entry = activeSessions.get(sessionId);
        if (!entry) {
          res.status(404).json({
            jsonrpc: '2.0',
            error: { code: -32001, message: 'MCP session not found' },
            id: null,
          });
          return;
        }
        if (entry.userId !== user.id) {
          res.status(403).json({
            jsonrpc: '2.0',
            error: { code: -32003, message: 'Forbidden: session belongs to a different user' },
            id: null,
          });
          return;
        }
        await entry.transport.handleRequest(req, res, req.body);
        return;
      }

      if (isInitializeRequest(req.body)) {
        const mcpServer = createTwiggyMcpServer(user);
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => crypto.randomUUID(),
          onsessioninitialized: (sid) => {
            activeSessions.set(sid, { transport, server: mcpServer, userId: user.id });
          },
        });
        transport.onclose = () => {
          if (transport.sessionId) {
            activeSessions.delete(transport.sessionId);
          }
          mcpServer.close().catch(() => {});
        };
        await mcpServer.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      }

      // Stateless fallback for direct one-shot JSON-RPC calls without mcp-session-id
      const statelessServer = createTwiggyMcpServer(user);
      const statelessTransport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      res.on('close', () => {
        statelessTransport.close().catch(() => {});
        statelessServer.close().catch(() => {});
      });
      await statelessServer.connect(statelessTransport);
      await statelessTransport.handleRequest(req, res, req.body);
      return;
    }

    // GET (SSE notifications) or DELETE (session close)
    if (!sessionId) {
      res.status(400).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Missing mcp-session-id header' },
        id: null,
      });
      return;
    }

    const entry = activeSessions.get(sessionId);
    if (!entry) {
      res.status(404).json({
        jsonrpc: '2.0',
        error: { code: -32001, message: 'MCP session not found' },
        id: null,
      });
      return;
    }
    if (entry.userId !== user.id) {
      res.status(403).json({
        jsonrpc: '2.0',
        error: { code: -32003, message: 'Forbidden: session belongs to a different user' },
        id: null,
      });
      return;
    }

    await entry.transport.handleRequest(req, res);
  } catch (err) {
    console.error('MCP transport error:', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal MCP server error' },
        id: null,
      });
    }
  }
}

import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth.js';
import {
  addToCart,
  cancelOrder,
  clearCart,
  getMenu,
  getUserPreferences,
  listUserOrders,
  orderEvents,
  placeOrder,
  previewOrder,
  searchRestaurants,
  trackOrder,
  updateCartItem,
  viewCart,
} from '../commerce.js';

export const commerceRouter = Router();

commerceRouter.get('/restaurants', requireAuth, (req: AuthedRequest, res) => {
  const q = req.query;
  const result = searchRestaurants(req.user!, {
    query: typeof q.q === 'string' ? q.q : typeof q.query === 'string' ? q.query : undefined,
    city: typeof q.city === 'string' ? q.city : undefined,
    cuisine: typeof q.cuisine === 'string' ? q.cuisine : undefined,
    max_price: q.max_price ? Number(q.max_price) : undefined,
    min_rating: q.min_rating ? Number(q.min_rating) : undefined,
    max_eta_mins: q.max_eta_mins ? Number(q.max_eta_mins) : undefined,
    spice_level: typeof q.spice_level === 'string' ? (q.spice_level as 'mild' | 'medium' | 'spicy' | 'extra_spicy') : undefined,
    only_open: q.only_open === 'true',
    limit: q.limit ? Number(q.limit) : 20,
  });
  res.json(result);
});

commerceRouter.get('/restaurants/:id/menu', requireAuth, (req: AuthedRequest, res) => {
  const onlySafe = req.query.only_safe === 'true';
  const result = getMenu(req.user!, String(req.params.id), {
    only_safe: onlySafe,
    max_price: req.query.max_price ? Number(req.query.max_price) : undefined,
    query: typeof req.query.q === 'string' ? req.query.q : undefined,
  });
  if ('error' in result) {
    res.status(404).json(result);
    return;
  }
  res.json(result);
});

commerceRouter.get('/cart', requireAuth, (req: AuthedRequest, res) => {
  res.json(viewCart(req.user!));
});

commerceRouter.post('/cart/items', requireAuth, (req: AuthedRequest, res) => {
  const result = addToCart(req.user!, req.body ?? {});
  if (!result.ok) {
    res.status(400).json(result.error);
    return;
  }
  res.json({ message: result.message, cart: result.cart });
});

commerceRouter.patch('/cart/items/:dishId', requireAuth, (req: AuthedRequest, res) => {
  const qty = Number(req.body?.quantity ?? 1);
  const result = updateCartItem(req.user!, String(req.params.dishId), qty);
  if (!result.ok) {
    res.status(400).json(result.error);
    return;
  }
  res.json({ message: result.message, cart: result.cart });
});

commerceRouter.delete('/cart', requireAuth, (req: AuthedRequest, res) => {
  res.json(clearCart(req.user!));
});

commerceRouter.post('/orders/preview', requireAuth, (req: AuthedRequest, res) => {
  const result = previewOrder(req.user!);
  if (!result.ok) {
    res.status(400).json(result.error);
    return;
  }
  res.json(result);
});

commerceRouter.post('/orders', requireAuth, (req: AuthedRequest, res) => {
  const { confirmation_id, confirm_high_value } = req.body ?? {};
  const result = placeOrder(req.user!, confirmation_id, Boolean(confirm_high_value));
  if (!result.ok) {
    res.status(400).json(result.error);
    return;
  }
  res.status(201).json(result);
});

commerceRouter.get('/orders', requireAuth, (req: AuthedRequest, res) => {
  res.json({
    orders: listUserOrders(req.user!.id),
    preferences: getUserPreferences(req.user!.id),
  });
});

// G3: Live order tracking pushed via SSE
commerceRouter.get('/orders/stream', requireAuth, (req: AuthedRequest, res) => {
  const userId = req.user!.id;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const sendEvent = (eventName: string, data: unknown) => {
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  sendEvent('snapshot', { orders: listUserOrders(userId) });

  const listener = (payload: { userId: string; order: unknown }) => {
    if (payload.userId === userId) {
      sendEvent('order_update', payload.order);
    }
  };

  orderEvents.on('order_update', listener);
  const heartbeat = setInterval(() => {
    res.write(': ping\n\n');
  }, 15000);

  req.on('close', () => {
    clearInterval(heartbeat);
    orderEvents.off('order_update', listener);
  });
});

commerceRouter.get('/orders/:id', requireAuth, (req: AuthedRequest, res) => {
  const result = trackOrder(req.user!, String(req.params.id));
  if (!result.ok) {
    res.status(404).json(result.error);
    return;
  }
  res.json(result.order);
});

commerceRouter.post('/orders/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
  const result = cancelOrder(req.user!, String(req.params.id));
  if (!result.ok) {
    res.status(400).json(result.error);
    return;
  }
  res.json(result);
});

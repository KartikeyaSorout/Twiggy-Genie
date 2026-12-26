import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Clock, Flame, Plus, Star, X } from 'lucide-react';
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  type CartState,
  type ChatMessageItem,
  type OrderRecord,
  type UserProfile,
} from './api';
import { CartPanel } from './components/CartPanel';
import { ChatPanel } from './components/ChatPanel';
import { EvalsPage } from './components/EvalsPage';
import { ExplorerView } from './components/ExplorerView';
import { type MarqueeDish } from './components/FoodMarquee';
import { GroupOrderPage } from './components/GroupOrderPage';
import { HomeHero } from './components/HomeHero';
import { Navbar, type AppPage } from './components/Navbar';
import { PointerAura } from './components/PointerAura';
import { PreferencesPage } from './components/PreferencesPage';

export function App() {
  const groupMatch = window.location.pathname.match(/^\/group\/([A-Za-z0-9]+)/);
  if (groupMatch) {
    return <GroupOrderPage code={groupMatch[1]} />;
  }

  const [activePage, setActivePage] = useState<AppPage>('home');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<{ id: number; text: string } | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);
  const [selectedMarqueeDish, setSelectedMarqueeDish] = useState<MarqueeDish | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadWorkspace = useCallback(async () => {
    const [me, cartData, orderData, histData] = await Promise.all([
      apiFetch<{ user: UserProfile }>('/api/auth/me'),
      apiFetch<CartState>('/api/cart'),
      apiFetch<{ orders: OrderRecord[] }>('/api/orders'),
      apiFetch<{ messages: ChatMessageItem[] }>('/api/chat/history?session_id=default'),
    ]);
    setUser(me.user);
    setCart(cartData);
    setOrders(orderData.orders);
    setMessages(histData.messages);
  }, []);

  const ensureAuth = useCallback(async (): Promise<string | null> => {
    const existing = getStoredToken();
    if (existing) return existing;
    try {
      const data = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: 'demo@twiggy.in', password: 'twiggy123' }),
      });
      setStoredToken(data.token);
      setUser(data.user);
      await loadWorkspace().catch(() => {});
      return data.token;
    } catch {
      return null;
    }
  }, [loadWorkspace]);

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      loadWorkspace().catch(() => setStoredToken(null));
    }
  }, [loadWorkspace]);

  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;

    const es = new EventSource(`/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('snapshot', (e) => {
      const data = JSON.parse((e as MessageEvent).data) as { orders?: OrderRecord[] };
      if (data.orders) setOrders(data.orders);
    });
    es.addEventListener('order_update', (e) => {
      const updated = JSON.parse((e as MessageEvent).data) as OrderRecord;
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === updated.id);
        return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
      });
      setMessages((prev) => [
        ...prev,
        {
          id: `evt_${updated.id}_${updated.status}_${Date.now()}`,
          role: 'system_event',
          content: `Live Order Update: ${updated.restaurant_name} → ${updated.status.replace(/_/g, ' ')}`,
        },
      ]);
    });

    const poll = setInterval(() => {
      apiFetch<{ orders: OrderRecord[] }>('/api/orders')
        .then((d) => {
          setOrders((prev) => {
            const latestPrev = prev[0];
            const latestNext = d.orders[0];
            if (
              latestPrev &&
              latestNext &&
              latestPrev.id === latestNext.id &&
              latestPrev.status !== latestNext.status
            ) {
              setMessages((msgs) => [
                ...msgs,
                {
                  id: `evt_poll_${latestNext.id}_${latestNext.status}_${Date.now()}`,
                  role: 'system_event',
                  content: `Live Order Update: ${latestNext.restaurant_name} → ${latestNext.status.replace(/_/g, ' ')}`,
                },
              ]);
            }
            return d.orders;
          });
        })
        .catch(() => {});
    }, 5000);

    return () => {
      es.close();
      clearInterval(poll);
    };
  }, [user]);

  const handleHeroPrompt = (text: string) => {
    setActivePage('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setQueuedPrompt({ id: Date.now(), text });
  };

  const addDishByName = async (dish: MarqueeDish) => {
    setAddingId(dish.id);
    setBannerMsg(null);
    try {
      const tok = await ensureAuth();
      if (!tok) throw new Error('Please sign in under Diet & Allergies to add items.');
      const res = await apiFetch<{ message: string; cart: CartState }>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({
          dish_name: dish.name,
          quantity: 1,
          replace_cart: true,
        }),
      });
      setCart(res.cart);
      setBannerMsg({ type: 'ok', text: `${res.message} Open Cart to complete your order.` });
      setTimeout(() => setBannerMsg(null), 4000);
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : `Blocked ${dish.name} by active diet or allergen settings.`,
      });
      setTimeout(() => setBannerMsg(null), 5000);
    } finally {
      setAddingId(null);
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setCart(null);
    setOrders([]);
    setMessages([]);
  };

  const cartCount = cart?.items.reduce((acc, it) => acc + it.quantity, 0) || 0;

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] relative">
      <PointerAura />

      <Navbar
        user={user}
        activePage={activePage}
        cartCount={cartCount}
        onNavigate={setActivePage}
        onOpenCart={() => setMobileCartOpen(true)}
      />

      <AnimatePresence>
        {bannerMsg && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-20 right-4 z-50 max-w-md"
          >
            <div
              role="status"
              className={`editorial-card rounded-2xl px-4 py-3 text-xs font-semibold ${
                bannerMsg.type === 'ok'
                  ? 'bg-[var(--status-safe-bg)] text-[var(--status-safe)] border-[#BFD1C4]'
                  : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-rose-200'
              }`}
            >
              {bannerMsg.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dedicated Separate Pages per Navbar Option */}
      <main className="flex-1">
        <AnimatePresence mode="wait">
          {activePage === 'home' && (
            <motion.div
              key="page-home"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
            >
              <HomeHero
                latestOrder={orders[0]}
                onSubmitPrompt={handleHeroPrompt}
                onSelectDish={(dish) => setSelectedMarqueeDish(dish)}
                onQuickAdd={(dish) => void addDishByName(dish)}
                onViewFullMenu={() => {
                  setActivePage('explore');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onTrackLive={() => setMobileCartOpen(true)}
                onOpenPreferences={() => {
                  setActivePage('preferences');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                addingId={addingId}
              />
            </motion.div>
          )}

          {activePage === 'chat' && (
            <motion.div
              key="page-chat"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-5"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  <ChatPanel
                    user={user}
                    messages={messages}
                    setMessages={setMessages}
                    queuedPrompt={queuedPrompt}
                    onEnsureAuth={ensureAuth}
                    onCartUpdated={setCart}
                    onRefreshOrders={() =>
                      apiFetch<{ orders: OrderRecord[] }>('/api/orders')
                        .then((d) => setOrders(d.orders))
                        .catch(() => {})
                    }
                  />
                </div>
                <div className="lg:col-span-4 h-[calc(100vh-125px)] min-h-[560px] hidden lg:block">
                  <CartPanel
                    user={user}
                    cart={cart}
                    orders={orders}
                    onCartUpdated={setCart}
                    onOrderPlaced={(order) => setOrders((prev) => [order, ...prev])}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {activePage === 'explore' && (
            <motion.div
              key="page-explore"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6"
            >
              <ExplorerView user={user} onEnsureAuth={ensureAuth} onCartUpdated={setCart} />
            </motion.div>
          )}

          {activePage === 'preferences' && (
            <motion.div
              key="page-preferences"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-8"
            >
              <PreferencesPage
                user={user}
                onUpdated={(updated) => {
                  setUser(updated);
                  void loadWorkspace().catch(() => {});
                }}
                onLogout={handleLogout}
              />
            </motion.div>
          )}

          {activePage === 'evals' && (
            <motion.div
              key="page-evals"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22 }}
              className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6"
            >
              <EvalsPage />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Tempting Dish Preview Modal */}
      <AnimatePresence>
        {selectedMarqueeDish && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-[#112A1C]/50 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setSelectedMarqueeDish(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 8 }}
              transition={{ duration: 0.2 }}
              onClick={(e) => e.stopPropagation()}
              className="editorial-card rounded-3xl max-w-md w-full overflow-hidden bg-white"
            >
              <div className="relative h-56">
                <img
                  src={selectedMarqueeDish.image}
                  alt={selectedMarqueeDish.name}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => setSelectedMarqueeDish(null)}
                  aria-label="Close dish preview"
                  className="absolute top-3 right-3 p-2 rounded-full bg-white/95 text-[var(--text-primary)] hover:bg-white shadow-sm cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
                <span className="absolute bottom-3 left-3 px-2.5 py-1 rounded-full bg-white/95 text-xs font-bold text-[var(--text-primary)] flex items-center gap-1 shadow-xs">
                  <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> {selectedMarqueeDish.rating}
                </span>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <div className="text-xs font-semibold text-[var(--brand-accent)]">
                    {selectedMarqueeDish.restaurant} • {selectedMarqueeDish.city}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1">
                    <h3 className="font-display text-xl font-extrabold text-[var(--text-primary)]">
                      {selectedMarqueeDish.name}
                    </h3>
                    <span className="font-display text-lg font-extrabold text-[var(--text-primary)] tabular-nums">
                      ₹{selectedMarqueeDish.price}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                    {selectedMarqueeDish.temptingLine}
                  </p>
                </div>

                <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" /> {selectedMarqueeDish.etaMins} mins ETA
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[var(--brand-accent)]" /> {selectedMarqueeDish.spice}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)] font-semibold">
                    {selectedMarqueeDish.dietTag}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const d = selectedMarqueeDish;
                      setSelectedMarqueeDish(null);
                      handleHeroPrompt(`Order ${d.name} safely for me`);
                    }}
                    className="px-4 py-2.5 rounded-xl border border-[var(--border-strong)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] cursor-pointer"
                  >
                    Ask Genie About Dish
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const d = selectedMarqueeDish;
                      setSelectedMarqueeDish(null);
                      void addDishByName(d);
                    }}
                    className="btn-primary px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add to Safe Bag
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Slide-over Cart & Live Tracker Drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileCartOpen(false)}
              className="fixed inset-0 bg-[#112A1C]/45 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 w-full max-w-md h-full p-3 bg-[var(--bg-canvas)]"
            >
              <CartPanel
                user={user}
                cart={cart}
                orders={orders}
                onCartUpdated={setCart}
                onOrderPlaced={(order) => setOrders((prev) => [order, ...prev])}
                onCloseMobile={() => setMobileCartOpen(false)}
              />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
export default App;

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Receipt, ShieldCheck, Truck } from 'lucide-react';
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
import { ExplorerView } from './components/ExplorerView';
import { GroupOrderPage } from './components/GroupOrderPage';
import { HomeHero, type PopularOrderPreset } from './components/HomeHero';
import { Navbar } from './components/Navbar';
import { ProfileModal } from './components/ProfileModal';

const HINGLISH_EXAMPLES = [
  {
    title: 'Jain & Spice Filter',
    phrase: 'Bina pyaaz-lehsun Jain meal bhejo 350 ke andar',
    note: 'Enforces is_jain=true + budget cap',
  },
  {
    title: 'Fast Spicy Craving',
    phrase: 'Bhai kuch teekha veg mangwa de 300 ke andar, peanuts mat dalna',
    note: 'Applies spicy + ₹300 + 0 peanuts guardrail',
  },
  {
    title: 'Multi-Turn Edit',
    phrase: 'Ek aur kar de, aur bill preview dikha',
    note: 'Updates cart qty & calls preview_order',
  },
];

export function App() {
  const groupMatch = window.location.pathname.match(/^\/group\/([A-Za-z0-9]+)/);
  if (groupMatch) {
    return <GroupOrderPage code={groupMatch[1]} />;
  }

  const [user, setUser] = useState<UserProfile | null>(null);
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [queuedPrompt, setQueuedPrompt] = useState<{ id: number; text: string } | null>(null);
  const [addingPopularId, setAddingPopularId] = useState<string | null>(null);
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

  // Auto-authenticate demo session seamlessly so all visitors can try Genie immediately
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

  // G3: Live order tracking SSE + polling backup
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
          content: `🛵 Live Order Update (${updated.id}): ${updated.restaurant_name} → ${updated.status.replace(/_/g, ' ')}`,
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
                  content: `🛵 Live Order Update (${latestNext.id}): ${latestNext.restaurant_name} → ${latestNext.status.replace(/_/g, ' ')}`,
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

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleHeroPrompt = (text: string) => {
    scrollToSection('chat-assistant');
    setQueuedPrompt({ id: Date.now(), text });
  };

  const handleAddPopular = async (preset: PopularOrderPreset) => {
    setAddingPopularId(preset.id);
    setBannerMsg(null);
    try {
      const tok = await ensureAuth();
      if (!tok) throw new Error('Please log in via Profile to add items.');
      const res = await apiFetch<{ message: string; cart: CartState }>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ dish_name: preset.searchQuery, quantity: 1, replace_cart: true }),
      });
      setCart(res.cart);
      setBannerMsg({ type: 'ok', text: `${res.message} Open Cart to preview & confirm!` });
      setTimeout(() => setBannerMsg(null), 4000);
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Blocked by active diet/allergen guardrails!',
      });
      setTimeout(() => setBannerMsg(null), 5000);
    } finally {
      setAddingPopularId(null);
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
    <div className="min-h-screen flex flex-col bg-[#FAF6EE]">
      <Navbar
        user={user}
        cartCount={cartCount}
        onNavigateSection={scrollToSection}
        onOpenCart={() => setMobileCartOpen(true)}
        onOpenProfile={() => setShowProfile(true)}
        onOrderWithGenie={() => scrollToSection('chat-assistant')}
      />

      {/* Toast Feedback for Popular Order Guardrail / Cart Add */}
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
              className={`neo-card rounded-2xl px-4 py-3 text-xs font-bold ${
                bannerMsg.type === 'ok'
                  ? 'bg-[#DCF2E3] text-[#15623F]'
                  : 'bg-[#FDE8EC] text-[#B4233C]'
              }`}
            >
              {bannerMsg.text}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Hero + Chat Station 01 + Popular Genie Orders (Exact Mockup Match) */}
      <HomeHero
        latestOrder={orders[0]}
        onSubmitPrompt={handleHeroPrompt}
        onAddPopular={(p) => void handleAddPopular(p)}
        onViewFullMenu={() => scrollToSection('menu-explorer')}
        onTrackLive={() => setMobileCartOpen(true)}
        onOpenProtectionInfo={() => scrollToSection('how-it-works')}
        addingId={addingPopularId}
      />

      {/* 2. Live Genie Chat Assistant + Safe Bill & Order Tracker */}
      <section id="chat-assistant" className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-10 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-[#FEF3D4] border border-[#183024] text-[10px] font-extrabold uppercase tracking-wider text-[#183024] mb-2">
              LIVE STREAMING MCP AGENT
            </span>
            <h2 className="font-poster text-2xl sm:text-3xl text-[#183024] uppercase">
              Chat with Genie &amp; Inspect Every MCP Tool Call
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowProfile(true)}
            className="px-3.5 py-2 rounded-full bg-white border-[1.5px] border-[#183024] text-xs font-bold text-[#183024] hover:bg-[#FDF2D6] cursor-pointer"
          >
            Configure Diet, Allergens &amp; MCP Token →
          </button>
        </div>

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
          <div className="lg:col-span-4 h-[560px]">
            <CartPanel
              user={user}
              cart={cart}
              orders={orders}
              onCartUpdated={setCart}
              onOrderPlaced={(order) => setOrders((prev) => [order, ...prev])}
            />
          </div>
        </div>
      </section>

      {/* 3. How It Works & Hinglish Guide */}
      <section id="how-it-works" className="border-y-2 border-[#183024] bg-[#FDF4DC]/65 py-10">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 space-y-8">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                icon: MessageCircle,
                title: '1. Chat in English / Hinglish',
                desc: 'Speak or type naturally. Genie resolves ambiguous cravings with 1 crisp clarifying question.',
              },
              {
                icon: ShieldCheck,
                title: '2. Code-Enforced Guardrails',
                desc: 'Allergens, Jain/veg diets, closed outlets & prompt injections are blocked deterministically in server code.',
              },
              {
                icon: Receipt,
                title: '3. Verified Confirmation ID',
                desc: 'preview_order issues a single-use, cart-hash-bound confirmation_id. Orders > ₹2,000 require double approval.',
              },
              {
                icon: Truck,
                title: '4. Live SSE Order Tracking',
                desc: 'Watch orders advance PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED in real time.',
              },
            ].map((step) => (
              <div key={step.title} className="neo-card rounded-2xl p-4 space-y-2">
                <div className="w-9 h-9 rounded-xl bg-[#ECA92C] border-[1.5px] border-[#183024] flex items-center justify-center">
                  <step.icon className="w-4 h-4 text-[#183024]" />
                </div>
                <h3 className="font-display font-extrabold text-sm text-[#183024]">{step.title}</h3>
                <p className="text-xs text-[#3B5245] leading-relaxed font-medium">{step.desc}</p>
              </div>
            ))}
          </div>

          <div id="hinglish-guide" className="space-y-3">
            <h3 className="font-poster text-lg text-[#183024] uppercase">
              Hinglish Quick-Try Guide (Click Any to Run)
            </h3>
            <div className="grid md:grid-cols-3 gap-4">
              {HINGLISH_EXAMPLES.map((ex) => (
                <button
                  key={ex.title}
                  type="button"
                  onClick={() => handleHeroPrompt(ex.phrase)}
                  className="neo-card rounded-2xl p-4 text-left hover:bg-[#FDF2D6] transition cursor-pointer space-y-1.5"
                >
                  <div className="text-xs font-extrabold text-[#1E6B48] uppercase">{ex.title}</div>
                  <div className="text-sm font-bold text-[#183024]">“{ex.phrase}”</div>
                  <div className="text-[11px] text-[#617469] font-medium">{ex.note}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Full Menu Explorer (120 Restaurants & 3,000 Dishes) */}
      <section id="menu-explorer" className="max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-10">
        <ExplorerView user={user} onEnsureAuth={ensureAuth} onCartUpdated={setCart} />
      </section>

      {/* Slide-over Cart & Live Tracker Drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileCartOpen(false)}
              className="fixed inset-0 bg-[#183024]/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 w-full max-w-md h-full p-3 bg-[#FAF6EE]"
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

      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onUpdated={(updated) => {
            setUser(updated);
            void loadWorkspace().catch(() => {});
          }}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}
export default App;

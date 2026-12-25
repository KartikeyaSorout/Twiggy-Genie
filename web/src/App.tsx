import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
  type CartState,
  type ChatMessageItem,
  type OrderRecord,
  type UserProfile,
} from './api';
import { AuthModal } from './components/AuthModal';
import { CartPanel } from './components/CartPanel';
import { ChatPanel } from './components/ChatPanel';
import { ExplorerView } from './components/ExplorerView';
import { GroupOrderPage } from './components/GroupOrderPage';
import { Navbar, type WorkspaceTab } from './components/Navbar';
import { ProfileModal } from './components/ProfileModal';

export function App() {
  const groupMatch = window.location.pathname.match(/^\/group\/([A-Za-z0-9]+)/);
  if (groupMatch) {
    return <GroupOrderPage code={groupMatch[1]} />;
  }

  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('chat');
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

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

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    loadWorkspace()
      .catch(() => setStoredToken(null))
      .finally(() => setBooting(false));
  }, [loadWorkspace]);

  // G3: Live order tracking pushed into chat & tracker via SSE + serverless polling fallback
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

    // Polling backup for serverless environments where long-lived SSE connections recycle
    const poll = setInterval(() => {
      apiFetch<{ orders: OrderRecord[] }>('/api/orders')
        .then((d) => {
          setOrders((prev) => {
            const latestPrev = prev[0];
            const latestNext = d.orders[0];
            if (latestPrev && latestNext && latestPrev.id === latestNext.id && latestPrev.status !== latestNext.status) {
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

  const handleLogout = () => {
    setStoredToken(null);
    setUser(null);
    setCart(null);
    setOrders([]);
    setMessages([]);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col items-center justify-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[var(--brand-primary)] animate-pulse" />
        <p className="text-xs font-semibold text-[var(--text-muted)]">Loading Twiggy Genie...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthModal
        onSuccess={() => {
          loadWorkspace().catch(() => {});
        }}
      />
    );
  }

  const cartCount = cart?.items.reduce((acc, it) => acc + it.quantity, 0) || 0;

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[var(--bg-canvas)]">
      <Navbar
        user={user}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        cartCount={cartCount}
        onOpenMobileCart={() => setMobileCartOpen(true)}
        onOpenProfile={() => setShowProfile(true)}
        onLogout={handleLogout}
      />

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        <div className="lg:col-span-8 min-h-0">
          {activeTab === 'chat' ? (
            <ChatPanel
              user={user}
              messages={messages}
              setMessages={setMessages}
              onCartUpdated={setCart}
              onRefreshOrders={() =>
                apiFetch<{ orders: OrderRecord[] }>('/api/orders')
                  .then((d) => setOrders(d.orders))
                  .catch(() => {})
              }
            />
          ) : (
            <ExplorerView user={user} onCartUpdated={setCart} />
          )}
        </div>

        <div className="lg:col-span-4 min-h-0 hidden lg:block">
          <CartPanel
            user={user}
            cart={cart}
            orders={orders}
            onCartUpdated={setCart}
            onOrderPlaced={(order) => setOrders((prev) => [order, ...prev])}
          />
        </div>
      </main>

      {/* Mobile Slide-Over Cart & Tracker Drawer */}
      <AnimatePresence>
        {mobileCartOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileCartOpen(false)}
              className="fixed inset-0 bg-zinc-900/50 backdrop-blur-xs"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 300 }}
              className="relative z-10 w-full max-w-sm h-full bg-white shadow-2xl"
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
          onUpdated={(updated) => setUser(updated)}
        />
      )}
    </div>
  );
}
export default App;

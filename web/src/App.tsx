import { useCallback, useEffect, useState } from 'react';
import { Compass, LogOut, ShieldCheck, SlidersHorizontal, Sparkles } from 'lucide-react';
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
import { ExplorerModal } from './components/ExplorerModal';
import { GroupOrderPage } from './components/GroupOrderPage';
import { ProfileModal } from './components/ProfileModal';

export function App() {
  // Handle /group/:code shared group order route
  const groupMatch = window.location.pathname.match(/^\/group\/([A-Za-z0-9]+)/);
  if (groupMatch) {
    return <GroupOrderPage code={groupMatch[1]} />;
  }

  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [cart, setCart] = useState<CartState | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [showProfile, setShowProfile] = useState(false);
  const [showExplorer, setShowExplorer] = useState(false);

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

  // G3: Live order tracking pushed into chat & tracker via SSE
  useEffect(() => {
    const token = getStoredToken();
    if (!user || !token) return;

    const es = new EventSource(`/api/orders/stream?token=${encodeURIComponent(token)}`);
    es.addEventListener('snapshot', (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setOrders(data.orders || []);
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

    return () => es.close();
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
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Loading Twiggy Genie...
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

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-slate-50">
      {/* Top Navbar */}
      <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FC8019] to-[#E25822] text-white flex items-center justify-center shadow-xs">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-extrabold tracking-tight text-slate-900">Twiggy Genie</div>
            <div className="text-[11px] text-slate-500">
              {user.city} • {user.diet.toUpperCase()}
              {user.allergens.length > 0 ? ` • No ${user.allergens.join(', ')}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Guardrails Active
          </span>
          <button
            onClick={() => setShowExplorer(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <Compass className="w-3.5 h-3.5 text-[#FC8019]" /> Explorer
          </button>
          <button
            onClick={() => setShowProfile(true)}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Profile &amp; MCP
          </button>
          <button
            onClick={handleLogout}
            title="Log out"
            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        <div className="lg:col-span-8 min-h-0">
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

      {showProfile && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfile(false)}
          onUpdated={(updated) => setUser(updated)}
        />
      )}
      {showExplorer && (
        <ExplorerModal
          user={user}
          onClose={() => setShowExplorer(false)}
          onCartUpdated={(c) => setCart(c)}
        />
      )}
    </div>
  );
}
export default App;

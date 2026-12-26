import { useEffect, useState } from 'react';
import { ArrowLeft, Plus, ShoppingBag, Users } from 'lucide-react';
import { apiFetch, getStoredToken } from '../api';

interface GroupData {
  id: string;
  share_code: string;
  title: string;
  host_name: string;
  restaurant: { id: string; name: string; area: string; city: string; is_open: boolean } | null;
  items: Array<{
    id: string;
    guest_name: string;
    dish_id: string;
    dish_name: string;
    quantity: number;
    price: number;
    line_total: number;
    diet_type: string;
  }>;
  menu: Array<{
    id: string;
    name: string;
    description: string;
    price: number;
    diet_type: string;
    spice_level: string;
    allergens: string[];
  }>;
}

export function GroupOrderPage({ code }: { code: string }) {
  const [group, setGroup] = useState<GroupData | null>(null);
  const [guestName, setGuestName] = useState('Friend');
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const es = new EventSource(`/api/groups/${code}/stream`);
    es.addEventListener('group_update', (e) => {
      setGroup(JSON.parse((e as MessageEvent).data));
    });
    es.onerror = () => {
      apiFetch<GroupData>(`/api/groups/${code}`)
        .then(setGroup)
        .catch((err) => setError(err instanceof Error ? err.message : 'Group not found'));
    };
    return () => es.close();
  }, [code]);

  const addDish = async (dishId: string) => {
    const res = await fetch(`/api/groups/${code}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_name: guestName || 'Friend', dish_id: dishId, quantity: 1 }),
    });
    if (res.ok) {
      setGroup(await res.json());
      setStatusMsg('Added to shared group cart!');
      setTimeout(() => setStatusMsg(''), 2000);
    }
  };

  const importToHostCart = async () => {
    try {
      const data = await apiFetch<{ added: string[]; blocked: Array<{ dish: string; reason: string }> }>(
        `/api/groups/${code}/import-to-cart`,
        { method: 'POST' }
      );
      setStatusMsg(
        `Imported ${data.added.length} item(s) to your cart.${
          data.blocked.length ? ` Blocked ${data.blocked.length} unsafe item(s).` : ''
        }`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import');
    }
  };

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md">
          <p className="text-rose-600 font-semibold mb-4">{error}</p>
          <a href="/" className="text-sm font-semibold text-[#FC8019] underline">
            Back to Twiggy Genie
          </a>
        </div>
      </div>
    );
  }

  if (!group) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading group order...</div>;
  }

  const total = group.items.reduce((acc, it) => acc + it.line_total, 0);

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <a href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 mb-2">
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Genie
            </a>
            <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-[#FC8019]" /> {group.title}
            </h1>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Restaurant: <strong>{group.restaurant?.name}</strong> ({group.restaurant?.area}) • Share Code:{' '}
              <span className="font-semibold text-[var(--brand-primary)]">{group.share_code}</span>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder="Your name"
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs w-36"
            />
            {getStoredToken() && (
              <button
                onClick={importToHostCart}
                className="px-4 py-2 rounded-xl bg-[#FC8019] text-white text-xs font-semibold hover:bg-[#e56e0c]"
              >
                Import Group Items to Checkout
              </button>
            )}
          </div>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
            {statusMsg}
          </div>
        )}

        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-7 bg-white rounded-2xl p-5 border border-slate-200 space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Menu — Pick your dishes</h2>
            <div className="space-y-2.5 max-h-[60vh] overflow-y-auto pr-1">
              {group.menu.map((d) => (
                <div key={d.id} className="p-3 rounded-xl border border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{d.name}</div>
                    <div className="text-xs text-slate-500">{d.description}</div>
                    <div className="text-xs font-bold text-slate-800 mt-1">₹{d.price} • {d.spice_level}</div>
                  </div>
                  <button
                    onClick={() => addDish(d.id)}
                    className="px-3 py-1.5 rounded-lg bg-orange-50 text-[#FC8019] hover:bg-[#FC8019] hover:text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="md:col-span-5 bg-white rounded-2xl p-5 border border-slate-200 h-fit">
            <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2 mb-4">
              <ShoppingBag className="w-4 h-4 text-[#FC8019]" /> Shared Group Bag (₹{total})
            </h2>
            {group.items.length === 0 ? (
              <p className="text-xs text-slate-400">No items added yet. Share this URL with friends!</p>
            ) : (
              <div className="space-y-2.5">
                {group.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between text-xs border-b border-slate-50 pb-2">
                    <div>
                      <div className="font-semibold text-slate-800">{it.quantity}x {it.dish_name}</div>
                      <div className="text-[11px] text-slate-500">Added by {it.guest_name}</div>
                    </div>
                    <div className="font-bold text-slate-800">₹{it.line_total}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

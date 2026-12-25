import { useEffect, useState } from 'react';
import { Clock, Lock, Plus, Search, ShieldAlert, Star, X } from 'lucide-react';
import { apiFetch, type CartState, type UserProfile } from '../api';

interface ExplorerModalProps {
  user: UserProfile;
  onClose: () => void;
  onCartUpdated: (cart: CartState) => void;
}

interface RestaurantSummary {
  id: string;
  name: string;
  city: string;
  area: string;
  cuisines: string[];
  rating: number;
  eta_mins: number;
  is_open: boolean;
  is_pure_veg: boolean;
  has_jain_menu: boolean;
  description: string;
  untrusted_content_sanitized: boolean;
}

interface DishItem {
  id: string;
  name: string;
  description: string;
  price: number;
  diet_type: string;
  is_jain: boolean;
  spice_level: string;
  allergens: string[];
  eta_mins: number;
  safe_for_user: boolean;
  safety_blocks: Array<{ code: string; message: string }>;
}

export function ExplorerModal({ user, onClose, onCartUpdated }: ExplorerModalProps) {
  const [city, setCity] = useState(user.city);
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [selectedRest, setSelectedRest] = useState<RestaurantSummary | null>(null);
  const [menu, setMenu] = useState<DishItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ city, limit: '25' });
    if (query.trim()) params.set('q', query.trim());
    apiFetch<{ restaurants: RestaurantSummary[] }>(`/api/restaurants?${params.toString()}`)
      .then((d) => setRestaurants(d.restaurants))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [city, query]);

  const openMenu = async (r: RestaurantSummary) => {
    setSelectedRest(r);
    setToast(null);
    const data = await apiFetch<{ restaurant: RestaurantSummary; dishes: DishItem[] }>(
      `/api/restaurants/${r.id}/menu`
    );
    setMenu(data.dishes);
  };

  const handleAdd = async (dishId: string) => {
    setToast(null);
    try {
      const data = await apiFetch<{ message: string; cart: CartState }>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ dish_id: dishId, quantity: 1, replace_cart: true }),
      });
      onCartUpdated(data.cart);
      setToast({ type: 'ok', text: data.message });
    } catch (err) {
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Blocked by guardrail' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-5xl w-full h-[85vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Twiggy Explorer (120 Restaurants • 3,000 Dishes)</h2>
            <p className="text-xs text-slate-500">
              Guardrails active: {user.diet.toUpperCase()} • Allergens blocked: {user.allergens.join(', ') || 'None'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setSelectedRest(null);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium"
            >
              {['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search dish or outlet..."
                className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs w-48"
              />
            </div>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 grid md:grid-cols-12 min-h-0">
          {/* Restaurant List */}
          <div className="md:col-span-5 border-r border-slate-100 overflow-y-auto p-4 space-y-2.5 scrollbar-thin">
            {loading && <div className="text-xs text-slate-400 p-4">Searching {city}...</div>}
            {restaurants.map((r) => (
              <button
                key={r.id}
                onClick={() => openMenu(r)}
                className={`w-full text-left p-3.5 rounded-xl border transition ${
                  selectedRest?.id === r.id
                    ? 'border-[#FC8019] bg-orange-50/50'
                    : 'border-slate-100 hover:border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-semibold text-sm text-slate-900">{r.name}</div>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                    <Star className="w-3 h-3 fill-emerald-600 text-emerald-600" /> {r.rating}
                  </span>
                </div>
                <div className="text-xs text-slate-500 mt-0.5">
                  {r.area} • {r.cuisines.slice(0, 2).join(', ')}
                </div>
                <div className="flex items-center gap-2 mt-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-slate-600">
                    <Clock className="w-3 h-3" /> {r.eta_mins} mins
                  </span>
                  {!r.is_open && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">
                      <Lock className="w-3 h-3" /> Closed
                    </span>
                  )}
                  {r.untrusted_content_sanitized && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold">
                      <ShieldAlert className="w-3 h-3" /> Injection Neutralized
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {/* Menu View */}
          <div className="md:col-span-7 overflow-y-auto p-5 scrollbar-thin">
            {!selectedRest ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                Select a restaurant on the left to inspect its menu &amp; guardrail tags.
              </div>
            ) : (
              <div>
                <div className="mb-4 pb-3 border-b border-slate-100">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-slate-900">{selectedRest.name}</h3>
                    {!selectedRest.is_open && (
                      <span className="px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 text-xs font-bold">
                        CLOSED — Orders Blocked
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{selectedRest.description}</p>
                  {toast && (
                    <div
                      className={`mt-3 p-2.5 rounded-xl text-xs font-medium ${
                        toast.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {toast.text}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5">
                  {menu.map((d) => (
                    <div
                      key={d.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        d.safe_for_user ? 'border-slate-200 bg-white' : 'border-rose-100 bg-rose-50/40'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full ${
                              d.diet_type === 'veg'
                                ? 'bg-emerald-600'
                                : d.diet_type === 'eggetarian'
                                  ? 'bg-amber-500'
                                  : 'bg-rose-600'
                            }`}
                          />
                          <span className="font-semibold text-sm text-slate-900">{d.name}</span>
                          {d.is_jain && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              JAIN
                            </span>
                          )}
                          <span className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {d.spice_level}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{d.description}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-500">
                          <span className="font-bold text-slate-800">₹{d.price}</span>
                          <span>ETA {d.eta_mins}m</span>
                          {d.allergens.length > 0 && (
                            <span className="text-amber-700">Allergens: {d.allergens.join(', ')}</span>
                          )}
                        </div>
                        {!d.safe_for_user && d.safety_blocks[0] && (
                          <div className="mt-1.5 text-[11px] font-semibold text-rose-700">
                            ⛔ {d.safety_blocks[0].message}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => handleAdd(d.id)}
                        className="shrink-0 px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-[#FC8019] hover:text-white text-[#FC8019] text-xs font-bold flex items-center gap-1 transition"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

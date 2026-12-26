import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, FilterX, Lock, Plus, Search, ShieldAlert, ShieldCheck, Star } from 'lucide-react';
import { apiFetch, getStoredToken, type CartState, type DishItem, type RestaurantSummary, type UserProfile } from '../api';

interface ExplorerViewProps {
  user: UserProfile | null;
  onEnsureAuth: () => Promise<string | null>;
  onCartUpdated: (cart: CartState) => void;
}

const CITIES = ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Pune', 'Chennai'];
const CUISINES = [
  'All Cuisines',
  'North Indian',
  'South Indian',
  'Biryani',
  'Mughlai',
  'Chinese',
  'Thai',
  'Italian',
  'Street Food',
  'Coastal',
  'Healthy & Salads',
  'Desserts',
];

export function getDishPhoto(name: string, cuisine: string): string {
  const n = `${name} ${cuisine}`.toLowerCase();
  if (n.includes('biryani') || n.includes('pulao') || n.includes('rice')) return '/food/biryani.jpg';
  if (n.includes('dosa') || n.includes('idli') || n.includes('south')) return '/food/masala-dosa.jpg';
  if (n.includes('pav') || n.includes('puri') || n.includes('misal') || n.includes('street')) return '/food/pav-bhaji.jpg';
  if (n.includes('chole') || n.includes('chana') || n.includes('dal') || n.includes('rajma')) return '/food/chole-bhature.jpg';
  if (n.includes('chicken') || n.includes('mutton') || n.includes('prawn') || n.includes('fish') || n.includes('salad')) {
    return '/food/tandoori-chicken.jpg';
  }
  if (n.includes('lassi') || n.includes('coffee') || n.includes('chai') || n.includes('kulfi') || n.includes('cake') || n.includes('jamun')) {
    return '/food/mango-lassi.jpg';
  }
  if (n.includes('butter') || n.includes('makhani') || n.includes('kofta')) return '/food/paneer-curry-naan.jpg';
  return '/food/paneer-tikka.jpg';
}

export function ExplorerView({ user, onEnsureAuth, onCartUpdated }: ExplorerViewProps) {
  const [city, setCity] = useState(user?.city || 'Bengaluru');
  const [cuisine, setCuisine] = useState('All Cuisines');
  const [spice, setSpice] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [maxPrice, setMaxPrice] = useState<string>('');
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<RestaurantSummary[]>([]);
  const [selectedRest, setSelectedRest] = useState<RestaurantSummary | null>(null);
  const [menu, setMenu] = useState<DishItem[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMenu, setLoadingMenu] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingList(true);

    (async () => {
      const tok = getStoredToken() || (await onEnsureAuth());
      if (!tok || !active) {
        if (active) setLoadingList(false);
        return;
      }
      const params = new URLSearchParams({ city, limit: '20' });
      if (query.trim()) params.set('q', query.trim());
      if (cuisine !== 'All Cuisines') params.set('cuisine', cuisine);
      if (spice) params.set('spice_level', spice);
      if (onlyOpen) params.set('only_open', 'true');
      if (maxPrice) params.set('max_price', maxPrice);

      const d = await apiFetch<{ restaurants: RestaurantSummary[] }>(`/api/restaurants?${params.toString()}`);
      if (active) setRestaurants(d.restaurants);
    })()
      .catch(() => {
        if (active) setRestaurants([]);
      })
      .finally(() => {
        if (active) setLoadingList(false);
      });

    return () => {
      active = false;
    };
  }, [city, cuisine, spice, onlyOpen, maxPrice, query, onEnsureAuth]);

  const openMenu = async (r: RestaurantSummary) => {
    setSelectedRest(r);
    setToast(null);
    setLoadingMenu(true);
    try {
      const data = await apiFetch<{ restaurant: RestaurantSummary; dishes: DishItem[] }>(
        `/api/restaurants/${r.id}/menu`
      );
      setMenu(data.dishes);
    } finally {
      setLoadingMenu(false);
    }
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

  const resetFilters = () => {
    setCity(user?.city || 'Bengaluru');
    setCuisine('All Cuisines');
    setSpice('');
    setOnlyOpen(false);
    setMaxPrice('');
    setQuery('');
  };

  return (
    <div className="neo-card rounded-3xl overflow-hidden bg-white">
      {/* Filter Header */}
      <div className="px-5 py-4 bg-[#FDF4DC] border-b-2 border-[#183024] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-poster text-lg text-[#183024] uppercase">
              Full Menu Explorer (120 Outlets • 3,000 Dishes)
            </h2>
            <p className="text-xs text-[#3B5245] font-medium">
              Diet Lock: <strong className="text-[#183024]">{(user?.diet || 'veg').toUpperCase()}</strong> • Blocked Allergens:{' '}
              <strong className="text-[#183024]">{user?.allergens.join(', ') || 'peanuts'}</strong>
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[#617469] absolute left-3 top-2.5" />
            <input
              aria-label="Search dish or outlet"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dish, area, or outlet..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border-[1.5px] border-[#183024] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[#ECA92C]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by city"
            value={city}
            onChange={(e) => {
              setCity(e.target.value);
              setSelectedRest(null);
            }}
            className="px-3 py-1.5 rounded-xl border-[1.5px] border-[#183024] text-xs font-semibold bg-white"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by cuisine"
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="px-3 py-1.5 rounded-xl border-[1.5px] border-[#183024] text-xs font-semibold bg-white"
          >
            {CUISINES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by spice level"
            value={spice}
            onChange={(e) => setSpice(e.target.value)}
            className="px-3 py-1.5 rounded-xl border-[1.5px] border-[#183024] text-xs font-semibold bg-white"
          >
            <option value="">Any Spice</option>
            <option value="mild">Mild</option>
            <option value="medium">Medium</option>
            <option value="spicy">Spicy</option>
            <option value="extra_spicy">Extra Spicy</option>
          </select>

          <select
            aria-label="Filter by maximum price"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="px-3 py-1.5 rounded-xl border-[1.5px] border-[#183024] text-xs font-semibold bg-white"
          >
            <option value="">Any Price</option>
            <option value="200">Under ₹200</option>
            <option value="300">Under ₹300</option>
            <option value="500">Under ₹500</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyOpen((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border-[1.5px] border-[#183024] transition cursor-pointer ${
              onlyOpen ? 'bg-[#1E6B48] text-white' : 'bg-white text-[#183024]'
            }`}
          >
            {onlyOpen ? '✓ Open Only' : 'Include Closed'}
          </button>
        </div>
      </div>

      {/* Split Explorer Body */}
      <div className="grid md:grid-cols-12 h-[540px]">
        <div className="md:col-span-5 border-r-2 border-[#183024] overflow-y-auto p-4 space-y-2.5 bg-[#FAF6EE]/60 scrollbar-thin">
          {loadingList ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 rounded-2xl bg-white border border-[#183024]/20 animate-pulse space-y-2">
                <div className="h-4 bg-[#E6DFCF] rounded w-2/3" />
                <div className="h-3 bg-[#F3ECDD] rounded w-1/2" />
              </div>
            ))
          ) : restaurants.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border-[1.5px] border-[#183024] space-y-3">
              <FilterX className="w-8 h-8 text-[#617469] mx-auto" />
              <div className="text-sm font-bold text-[#183024]">No matching outlets found</div>
              <button
                type="button"
                onClick={resetFilters}
                className="neo-btn-gold px-4 py-2 rounded-xl text-xs font-bold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            restaurants.map((r) => (
              <motion.button
                key={r.id}
                type="button"
                whileHover={{ y: -1 }}
                onClick={() => void openMenu(r)}
                className={`w-full text-left p-3.5 rounded-2xl border-[1.5px] border-[#183024] transition cursor-pointer ${
                  selectedRest?.id === r.id
                    ? 'bg-[#FDF2D6] shadow-[0_2px_0_#183024]'
                    : 'bg-white hover:bg-[#FAF6EE]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display font-extrabold text-sm text-[#183024]">{r.name}</div>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#DCF2E3] border border-[#183024]/30 text-[#15623F] text-[11px] font-bold tabular-nums shrink-0">
                    <Star className="w-3 h-3 fill-[#15623F] text-[#15623F]" /> {r.rating}
                  </span>
                </div>
                <div className="text-xs text-[#3B5245] mt-0.5 font-medium">
                  {r.area} • {r.cuisines.slice(0, 2).join(', ')}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-[#183024] font-semibold tabular-nums">
                    <Clock className="w-3 h-3" /> {r.eta_mins}m
                  </span>
                  <span className="text-[#617469] tabular-nums">• {r.matching_safe_dishes_count} safe dishes</span>
                  {!r.is_open && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDE8EC] border border-[#B4233C]/40 text-[#B4233C] font-bold">
                      <Lock className="w-3 h-3" /> Closed
                    </span>
                  )}
                  {r.untrusted_content_sanitized && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FEF3D4] border border-[#183024]/30 text-[#9A5B0C] font-bold">
                      <ShieldAlert className="w-3 h-3" /> Injection Neutralized
                    </span>
                  )}
                </div>
              </motion.button>
            ))
          )}
        </div>

        <div className="md:col-span-7 overflow-y-auto p-5 bg-white scrollbar-thin">
          {!selectedRest ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <ShieldCheck className="w-10 h-10 text-[#1E6B48] mb-3" />
              <h3 className="font-display text-sm font-extrabold text-[#183024]">
                Select a Restaurant to Inspect Real Menus &amp; Guardrails
              </h3>
              <p className="text-xs text-[#617469] max-w-sm mt-1">
                Every dish shows real-time allergen &amp; dietary safety locks, distance-based ETA, and sanitized descriptions.
              </p>
            </div>
          ) : (
            <div>
              <div className="mb-4 pb-4 border-b border-[#E3DAC8]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold text-[#183024]">{selectedRest.name}</h3>
                  {!selectedRest.is_open ? (
                    <span className="px-2.5 py-1 rounded-full bg-[#FDE8EC] border border-[#B4233C] text-[#B4233C] text-xs font-bold">
                      CLOSED — Orders Blocked
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[#DCF2E3] border border-[#183024] text-[#15623F] text-xs font-bold">
                      OPEN • ETA {selectedRest.eta_mins}m
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#3B5245] mt-1">{selectedRest.description}</p>
                {toast && (
                  <div
                    role="status"
                    className={`mt-3 p-3 rounded-xl border text-xs font-bold ${
                      toast.type === 'ok'
                        ? 'bg-[#DCF2E3] border-[#183024] text-[#15623F]'
                        : 'bg-[#FDE8EC] border-[#B4233C] text-[#B4233C]'
                    }`}
                  >
                    {toast.text}
                  </div>
                )}
              </div>

              {loadingMenu ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-24 rounded-2xl bg-[#FAF6EE] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {menu.map((d) => (
                    <div
                      key={d.id}
                      className={`p-3.5 rounded-2xl border-[1.5px] flex items-center justify-between gap-3 ${
                        d.safe_for_user
                          ? 'border-[#183024] bg-white'
                          : 'border-[#B4233C]/50 bg-[#FDE8EC]/40'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={getDishPhoto(d.name, d.cuisine)}
                          alt={d.name}
                          className="w-14 h-14 rounded-xl border border-[#183024] object-cover shrink-0 bg-[#FAF6EE]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                d.diet_type === 'veg'
                                  ? 'bg-[#1E6B48]'
                                  : d.diet_type === 'eggetarian'
                                    ? 'bg-[#ECA92C]'
                                    : 'bg-[#B4233C]'
                              }`}
                            />
                            <span className="font-bold text-sm text-[#183024]">{d.name}</span>
                            {d.is_jain && (
                              <span className="px-1.5 py-0.5 rounded bg-[#DCF2E3] border border-[#183024]/30 text-[#15623F] text-[10px] font-bold">
                                JAIN
                              </span>
                            )}
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[#F3ECDD] text-[#183024] font-semibold">
                              {d.spice_level}
                            </span>
                          </div>
                          <p className="text-xs text-[#3B5245] mt-0.5">{d.description}</p>
                          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-[#617469]">
                            <span className="font-bold text-[#183024] tabular-nums">₹{d.price}</span>
                            <span className="tabular-nums">ETA {d.eta_mins}m</span>
                            {d.allergens.length > 0 && (
                              <span className="text-[#9A5B0C] font-semibold">
                                Allergens: {d.allergens.join(', ')}
                              </span>
                            )}
                          </div>
                          {!d.safe_for_user && d.safety_blocks[0] && (
                            <div className="mt-1.5 text-[11px] font-bold text-[#B4233C]">
                              ⛔ {d.safety_blocks[0].message}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleAdd(d.id)}
                        aria-label={`Add ${d.name} to cart`}
                        className="neo-btn-mint w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Clock,
  FilterX,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { apiFetch, type CartState, type DishItem, type RestaurantSummary, type UserProfile } from '../api';

interface ExplorerViewProps {
  user: UserProfile;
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

export function ExplorerView({ user, onCartUpdated }: ExplorerViewProps) {
  const [city, setCity] = useState(user.city);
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
    setLoadingList(true);
    const params = new URLSearchParams({ city, limit: '25' });
    if (query.trim()) params.set('q', query.trim());
    if (cuisine !== 'All Cuisines') params.set('cuisine', cuisine);
    if (spice) params.set('spice_level', spice);
    if (onlyOpen) params.set('only_open', 'true');
    if (maxPrice) params.set('max_price', maxPrice);

    apiFetch<{ restaurants: RestaurantSummary[] }>(`/api/restaurants?${params.toString()}`)
      .then((d) => setRestaurants(d.restaurants))
      .catch(() => setRestaurants([]))
      .finally(() => setLoadingList(false));
  }, [city, cuisine, spice, onlyOpen, maxPrice, query]);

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
    setCity(user.city);
    setCuisine('All Cuisines');
    setSpice('');
    setOnlyOpen(false);
    setMaxPrice('');
    setQuery('');
  };

  return (
    <section className="h-full flex flex-col bg-[var(--bg-canvas)] overflow-hidden">
      {/* Filter Toolbar */}
      <div className="px-5 py-4 bg-white border-b border-[var(--border-subtle)] space-y-3 shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-extrabold text-[var(--text-primary)]">
              Explore 120 Restaurants &amp; Guarded Menus
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Active Diet: <strong className="text-[var(--text-primary)]">{user.diet.toUpperCase()}</strong> • Allergens blocked:{' '}
              <strong className="text-[var(--text-primary)]">{user.allergens.join(', ') || 'None'}</strong>
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <input
              aria-label="Search dish or outlet"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dish, area, or outlet..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs bg-[var(--bg-canvas)] focus:outline-none focus:ring-2 focus:ring-[var(--brand-primary)]"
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
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium bg-white"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by cuisine"
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium bg-white"
          >
            {CUISINES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            aria-label="Filter by spice level"
            value={spice}
            onChange={(e) => setSpice(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium bg-white"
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
            className="px-3 py-1.5 rounded-xl border border-[var(--border-subtle)] text-xs font-medium bg-white"
          >
            <option value="">Any Price</option>
            <option value="200">Under ₹200</option>
            <option value="300">Under ₹300</option>
            <option value="500">Under ₹500</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlyOpen((v) => !v)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              onlyOpen
                ? 'bg-[var(--status-safe-bg)] border-emerald-300 text-[var(--status-safe)]'
                : 'bg-white border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {onlyOpen ? '✓ Open Only' : 'Include Closed'}
          </button>
        </div>
      </div>

      {/* Bento Grid + Menu Inspector Split */}
      <div className="flex-1 grid md:grid-cols-12 min-h-0">
        {/* Restaurant Cards */}
        <div className="md:col-span-5 border-r border-[var(--border-subtle)] overflow-y-auto p-4 space-y-2.5 scrollbar-thin">
          {loadingList ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-4 rounded-2xl bg-white border border-[var(--border-subtle)] animate-pulse space-y-2">
                <div className="h-4 bg-zinc-200 rounded w-2/3" />
                <div className="h-3 bg-zinc-100 rounded w-1/2" />
                <div className="h-3 bg-zinc-100 rounded w-1/3" />
              </div>
            ))
          ) : restaurants.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-[var(--border-subtle)] space-y-3">
              <FilterX className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">No matching outlets found</div>
              <p className="text-xs text-[var(--text-muted)]">
                Try relaxing your spice, price, or cuisine filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 rounded-xl bg-[var(--brand-primary)] text-white text-xs font-semibold cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            restaurants.map((r) => (
              <motion.button
                key={r.id}
                type="button"
                whileHover={{ y: -1 }}
                onClick={() => openMenu(r)}
                className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                  selectedRest?.id === r.id
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] shadow-xs'
                    : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)] bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="font-display font-bold text-sm text-[var(--text-primary)]">{r.name}</div>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-[11px] font-bold tabular-nums shrink-0">
                    <Star className="w-3 h-3 fill-emerald-700 text-emerald-700" /> {r.rating}
                  </span>
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {r.area} • {r.cuisines.slice(0, 2).join(', ')}
                </div>
                <div className="flex flex-wrap items-center gap-2 mt-2.5 text-[11px]">
                  <span className="inline-flex items-center gap-1 text-[var(--text-secondary)] tabular-nums">
                    <Clock className="w-3 h-3" /> {r.eta_mins} mins
                  </span>
                  <span className="text-[var(--text-muted)] tabular-nums">
                    • {r.matching_safe_dishes_count} safe dishes
                  </span>
                  {!r.is_open && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)] font-bold">
                      <Lock className="w-3 h-3" /> Closed
                    </span>
                  )}
                  {r.untrusted_content_sanitized && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-warn-bg)] text-[var(--status-warn)] font-bold">
                      <ShieldAlert className="w-3 h-3" /> Injection Neutralized
                    </span>
                  )}
                </div>
              </motion.button>
            ))
          )}
        </div>

        {/* Menu Inspector */}
        <div className="md:col-span-7 overflow-y-auto p-5 scrollbar-thin">
          {!selectedRest ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <ShieldCheck className="w-10 h-10 text-emerald-600/70 mb-3" />
              <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Select a Restaurant to Inspect Guardrails
              </h3>
              <p className="text-xs text-[var(--text-muted)] max-w-sm mt-1">
                Every dish shows real-time allergen &amp; dietary safety enforcement, distance-based ETA, and sanitized descriptions.
              </p>
            </div>
          ) : (
            <div>
              <div className="mb-4 pb-4 border-b border-[var(--border-subtle)] bg-white p-4 rounded-2xl border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-base font-extrabold text-[var(--text-primary)]">
                    {selectedRest.name}
                  </h3>
                  {!selectedRest.is_open ? (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-xs font-bold">
                      CLOSED — Orders Blocked
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-xs font-bold">
                      OPEN • ETA {selectedRest.eta_mins}m
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1.5">{selectedRest.description}</p>
                {toast && (
                  <div
                    role="status"
                    className={`mt-3 p-3 rounded-xl text-xs font-semibold ${
                      toast.type === 'ok'
                        ? 'bg-[var(--status-safe-bg)] text-[var(--status-safe)]'
                        : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                    }`}
                  >
                    {toast.text}
                  </div>
                )}
              </div>

              {loadingMenu ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-24 rounded-2xl bg-white border border-[var(--border-subtle)] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {menu.map((d) => (
                    <div
                      key={d.id}
                      className={`p-4 rounded-2xl border flex items-center justify-between gap-3 transition ${
                        d.safe_for_user
                          ? 'border-[var(--border-subtle)] bg-white hover:border-[var(--border-strong)]'
                          : 'border-rose-200 bg-[var(--status-danger-bg)]/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                              d.diet_type === 'veg'
                                ? 'bg-emerald-600'
                                : d.diet_type === 'eggetarian'
                                  ? 'bg-amber-500'
                                  : 'bg-rose-600'
                            }`}
                          />
                          <span className="font-semibold text-sm text-[var(--text-primary)]">{d.name}</span>
                          {d.is_jain && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              JAIN
                            </span>
                          )}
                          <span className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                            {d.spice_level}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-1">{d.description}</p>
                        <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[var(--text-muted)]">
                          <span className="font-bold text-[var(--text-primary)] tabular-nums">₹{d.price}</span>
                          <span className="tabular-nums">ETA {d.eta_mins}m</span>
                          {d.allergens.length > 0 && (
                            <span className="text-[var(--status-warn)] font-medium">
                              Allergens: {d.allergens.join(', ')}
                            </span>
                          )}
                        </div>
                        {!d.safe_for_user && d.safety_blocks[0] && (
                          <div className="mt-2 text-[11px] font-semibold text-[var(--status-danger)]">
                            ⛔ {d.safety_blocks[0].message}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleAdd(d.id)}
                        className="shrink-0 px-3.5 py-2 rounded-xl bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] hover:text-white text-[var(--brand-primary)] text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CakeSlice,
  ChefHat,
  Clock,
  FilterX,
  Fish,
  Flame,
  Leaf,
  Lock,
  Plus,
  Search,
  ShieldCheck,
  Soup,
  Star,
  Utensils,
} from 'lucide-react';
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
  'Chinese',
  'Street Food',
  'Seafood',
  'Healthy',
  'Desserts',
];

function AnimatedOutletEmblem({ cuisine, isOpen }: { cuisine: string; isOpen: boolean }) {
  const c = cuisine.toLowerCase();
  const Icon = c.includes('dessert')
    ? CakeSlice
    : c.includes('seafood')
      ? Fish
      : c.includes('healthy')
        ? Leaf
        : c.includes('chinese')
          ? Soup
          : c.includes('biryani') || c.includes('north')
            ? Flame
            : c.includes('south')
              ? Utensils
              : ChefHat;

  return (
    <motion.div
      animate={
        isOpen
          ? { y: [0, -2.5, 0], rotate: [0, -3, 3, 0] }
          : undefined
      }
      transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
      className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
        isOpen
          ? 'bg-[var(--brand-soft)] border-[#BFD1C4] text-[var(--brand-primary)]'
          : 'bg-stone-100 border-stone-200 text-stone-400'
      }`}
    >
      <Icon className="w-5 h-5" />
    </motion.div>
  );
}

export function getDishPhoto(name: string, cuisine: string): string {
  const n = `${name} ${cuisine}`.toLowerCase();
  if (n.includes('biryani') || n.includes('pulao') || n.includes('rice')) return '/food/paradise-biryani.jpg';
  if (n.includes('dosa')) return '/food/vidyarthi-dosa.jpg';
  if (n.includes('idli') || n.includes('vada') || n.includes('upma') || n.includes('south')) return '/food/idli-sambar.jpg';
  if (n.includes('noodle') || n.includes('manchurian') || n.includes('kung pao') || n.includes('chinese')) return '/food/hakka-noodles.jpg';
  if (n.includes('pav') || n.includes('chaat') || n.includes('puri') || n.includes('street')) return '/food/pav-bhaji.jpg';
  if (n.includes('chole') || n.includes('chana') || n.includes('dal') || n.includes('rajma')) return '/food/chole-bhature.jpg';
  if (n.includes('butter chicken') || n.includes('makhani') || n.includes('naan')) return '/food/butter-chicken-naan.jpg';
  if (n.includes('chicken') || n.includes('mutton') || n.includes('prawn') || n.includes('fish') || n.includes('healthy')) {
    return '/food/tandoori-chicken.jpg';
  }
  if (n.includes('gulab') || n.includes('jamun')) return '/food/gulab-jamun.jpg';
  if (n.includes('rasmalai') || n.includes('kheer') || n.includes('dessert')) return '/food/rasmalai.jpg';
  if (n.includes('lassi') || n.includes('coffee') || n.includes('chai')) return '/food/mango-lassi-glass.jpg';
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
      setToast({ type: 'err', text: err instanceof Error ? err.message : 'Blocked by diet or allergy lock' });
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
    <div className="editorial-card rounded-3xl overflow-hidden bg-white">
      <div className="px-5 py-4 bg-[var(--bg-canvas)] border-b border-[var(--border-subtle)] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl font-extrabold text-[var(--text-primary)]">
              Explore Outlets
            </h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Diet Preference: <strong className="text-[var(--text-primary)]">{(user?.diet || 'veg').toUpperCase()}</strong> • Avoiding:{' '}
              <strong className="text-[var(--text-primary)]">{user?.allergens.join(', ') || 'None'}</strong>
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-2.5" />
            <input
              aria-label="Search dish or restaurant"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search dish or restaurant..."
              className="w-full pl-8 pr-3 py-2 rounded-xl border border-[var(--border-subtle)] text-xs bg-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-accent)]/25"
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
                ? 'bg-[var(--brand-primary)] border-[var(--brand-primary)] text-white'
                : 'bg-white border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            {onlyOpen ? '✓ Open Only' : 'Include Closed'}
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-12 h-[calc(100vh-260px)] min-h-[480px]">
        <div className="md:col-span-5 border-r border-[var(--border-subtle)] overflow-y-auto p-4 space-y-2.5 bg-[#F7FAF7]/70 scrollbar-thin">
          {loadingList ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="p-4 rounded-2xl bg-white border border-[var(--border-subtle)] animate-pulse space-y-2">
                <div className="h-4 bg-[#D9E4DC] rounded w-2/3" />
                <div className="h-3 bg-[#EDF3EE] rounded w-1/2" />
              </div>
            ))
          ) : restaurants.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-2xl border border-[var(--border-subtle)] space-y-3">
              <FilterX className="w-8 h-8 text-[var(--text-muted)] mx-auto" />
              <div className="text-sm font-bold text-[var(--text-primary)]">No matching restaurants found</div>
              <button
                type="button"
                onClick={resetFilters}
                className="btn-primary px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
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
                className={`w-full text-left p-3.5 rounded-2xl border transition cursor-pointer flex items-start gap-3 ${
                  selectedRest?.id === r.id
                    ? 'border-[var(--brand-primary)] bg-[var(--brand-soft)] shadow-2xs'
                    : 'border-[var(--border-subtle)] bg-white hover:border-[var(--border-strong)]'
                }`}
              >
                <AnimatedOutletEmblem cuisine={r.cuisines[0] || ''} isOpen={r.is_open} />

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-display font-bold text-sm text-[var(--text-primary)] truncate">{r.name}</div>
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-[11px] font-bold tabular-nums shrink-0">
                      <Star className="w-3 h-3 fill-[#164429] text-[#164429]" /> {r.rating}
                    </span>
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                    {r.city} • {r.cuisines.join(', ')}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-2 text-[11px]">
                    <span className="inline-flex items-center gap-1 text-[var(--text-primary)] font-medium tabular-nums">
                      <Clock className="w-3 h-3" /> {r.eta_mins}m
                    </span>
                    <span className="text-[var(--text-muted)] tabular-nums">• {r.matching_safe_dishes_count} safe dishes</span>
                    {!r.is_open && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)] font-bold">
                        <Lock className="w-3 h-3" /> Closed
                      </span>
                    )}
                  </div>
                </div>
              </motion.button>
            ))
          )}
        </div>

        <div className="md:col-span-7 overflow-y-auto p-5 bg-white scrollbar-thin">
          {!selectedRest ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6">
              <ShieldCheck className="w-10 h-10 text-[var(--brand-accent)] mb-3" />
              <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                Select a Restaurant to Browse Its Safe Menu
              </h2>
              <p className="text-xs text-[var(--text-muted)] max-w-sm mt-1">
                Dishes are automatically checked for your dietary preferences, allergens, and live delivery times.
              </p>
            </div>
          ) : (
            <div>
              <div className="mb-4 pb-4 border-b border-[var(--border-subtle)]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <AnimatedOutletEmblem cuisine={selectedRest.cuisines[0] || ''} isOpen={selectedRest.is_open} />
                    <h2 className="font-display text-base font-bold text-[var(--text-primary)]">{selectedRest.name}</h2>
                  </div>
                  {!selectedRest.is_open ? (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--status-danger-bg)] text-[var(--status-danger)] text-xs font-bold">
                      Currently Closed
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-xs font-bold">
                      Open Now • {selectedRest.eta_mins}m ETA
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-2">{selectedRest.description}</p>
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
                    <div key={i} className="h-24 rounded-2xl bg-[var(--bg-canvas)] animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {menu.map((d) => (
                    <div
                      key={d.id}
                      className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition ${
                        d.safe_for_user
                          ? 'border-[var(--border-subtle)] bg-white hover:border-[var(--border-strong)]'
                          : 'border-rose-200 bg-[var(--status-danger-bg)]/45'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <img
                          src={getDishPhoto(d.name, d.cuisine)}
                          alt={d.name}
                          className="w-16 h-16 rounded-xl object-cover shrink-0 bg-[var(--bg-subtle)]"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                d.diet_type === 'veg'
                                  ? 'bg-[var(--brand-accent)]'
                                  : d.diet_type === 'egg' || d.diet_type === 'eggetarian'
                                    ? 'bg-amber-500'
                                    : 'bg-[var(--status-danger)]'
                              }`}
                            />
                            <span className="font-semibold text-sm text-[var(--text-primary)]">{d.name}</span>
                            {d.is_jain && (
                              <span className="px-1.5 py-0.5 rounded bg-[var(--status-safe-bg)] text-[var(--status-safe)] text-[10px] font-bold">
                                JAIN
                              </span>
                            )}
                            <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] font-medium">
                              {d.spice_level}
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{d.description}</p>
                          <div className="flex flex-wrap items-center gap-3 mt-1.5 text-[11px] text-[var(--text-muted)]">
                            <span className="font-bold text-[var(--text-primary)] tabular-nums">₹{d.price}</span>
                            <span className="tabular-nums">ETA {d.eta_mins}m</span>
                            {d.allergens.length > 0 && (
                              <span className="text-[var(--status-warn)] font-medium">
                                Contains: {d.allergens.join(', ')}
                              </span>
                            )}
                          </div>
                          {!d.safe_for_user && d.safety_blocks[0] && (
                            <div className="mt-1.5 text-[11px] font-semibold text-[var(--status-danger)]">
                              {d.safety_blocks[0].message}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleAdd(d.id)}
                        aria-label={`Add ${d.name} to cart`}
                        className="w-9 h-9 rounded-full bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] text-[var(--brand-primary)] hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer"
                      >
                        <Plus className="w-4 h-4 stroke-[2.25]" />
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

import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Plus,
  Receipt,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import type { OrderRecord } from '../api';
import { ChatStationCard } from './ChatStationCard';

export interface PopularOrderPreset {
  id: string;
  title: string;
  restaurant: string;
  searchQuery: string;
  price: number;
  image: string;
  badge: string;
  quote: string;
  tags: Array<{ label: string; tone: 'herb' | 'terracotta' | 'stone' }>;
}

export const POPULAR_GENIE_ORDERS: PopularOrderPreset[] = [
  {
    id: 'pop_dosa',
    title: 'Mysore Masala Dosa',
    restaurant: 'Chaat Hub 1 • Bengaluru',
    searchQuery: 'Mysore Masala Dosa',
    price: 240,
    image: '/food/vidyarthi-dosa.jpg',
    badge: '4.9 ★ Popular',
    quote: 'Hinglish: "Crispy dosa, medium spicy, peanut-free"',
    tags: [
      { label: 'Pure Veg', tone: 'herb' },
      { label: 'No Peanuts', tone: 'terracotta' },
    ],
  },
  {
    id: 'pop_chole',
    title: 'Amritsari Chole Meal',
    restaurant: 'Punjab Tadka • Delhi',
    searchQuery: 'Chana Masala',
    price: 180,
    image: '/food/chole-bhature.jpg',
    badge: '4.8 ★ Low Oil',
    quote: 'Custom diet: "Whole wheat, less oil, allergy safe"',
    tags: [
      { label: 'Pure Veg', tone: 'herb' },
      { label: 'Allergy Safe', tone: 'stone' },
    ],
  },
  {
    id: 'pop_biryani',
    title: 'Hyderabadi Biryani',
    restaurant: 'Royal Corner 4 • Hyderabad',
    searchQuery: 'Biryani',
    price: 295,
    image: '/food/paradise-biryani.jpg',
    badge: '4.9 ★ Chef Pick',
    quote: 'Genie custom: "Saffron dum biryani, dairy-free"',
    tags: [
      { label: 'High Protein', tone: 'terracotta' },
      { label: 'Fast ETA', tone: 'stone' },
    ],
  },
  {
    id: 'pop_gulab',
    title: 'Saffron Gulab Jamun',
    restaurant: 'Sweet House • Mumbai',
    searchQuery: 'Gulab Jamun',
    price: 135,
    image: '/food/gulab-jamun.jpg',
    badge: '4.9 ★ Dessert',
    quote: 'Ordered: "Warm earthen bowl, under ₹150"',
    tags: [
      { label: 'Veg Sweet', tone: 'herb' },
      { label: 'Under ₹150', tone: 'stone' },
    ],
  },
];

interface HomeHeroProps {
  latestOrder?: OrderRecord;
  onSubmitPrompt: (prompt: string) => void;
  onAddPopular: (preset: PopularOrderPreset) => void;
  onViewFullMenu: () => void;
  onTrackLive: () => void;
  onOpenProtectionInfo: () => void;
  addingId: string | null;
}

const TAG_STYLES: Record<'herb' | 'terracotta' | 'stone', string> = {
  herb: 'bg-[var(--accent-herb-soft)] text-[var(--accent-herb)]',
  terracotta: 'bg-[var(--brand-soft)] text-[var(--brand-primary)]',
  stone: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
};

export function HomeHero({
  latestOrder,
  onSubmitPrompt,
  onAddPopular,
  onViewFullMenu,
  onTrackLive,
  onOpenProtectionInfo,
  addingId,
}: HomeHeroProps) {
  const [heroPrompt, setHeroPrompt] = useState('');

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q =
      heroPrompt.trim() ||
      'Order something spicy under ₹300 that arrives in 30 minutes, no peanuts';
    onSubmitPrompt(q);
    setHeroPrompt('');
  };

  return (
    <section id="top" className="bg-[var(--bg-canvas)]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-10">
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Hero */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 space-y-5"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--text-secondary)] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[var(--brand-primary)]" />
              <span>AI Food Assistant • 120 Restaurants • 6 Cities</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl xl:text-[52px] font-extrabold leading-[1.06] tracking-tight text-[var(--text-primary)]">
              Order anything,{' '}
              <span className="text-[var(--brand-primary)]">English &amp; Hinglish.</span>
            </h1>

            <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Chat or speak naturally to order across 3,000 dishes. Every request passes deterministic allergy, Jain/veg, and safe-billing guardrails before checkout.
            </p>

            {/* Hero Prompt Bar */}
            <form
              onSubmit={handleHeroSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 rounded-2xl sm:rounded-full bg-white border border-[var(--border-strong)] shadow-sm focus-within:ring-2 focus-within:ring-[var(--brand-primary)]/25 transition"
            >
              <div className="flex items-center gap-2.5 pl-3.5 flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <input
                  aria-label="Ask Genie to order food"
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder='Ask Genie: "Spicy veg under ₹300 in 30 mins, no peanuts"...'
                  className="w-full py-2 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="btn-primary px-5 py-2.5 rounded-xl sm:rounded-full text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>Chat with Genie</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Subtle Trust Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> 4.9 Rated Outlets
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-herb)]" /> Allergy &amp; Diet Guard
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <Receipt className="w-3.5 h-3.5 text-[var(--brand-primary)]" /> Verified Confirmation ID
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <Truck className="w-3.5 h-3.5 text-[var(--text-primary)]" /> Live SSE Tracking
              </span>
            </div>

            <div>
              <button
                type="button"
                onClick={onOpenProtectionInfo}
                className="text-xs font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-primary-hover)] inline-flex items-center gap-1 cursor-pointer transition"
              >
                How Genie allergy protection works <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>

          {/* Right Live Culinary Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <ChatStationCard latestOrder={latestOrder} onTrackLive={onTrackLive} />
          </motion.div>
        </div>

        {/* Today's Popular Genie Orders */}
        <div className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
              Today&apos;s Popular Genie Orders
            </h2>
            <button
              type="button"
              onClick={onViewFullMenu}
              className="px-3.5 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {POPULAR_GENIE_ORDERS.map((item) => (
              <motion.article
                key={item.id}
                whileHover={{ y: -3 }}
                transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                className="editorial-card rounded-2xl p-3.5 flex flex-col justify-between gap-3 group"
              >
                <div className="flex items-start gap-3">
                  <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-[var(--bg-subtle)]">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[var(--status-warn-bg)] text-[10px] font-semibold text-[var(--status-warn)] mb-1">
                      {item.badge}
                    </span>
                    <h3 className="font-display font-bold text-sm text-[var(--text-primary)] leading-snug">
                      {item.title}
                    </h3>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">{item.restaurant}</div>
                    <div className="font-display font-extrabold text-sm text-[var(--text-primary)] tabular-nums mt-0.5">
                      ₹{item.price}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[var(--text-secondary)] leading-snug">{item.quote}</p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {item.tags.map((t) => (
                      <span
                        key={t.label}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${TAG_STYLES[t.tone]}`}
                      >
                        {t.label}
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={addingId === item.id}
                    onClick={() => onAddPopular(item)}
                    aria-label={`Add ${item.title} to cart`}
                    className="w-9 h-9 rounded-full bg-[var(--accent-herb-soft)] hover:bg-[var(--accent-herb)] text-[var(--accent-herb)] hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4 stroke-[2.25]" />
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

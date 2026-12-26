import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Flame,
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
import { MARQUEE_DISHES, type MarqueeDish } from './FoodMarquee';

interface HomeHeroProps {
  latestOrder?: OrderRecord;
  onSubmitPrompt: (prompt: string) => void;
  onSelectDish: (dish: MarqueeDish) => void;
  onQuickAdd: (dish: MarqueeDish) => void;
  onViewFullMenu: () => void;
  onTrackLive: () => void;
  onOpenPreferences: () => void;
  addingId: string | null;
}

export function HomeHero({
  latestOrder,
  onSubmitPrompt,
  onSelectDish,
  onQuickAdd,
  onViewFullMenu,
  onTrackLive,
  onOpenPreferences,
  addingId,
}: HomeHeroProps) {
  const [heroPrompt, setHeroPrompt] = useState('');
  const doubled = [...MARQUEE_DISHES, ...MARQUEE_DISHES];

  const handleHeroSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q =
      heroPrompt.trim() ||
      'Order something spicy under ₹300 that arrives in 30 minutes, no peanuts';
    onSubmitPrompt(q);
    setHeroPrompt('');
  };

  return (
    <section className="bg-[var(--bg-canvas)] overflow-hidden">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-6">
        <div className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Left Hero */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 space-y-4"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--brand-primary)] shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-[var(--brand-accent)]" />
              <span>AI Food Assistant • 120 Restaurants • 6 Cities</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold leading-[1.06] tracking-tight text-[var(--text-primary)]">
              Order anything,{' '}
              <span className="text-[var(--brand-accent)]">English &amp; Hinglish.</span>
            </h1>

            <p className="text-sm text-[var(--text-secondary)] max-w-xl leading-relaxed">
              Chat or speak naturally to order across 3,000 dishes. Strict allergy protection, instant Jain &amp; veg filters, safe billing, and live delivery tracking.
            </p>

            {/* Hero Prompt Bar */}
            <form
              onSubmit={handleHeroSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 rounded-2xl sm:rounded-full bg-white border border-[var(--border-strong)] shadow-sm focus-within:ring-2 focus-within:ring-[var(--brand-accent)]/25 transition"
            >
              <div className="flex items-center gap-2.5 pl-3.5 flex-1 min-w-0">
                <Search className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
                <input
                  aria-label="Ask Genie to order food"
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder='Ask Genie: "Spicy veg under ₹300 in 30 mins, no peanuts"...'
                  className="w-full py-1.5 text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="btn-primary px-5 py-2 rounded-xl sm:rounded-full text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>Chat with Genie</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Subtle Trust Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> 4.9 Rated Outlets
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--brand-accent)]" /> Allergy &amp; Diet Guard
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <Receipt className="w-3.5 h-3.5 text-[var(--brand-primary)]" /> Safe Bill Verified
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)]">
                <Truck className="w-3.5 h-3.5 text-[var(--brand-accent)]" /> Live Delivery Tracking
              </span>
            </div>

            <div>
              <button
                type="button"
                onClick={onOpenPreferences}
                className="text-xs font-semibold text-[var(--brand-primary)] hover:text-[var(--brand-accent)] inline-flex items-center gap-1 cursor-pointer transition"
              >
                Customize your diet &amp; allergy shield <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>

          {/* Right Animated Kitchen Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6"
          >
            <ChatStationCard latestOrder={latestOrder} onTrackLive={onTrackLive} />
          </motion.div>
        </div>

        {/* Today's Popular Genie Orders — Directly Auto-Scrolling Moving Menu (Fits on First Screen!) */}
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2.5">
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                Today&apos;s Popular Genie Orders
              </h2>
              <span className="hidden sm:inline-block text-[11px] font-medium text-[var(--text-muted)]">
                • Hover to pause, click any dish to order
              </span>
            </div>
            <button
              type="button"
              onClick={onViewFullMenu}
              className="px-3.5 py-1.5 rounded-full bg-white border border-[var(--border-subtle)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)] inline-flex items-center gap-1.5 transition cursor-pointer"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Seamless Moving Menu Carousel Inside Today's Popular Genie Orders */}
      <div className="marquee-wrapper relative pb-6">
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[var(--bg-canvas)] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[var(--bg-canvas)] to-transparent z-10" />

        <div className="animate-marquee gap-4 px-4">
          {doubled.map((dish, idx) => (
            <motion.article
              key={`${dish.id}-${idx}`}
              whileHover={{ y: -3 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={() => onSelectDish(dish)}
              className="w-[295px] shrink-0 editorial-card rounded-2xl p-3 flex flex-col justify-between gap-2.5 cursor-pointer group bg-white"
            >
              <div className="flex items-start gap-3">
                <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-[var(--bg-subtle)]">
                  <img
                    src={dish.image}
                    alt={dish.name}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--brand-soft)] text-[10px] font-semibold text-[var(--brand-primary)]">
                      ★ {dish.rating} • {dish.dietTag}
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-sm text-[var(--text-primary)] leading-snug truncate">
                    {dish.name}
                  </h3>
                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                    {dish.restaurant} • {dish.city}
                  </div>
                  <div className="font-display font-extrabold text-sm text-[var(--text-primary)] tabular-nums mt-0.5">
                    ₹{dish.price}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--border-subtle)]/60">
                <div className="flex items-center gap-2.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3 h-3" /> {dish.etaMins}m
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Flame className="w-3 h-3 text-[var(--brand-accent)]" /> {dish.spice}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={addingId === dish.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickAdd(dish);
                  }}
                  aria-label={`Add ${dish.name} to cart`}
                  className="w-8 h-8 rounded-full bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] text-[var(--brand-primary)] hover:text-white flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4 stroke-[2.25]" />
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

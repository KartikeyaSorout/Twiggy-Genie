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
  Zap,
} from 'lucide-react';
import type { OrderRecord } from '../api';
import { ChatStationCard } from './ChatStationCard';

export interface PopularOrderPreset {
  id: string;
  title: string;
  searchQuery: string;
  price: number;
  image: string;
  badge: string;
  quote: string;
  tags: Array<{ label: string; icon: string; tone: 'green' | 'rose' | 'gold' | 'blue' }>;
}

export const POPULAR_GENIE_ORDERS: PopularOrderPreset[] = [
  {
    id: 'pop_paneer',
    title: 'Paneer Tikka Combo',
    searchQuery: 'Paneer',
    price: 240,
    image: '/food/paneer-tikka.jpg',
    badge: '★ 4.9 • Jain Option',
    quote: 'Hinglish order: "Bina pyaaz-lehsun, medium spicy"',
    tags: [
      { label: 'Pure Veg', icon: '🌿', tone: 'green' },
      { label: 'No Onion/Garlic', icon: '🚫', tone: 'rose' },
    ],
  },
  {
    id: 'pop_chole',
    title: 'Amritsari Chole Meal',
    searchQuery: 'Chana Masala',
    price: 180,
    image: '/food/chole-bhature.jpg',
    badge: '★ 4.8 • Low Oil',
    quote: 'Custom diet: "Wheat bhatura, less oil"',
    tags: [
      { label: 'Whole Wheat', icon: '🌾', tone: 'gold' },
      { label: 'Allergy Safe', icon: '🛡️', tone: 'green' },
    ],
  },
  {
    id: 'pop_tandoori',
    title: 'Tandoori Chicken Bowl',
    searchQuery: 'Chicken Tikka',
    price: 295,
    image: '/food/tandoori-chicken.jpg',
    badge: '★ 4.9 • High Protein',
    quote: 'Genie custom: "Low carb, keto friendly"',
    tags: [
      { label: 'High Protein', icon: '🍗', tone: 'rose' },
      { label: 'Dairy-Free', icon: '🥛', tone: 'blue' },
    ],
  },
  {
    id: 'pop_lassi',
    title: 'Fresh Mango Lassi',
    searchQuery: 'Filter Coffee',
    price: 95,
    image: '/food/mango-lassi.jpg',
    badge: '★ 4.7 • Sugar-Free',
    quote: 'Ordered: "Bina cheeni, made with stevia"',
    tags: [
      { label: 'Nut-Free', icon: '🥜', tone: 'gold' },
      { label: 'Stevia Option', icon: '🍯', tone: 'gold' },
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

const TAG_STYLES: Record<'green' | 'rose' | 'gold' | 'blue', string> = {
  green: 'bg-[#DCF2E3] text-[#15623F] border-[#B6DFC2]',
  rose: 'bg-[#FDE8EC] text-[#B4233C] border-[#F4C4CE]',
  gold: 'bg-[#FEF3D4] text-[#8F5208] border-[#F2D99B]',
  blue: 'bg-[#E8F1FB] text-[#1E4B85] border-[#C5DAF5]',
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
    <section id="top" className="border-b-2 border-[#183024] bg-[#FAF6EE]">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-8">
        {/* 2-Column Hero */}
        <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Hero Column */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="lg:col-span-6 space-y-5"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border-[1.5px] border-[#183024] text-[11px] font-extrabold tracking-wide text-[#183024] uppercase shadow-[0_2px_0_#183024]">
              <Sparkles className="w-3.5 h-3.5 text-[#ECA92C] fill-[#ECA92C]" />
              AI FOOD ASSISTANT • 100% PERSONALIZED
            </div>

            <h1 className="font-poster text-4xl sm:text-5xl xl:text-[56px] leading-[1.02] tracking-tight text-[#183024] uppercase">
              ORDER ANYTHING,
              <br />
              <span className="text-gold-stroke">ENGLISH &amp; HINGLISH.</span>
            </h1>

            <p className="text-sm sm:text-base text-[#3B5245] max-w-xl leading-relaxed font-medium">
              Your personal AI food assistant. Chat or speak naturally in English, Hindi, or Hinglish.
              Strict allergy protection, zero-error diet filters, safe billing, and fast delivery.
            </p>

            {/* Hero Prompt Bar */}
            <form
              onSubmit={handleHeroSubmit}
              className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-1.5 rounded-2xl sm:rounded-full bg-white border-2 border-[#183024] shadow-[0_3px_0_#183024]"
            >
              <div className="flex items-center gap-2.5 pl-3 flex-1 min-w-0">
                <Search className="w-4 h-4 text-[#617469] shrink-0" />
                <input
                  aria-label="Ask Genie to order food"
                  value={heroPrompt}
                  onChange={(e) => setHeroPrompt(e.target.value)}
                  placeholder='Ask Genie: "Bina pyaaz-lehsun paneer tikka, 2 roti (strictly nut-free)..."'
                  className="w-full py-2 text-xs sm:text-sm text-[#183024] placeholder:text-[#617469] bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="neo-btn-gold px-5 py-2.5 rounded-xl sm:rounded-full text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                <span>Chat with Genie</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* 4 Trust Badges */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#183024]/25 text-xs font-bold text-[#183024]">
                <Star className="w-3.5 h-3.5 fill-[#ECA92C] text-[#ECA92C]" /> 4.9 (25k+ reviews)
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#183024]/25 text-xs font-bold text-[#183024]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#1E6B48]" /> Allergy &amp; Diet Guard
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#183024]/25 text-xs font-bold text-[#183024]">
                <Receipt className="w-3.5 h-3.5 text-[#ECA92C]" /> Safe Bill Verified
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#183024]/25 text-xs font-bold text-[#183024]">
                <Truck className="w-3.5 h-3.5 text-[#183024]" /> Live Delivery Tracking
              </span>
            </div>

            <div>
              <button
                type="button"
                onClick={onOpenProtectionInfo}
                className="text-xs font-bold text-[#183024] underline underline-offset-4 decoration-2 decoration-[#ECA92C] hover:text-[#1E6B48] inline-flex items-center gap-1 cursor-pointer"
              >
                How Genie allergy protection works <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </motion.div>

          {/* Right Chat Station Illustration + Real Food Showcase */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.06 }}
            className="lg:col-span-6"
          >
            <ChatStationCard latestOrder={latestOrder} onTrackLive={onTrackLive} />
          </motion.div>
        </div>

        {/* Today's Popular Genie Orders */}
        <div className="mt-8 sm:mt-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="font-poster text-lg sm:text-xl text-[#183024] uppercase tracking-tight">
              TODAY&apos;S POPULAR GENIE ORDERS
            </h2>
            <button
              type="button"
              onClick={onViewFullMenu}
              className="px-3.5 py-1.5 rounded-full bg-white border-[1.5px] border-[#183024] text-xs font-bold text-[#183024] hover:bg-[#FDF2D6] inline-flex items-center gap-1.5 transition cursor-pointer shadow-[0_2px_0_#183024]"
            >
              <span>View Full Menu</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {POPULAR_GENIE_ORDERS.map((item) => (
              <motion.article
                key={item.id}
                whileHover={{ y: -2 }}
                className="neo-card rounded-2xl p-3.5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div className="w-20 h-20 rounded-xl border-[1.5px] border-[#183024] overflow-hidden shrink-0 bg-[#F3ECDD]">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <span className="inline-block px-2 py-0.5 rounded-full bg-[#FEF3D4] border border-[#183024]/30 text-[10px] font-bold text-[#183024] mb-1">
                      {item.badge}
                    </span>
                    <h3 className="font-display font-extrabold text-sm text-[#183024] leading-snug">
                      {item.title}
                    </h3>
                    <div className="font-display font-extrabold text-sm text-[#183024] tabular-nums mt-0.5">
                      ₹{item.price}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-[#3B5245] font-medium leading-snug">{item.quote}</p>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap gap-1.5">
                    {item.tags.map((t) => (
                      <span
                        key={t.label}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${TAG_STYLES[t.tone]}`}
                      >
                        <span>{t.icon}</span>
                        <span>{t.label}</span>
                      </span>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={addingId === item.id}
                    onClick={() => onAddPopular(item)}
                    aria-label={`Add ${item.title} to cart`}
                    className="neo-btn-mint w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </motion.article>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Ticker Strip */}
      <div className="bg-[#FDF4DC] border-t-2 border-[#183024] px-4 py-2.5">
        <div className="max-w-[1360px] mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs font-bold text-[#183024]">
          <Zap className="w-3.5 h-3.5 text-[#ECA92C] fill-[#ECA92C]" />
          <span>
            <strong className="font-extrabold">HOW IT WORKS:</strong> 1. Chat in English / Hinglish → 2. Diet &amp; Allergy Shield Check → 3. Verify Safe Bill → 4. Live GPS Tracking
          </span>
          <Zap className="w-3.5 h-3.5 text-[#ECA92C] fill-[#ECA92C]" />
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Radio, ShieldCheck, Truck } from 'lucide-react';
import type { OrderRecord } from '../api';

interface ChatStationCardProps {
  latestOrder?: OrderRecord;
  onTrackLive: () => void;
}

interface KitchenSlide {
  id: string;
  lockLabel: string;
  userQuote: string;
  genieReply: string;
  main: { src: string; alt: string };
  topRight: { src: string; title: string };
  bottomRight: { src: string; title: string };
}

const KITCHEN_SLIDES: KitchenSlide[] = [
  {
    id: 'slide1',
    lockLabel: 'Nut-Free Lock Active',
    userQuote: '“Bhai, butter chicken & naan, strictly nut-free please!”',
    genieReply: 'Bilkul! Verified nut-free & added to Safe Bill.',
    main: { src: '/food/butter-chicken-naan.jpg', alt: 'Creamy curry and tandoori naan served fresh' },
    topRight: { src: '/food/vidyarthi-dosa.jpg', title: 'Mysore Masala Dosa' },
    bottomRight: { src: '/food/mango-lassi-glass.jpg', title: 'Fresh Mango Lassi' },
  },
  {
    id: 'slide2',
    lockLabel: 'Jain Sattvik Guard',
    userQuote: '“Bina pyaaz-lehsun Jain meal bhejo, under ₹300!”',
    genieReply: 'Done! Filtered 100% Jain-friendly dishes near you.',
    main: { src: '/food/idli-sambar.jpg', alt: 'Fresh steamed South Indian vada and sambar' },
    topRight: { src: '/food/gulab-jamun.jpg', title: 'Saffron Gulab Jamun' },
    bottomRight: { src: '/food/rasmalai.jpg', title: 'Pistachio Rasmalai' },
  },
  {
    id: 'slide3',
    lockLabel: 'Spicy & Fast ETA',
    userQuote: '“Order aromatic biryani arriving in under 25 mins!”',
    genieReply: 'Locked! Royal Hyderabadi Biryani ready in 20 mins.',
    main: { src: '/food/paradise-biryani.jpg', alt: 'Hyderabadi Biryani in copper handi' },
    topRight: { src: '/food/paneer-tikka.jpg', title: 'Tandoori Paneer Tikka' },
    bottomRight: { src: '/food/chole-bhature.jpg', title: 'Amritsari Chole' },
  },
];

export function ChatStationCard({ latestOrder, onTrackLive }: ChatStationCardProps) {
  const [slideIdx, setSlideIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % KITCHEN_SLIDES.length);
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  const slide = KITCHEN_SLIDES[slideIdx];
  const activeTitle = latestOrder
    ? `${latestOrder.items[0]?.name || latestOrder.restaurant_name} (${latestOrder.restaurant_name})`
    : 'Paneer Tikka & Butter Naan (Safe Order)';
  const activeStatus = latestOrder
    ? `${latestOrder.status.replace(/_/g, ' ')} • ${latestOrder.eta_mins} mins ETA`
    : 'Out for Delivery • 12 mins away';
  const activePrice = latestOrder ? `₹${latestOrder.total}` : '₹340';

  return (
    <div className="relative pb-3">
      <div className="editorial-card rounded-3xl overflow-hidden bg-white p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]">
            <span className="w-2 h-2 rounded-full bg-[var(--brand-accent)] animate-pulse" />
            Genie Live Kitchen Concierge
          </span>
          <AnimatePresence mode="wait">
            <motion.span
              key={slide.lockLabel}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 4 }}
              transition={{ duration: 0.25 }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)] text-[11px] font-semibold"
            >
              <ShieldCheck className="w-3.5 h-3.5" /> {slide.lockLabel}
            </motion.span>
          </AnimatePresence>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0.4, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0.4, scale: 0.99 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-12 gap-3"
          >
            <div className="col-span-7 relative rounded-2xl overflow-hidden h-44 sm:h-48 group">
              <img
                src={slide.main.src}
                alt={slide.main.alt}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3 space-y-1.5">
                <div className="bg-white/95 backdrop-blur-xs rounded-xl px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)] shadow-sm">
                  {slide.userQuote}
                </div>
                <div className="bg-[#164429]/95 backdrop-blur-xs rounded-xl px-3 py-1.5 text-[11px] font-medium text-white shadow-sm flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                  <span>{slide.genieReply}</span>
                </div>
              </div>
            </div>

            <div className="col-span-5 grid grid-rows-2 gap-3 h-44 sm:h-48">
              <div className="relative rounded-2xl overflow-hidden group">
                <img
                  src={slide.topRight.src}
                  alt={slide.topRight.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-white">
                  {slide.topRight.title}
                </span>
              </div>
              <div className="relative rounded-2xl overflow-hidden group">
                <img
                  src={slide.bottomRight.src}
                  alt={slide.bottomRight.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                <span className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-white">
                  {slide.bottomRight.title}
                </span>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Subtle Slide Dots */}
        <div className="flex items-center gap-1.5 pl-1">
          {KITCHEN_SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Show kitchen slide ${idx + 1}`}
              onClick={() => setSlideIdx(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === slideIdx ? 'w-6 bg-[var(--brand-primary)]' : 'w-1.5 bg-[var(--border-strong)]'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Floating Live Delivery Tracking Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="editorial-card rounded-2xl p-3.5 max-w-[340px] ml-auto mr-3 sm:mr-5 -mt-8 relative z-20 bg-white/95 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--brand-accent)]">
            <Radio className="w-3 h-3 animate-pulse" /> Live Delivery Tracking
          </span>
        </div>
        <div className="font-display font-bold text-xs sm:text-sm text-[var(--text-primary)] truncate">
          {activeTitle}
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5 tabular-nums">
          <Truck className="w-3.5 h-3.5 text-[var(--brand-primary)] shrink-0" />
          <span>{activeStatus}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Safe Bill: <strong className="text-[var(--text-primary)]">{activePrice}</strong>
          </span>
          <button
            type="button"
            onClick={onTrackLive}
            className="px-3 py-1 rounded-full bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-hover)] text-white text-[10px] font-semibold transition cursor-pointer shrink-0"
          >
            Track Live
          </button>
        </div>
      </motion.div>
    </div>
  );
}

import { motion } from 'framer-motion';
import { CheckCircle2, Radio, ShieldCheck, Truck } from 'lucide-react';
import type { OrderRecord } from '../api';

interface ChatStationCardProps {
  latestOrder?: OrderRecord;
  onTrackLive: () => void;
}

export function ChatStationCard({ latestOrder, onTrackLive }: ChatStationCardProps) {
  const activeTitle = latestOrder
    ? `Order ${latestOrder.id}: ${latestOrder.items[0]?.name || latestOrder.restaurant_name}`
    : 'Order #204: Paneer Tikka & Butter Naan';
  const activeStatus = latestOrder
    ? `${latestOrder.status.replace(/_/g, ' ')} • ${latestOrder.eta_mins} mins ETA`
    : 'Out for Delivery • 12 mins away';
  const activePrice = latestOrder ? `₹${latestOrder.total}` : '₹340';

  return (
    <div className="relative pb-6 sm:pb-8">
      <div className="editorial-card rounded-3xl overflow-hidden bg-white p-4 sm:p-5 space-y-4">
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--bg-subtle)] text-[11px] font-semibold text-[var(--text-secondary)]">
            <span className="w-2 h-2 rounded-full bg-[var(--accent-herb)] animate-pulse" />
            Genie Live Kitchen &amp; MCP Feed
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[var(--accent-herb-soft)] text-[var(--accent-herb)] text-[11px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> Nut-Free Lock Active
          </span>
        </div>

        {/* Real Restaurant Food Photography Grid */}
        <div className="grid grid-cols-12 gap-3">
          <div className="col-span-7 relative rounded-2xl overflow-hidden h-52 sm:h-60 group">
            <img
              src="/food/butter-chicken-naan.jpg"
              alt="Creamy curry and tandoori naan served fresh"
              className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 space-y-1.5">
              <div className="bg-white/95 backdrop-blur-xs rounded-xl px-3 py-1.5 text-[11px] font-medium text-[var(--text-primary)] shadow-sm">
                “Bhai, paneer tikka low oil, strictly nut-free please!”
              </div>
              <div className="bg-[#1F5C44]/95 backdrop-blur-xs rounded-xl px-3 py-1.5 text-[11px] font-medium text-white shadow-sm flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span>Bilkul! Verified nut-free &amp; added to Safe Bill.</span>
              </div>
            </div>
          </div>

          <div className="col-span-5 grid grid-rows-2 gap-3 h-52 sm:h-60">
            <div className="relative rounded-2xl overflow-hidden group">
              <img
                src="/food/vidyarthi-dosa.jpg"
                alt="Crispy Masala Dosa with chutneys and sambar"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
              <span className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-white">
                Mysore Masala Dosa
              </span>
            </div>
            <div className="relative rounded-2xl overflow-hidden group">
              <img
                src="/food/mango-lassi-glass.jpg"
                alt="Fresh chilled Alphonso mango lassi"
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
              <span className="absolute bottom-2 left-2.5 text-[11px] font-semibold text-white">
                Fresh Mango Lassi
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Live Delivery Tracking Card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="editorial-card rounded-2xl p-4 max-w-[340px] ml-auto mr-3 sm:mr-5 -mt-8 relative z-20 bg-white/95 backdrop-blur-md"
      >
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wider uppercase text-[var(--brand-primary)]">
            <Radio className="w-3 h-3 animate-pulse" /> Live Delivery Tracking
          </span>
        </div>
        <div className="font-display font-bold text-xs sm:text-sm text-[var(--text-primary)] truncate">
          {activeTitle}
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5 tabular-nums">
          <Truck className="w-3.5 h-3.5 text-[var(--accent-herb)] shrink-0" />
          <span>{activeStatus}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
            Safe Bill: <strong className="text-[var(--text-primary)]">{activePrice}</strong>
          </span>
          <button
            type="button"
            onClick={onTrackLive}
            className="px-3 py-1 rounded-full bg-[var(--accent-herb)] hover:bg-[#194733] text-white text-[10px] font-semibold transition cursor-pointer shrink-0"
          >
            Track Live
          </button>
        </div>
      </motion.div>
    </div>
  );
}

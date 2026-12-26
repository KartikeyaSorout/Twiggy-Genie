import { Radio, ShieldCheck, Truck } from 'lucide-react';
import type { OrderRecord } from '../api';

interface ChatStationCardProps {
  latestOrder?: OrderRecord;
  onTrackLive: () => void;
}

export function GenieMascotSvg({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      {/* Genie tail emerging from phone */}
      <path
        d="M66 90 C68 104, 48 108, 42 114 C56 116, 78 110, 80 92 Z"
        fill="#ECA92C"
        stroke="#183024"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* Body */}
      <rect x="38" y="60" width="44" height="32" rx="14" fill="#6BB6B1" stroke="#183024" strokeWidth="3" />
      <path d="M46 66 H74 V84 C74 88, 46 88, 46 84 Z" fill="#ECA92C" stroke="#183024" strokeWidth="2.5" />
      {/* Arms + Phone */}
      <path d="M38 72 C24 72, 22 60, 26 56" fill="none" stroke="#6BB6B1" strokeWidth="8" strokeLinecap="round" />
      <path d="M38 72 C24 72, 22 60, 26 56" fill="none" stroke="#183024" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="14" y="42" width="16" height="24" rx="4" fill="#FFFDF8" stroke="#183024" strokeWidth="2.5" />
      <rect x="17" y="46" width="10" height="14" rx="2" fill="#D3ECD9" />
      <path d="M82 70 C94 70, 96 60, 92 54" fill="none" stroke="#6BB6B1" strokeWidth="8" strokeLinecap="round" />
      <path d="M82 70 C94 70, 96 60, 92 54" fill="none" stroke="#183024" strokeWidth="2.5" strokeLinecap="round" />
      {/* Head */}
      <rect x="34" y="24" width="52" height="36" rx="16" fill="#7AC7C1" stroke="#183024" strokeWidth="3" />
      <rect x="42" y="32" width="36" height="20" rx="8" fill="#183024" />
      {/* Eyes + Smile */}
      <circle cx="53" cy="40" r="3" fill="#FFF6E5" />
      <circle cx="67" cy="40" r="3" fill="#FFF6E5" />
      <path d="M55 46 Q60 50 65 46" fill="none" stroke="#ECA92C" strokeWidth="2.5" strokeLinecap="round" />
      {/* Headset */}
      <rect x="28" y="36" width="7" height="14" rx="3.5" fill="#EA580C" stroke="#183024" strokeWidth="2.5" />
      <rect x="85" y="36" width="7" height="14" rx="3.5" fill="#EA580C" stroke="#183024" strokeWidth="2.5" />
      {/* Delivery Cap */}
      <path d="M36 26 C40 12, 80 12, 84 26 Z" fill="#E86E34" stroke="#183024" strokeWidth="3" />
      <path d="M36 26 H92 C92 22, 84 20, 74 22 Z" fill="#F2944B" stroke="#183024" strokeWidth="2.5" />
    </svg>
  );
}

export function ChatStationCard({ latestOrder, onTrackLive }: ChatStationCardProps) {
  const activeTitle = latestOrder
    ? `Order ${latestOrder.id}: ${latestOrder.items[0]?.name || latestOrder.restaurant_name}`
    : 'Order #204: Paneer Tikka & Naan (Nut-Free)';
  const activeStatus = latestOrder
    ? `${latestOrder.status.replace(/_/g, ' ')} • ${latestOrder.eta_mins} mins ETA`
    : 'Out for Delivery • 12 mins left';
  const activePrice = latestOrder ? `₹${latestOrder.total}` : '₹340';

  return (
    <div className="relative pb-8 sm:pb-10">
      {/* Main Illustrated + Photographic Station Card */}
      <div className="neo-card rounded-3xl overflow-hidden bg-gradient-to-b from-[#FBF0D4] via-[#F5E0B5] to-[#DCE4D9] relative">
        {/* Subtle kitchen window & shelf backdrop */}
        <div className="p-4 sm:p-5 relative min-h-[320px] sm:min-h-[350px] flex flex-col justify-between">
          {/* Top badge */}
          <div className="flex items-center justify-between gap-2 z-10">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 border-[1.5px] border-[#183024] text-[10px] sm:text-[11px] font-extrabold tracking-wide text-[#183024] uppercase shadow-2xs">
              GENIE ASSISTANT • CHAT STATION 01
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DCF2E3] border border-[#183024] text-[10px] font-bold text-[#15623F]">
              <ShieldCheck className="w-3 h-3" /> MCP Live
            </span>
          </div>

          {/* Speech Bubbles + Genie Mascot */}
          <div className="grid grid-cols-12 items-center gap-2 my-3 z-10">
            <div className="col-span-7 space-y-2.5">
              <div className="bg-white border-[1.5px] border-[#183024] rounded-2xl rounded-bl-sm px-3.5 py-2.5 text-xs font-medium text-[#183024] shadow-[0_2px_0_#183024]">
                “Bhai, paneer tikka low oil, strictly nut-free please!”
              </div>
              <div className="bg-[#EAF6ED] border-[1.5px] border-[#183024] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-xs font-semibold text-[#183024] shadow-[0_2px_0_#183024] ml-4">
                “Bilkul! Nut-free diet lock activated 🛡️ adding to safe bill!”
              </div>
            </div>

            <div className="col-span-5 flex flex-col items-center justify-end relative">
              <GenieMascotSvg className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-sm -mb-2" />
              {/* Glowing smartphone pad */}
              <div className="w-24 h-5 rounded-lg bg-[#243B32] border-2 border-[#183024] shadow-md flex items-center justify-center">
                <div className="w-16 h-2 rounded-full bg-[#F6C86E]" />
              </div>
            </div>
          </div>

          {/* Conveyor Belt with REAL Food Photography */}
          <div className="relative mt-1 pt-2 z-10">
            <div className="grid grid-cols-3 gap-3 items-end px-2 -mb-3 relative z-10">
              {/* Real Paneer Butter Masala / Curry Dish */}
              <div className="flex flex-col items-center">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-[#183024] overflow-hidden shadow-[0_3px_0_#183024] bg-white">
                  <img
                    src="/food/paneer-curry-naan.jpg"
                    alt="Paneer curry and flatbread"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Real Paneer Tikka inside Kraft Takeout Box */}
              <div className="flex flex-col items-center">
                <div className="w-24 h-20 sm:w-28 sm:h-24 rounded-xl border-2 border-[#183024] overflow-hidden shadow-[0_3px_0_#183024] bg-[#D9B178] p-1">
                  <img
                    src="/food/paneer-tikka.jpg"
                    alt="Char-grilled paneer tikka platter"
                    className="w-full h-full object-cover rounded-lg border border-[#183024]/40"
                  />
                </div>
              </div>

              {/* Real Fresh Mango Lassi Glass */}
              <div className="flex flex-col items-center">
                <div className="w-16 h-22 sm:w-20 sm:h-24 rounded-2xl border-2 border-[#183024] overflow-hidden shadow-[0_3px_0_#183024] bg-white">
                  <img
                    src="/food/mango-lassi.jpg"
                    alt="Chilled mango lassi glass"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Illustrated Conveyor Track */}
            <div className="h-7 rounded-xl bg-[#557063] border-2 border-[#183024] flex items-center justify-around px-3">
              {Array.from({ length: 7 }).map((_, i) => (
                <span key={i} className="w-2.5 h-2.5 rounded-full bg-[#DCE4D9] border border-[#183024]" />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Overlapping Live Delivery Tracking Card */}
      <div className="neo-card rounded-2xl p-3.5 sm:p-4 max-w-[340px] ml-auto mr-2 sm:mr-4 -mt-8 relative z-20 bg-white">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider uppercase text-[#B4233C]">
            <Radio className="w-3 h-3 animate-pulse" /> LIVE DELIVERY TRACKING
          </span>
        </div>
        <div className="font-display font-bold text-xs sm:text-sm text-[#183024] truncate">{activeTitle}</div>
        <div className="text-[11px] text-[#3B5245] flex items-center gap-1.5 mt-0.5 tabular-nums">
          <Truck className="w-3.5 h-3.5 text-[#1E6B48] shrink-0" />
          <span>{activeStatus}</span>
        </div>
        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-[#E6DFCF]">
          <span className="text-[11px] font-medium text-[#3B5245] tabular-nums">
            Safe Bill Confirmed: <strong className="text-[#183024]">{activePrice}</strong>
          </span>
          <button
            type="button"
            onClick={onTrackLive}
            className="px-2.5 py-1 rounded-full bg-[#1E6B48] hover:bg-[#155237] text-white text-[10px] font-bold transition cursor-pointer shrink-0"
          >
            Ready Soon • Track Live
          </button>
        </div>
      </div>
    </div>
  );
}

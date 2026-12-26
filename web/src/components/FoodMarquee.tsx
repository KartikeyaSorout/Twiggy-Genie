import { motion } from 'framer-motion';
import { Clock, Flame, Plus, Sparkles, Star } from 'lucide-react';

export interface MarqueeDish {
  id: string;
  dishId: string;
  name: string;
  restaurant: string;
  city: string;
  cuisine: string;
  price: number;
  etaMins: number;
  rating: number;
  spice: string;
  dietTag: string;
  isVeg: boolean;
  image: string;
  temptingLine: string;
}

export const MARQUEE_DISHES: MarqueeDish[] = [
  {
    id: 'm1',
    dishId: 'D0001',
    name: 'Mysore Masala Dosa',
    restaurant: 'Saravana & Chaat Hub',
    city: 'Bengaluru',
    cuisine: 'South Indian',
    price: 240,
    etaMins: 18,
    rating: 4.9,
    spice: 'Medium Spicy',
    dietTag: 'Pure Veg',
    isVeg: true,
    image: '/food/vidyarthi-dosa.jpg',
    temptingLine: 'Crisp ghee-roasted crepe with red garlic chutney & sambar',
  },
  {
    id: 'm2',
    dishId: 'D0076',
    name: 'Hyderabadi Chicken Biryani',
    restaurant: 'Paradise Royal Corner',
    city: 'Hyderabad',
    cuisine: 'Biryani',
    price: 320,
    etaMins: 24,
    rating: 4.9,
    spice: 'Aromatic Spicy',
    dietTag: 'Non-Veg',
    isVeg: false,
    image: '/food/paradise-biryani.jpg',
    temptingLine: 'Copper-handi saffron basmati layered with spiced tender chicken',
  },
  {
    id: 'm3',
    dishId: 'D0051',
    name: 'Butter Chicken & Naan',
    restaurant: 'Mughlai Darbar',
    city: 'Delhi',
    cuisine: 'North Indian',
    price: 345,
    etaMins: 22,
    rating: 4.8,
    spice: 'Rich & Mild',
    dietTag: 'Non-Veg',
    isVeg: false,
    image: '/food/butter-chicken-naan.jpg',
    temptingLine: 'Velvety char-grilled chicken tikka in tomato-fenugreek makhani',
  },
  {
    id: 'm4',
    dishId: 'D0020',
    name: 'Tandoori Paneer Tikka',
    restaurant: 'Dilli Tandoor House',
    city: 'Bengaluru',
    cuisine: 'North Indian',
    price: 240,
    etaMins: 20,
    rating: 4.9,
    spice: 'Smoky Medium',
    dietTag: 'Jain Option',
    isVeg: true,
    image: '/food/paneer-tikka.jpg',
    temptingLine: 'Charred cottage cheese skewers with roasted bell peppers & mint dip',
  },
  {
    id: 'm5',
    dishId: 'D0005',
    name: 'Medu Vada & Idli Sambar',
    restaurant: 'Udupi Heritage Kitchen',
    city: 'Chennai',
    cuisine: 'South Indian',
    price: 165,
    etaMins: 16,
    rating: 4.8,
    spice: 'Gentle',
    dietTag: 'Jain • Nut-Free',
    isVeg: true,
    image: '/food/idli-sambar.jpg',
    temptingLine: 'Crisp golden lentil doughnuts on banana leaf with piping sambar',
  },
  {
    id: 'm6',
    dishId: 'D0101',
    name: 'Amritsari Chole Bhature',
    restaurant: 'Punjab Tadka Junction',
    city: 'Delhi',
    cuisine: 'Street Food',
    price: 185,
    etaMins: 19,
    rating: 4.8,
    spice: 'Tangy Spiced',
    dietTag: 'Pure Veg',
    isVeg: true,
    image: '/food/chole-bhature.jpg',
    temptingLine: 'Slow-simmered pindi chickpeas paired with airy golden bhature',
  },
  {
    id: 'm7',
    dishId: 'D0055',
    name: 'Wok Hakka Noodles & Manchurian',
    restaurant: 'Royal China Point',
    city: 'Mumbai',
    cuisine: 'Chinese',
    price: 230,
    etaMins: 21,
    rating: 4.7,
    spice: 'Wok Spicy',
    dietTag: 'Pure Veg',
    isVeg: true,
    image: '/food/hakka-noodles.jpg',
    temptingLine: 'Smoky street-style noodles tossed with crispy Manchurian balls',
  },
  {
    id: 'm8',
    dishId: 'D0150',
    name: 'Saffron Earthen Gulab Jamun',
    restaurant: 'Manuhaar Sweet House',
    city: 'Mumbai',
    cuisine: 'Desserts',
    price: 135,
    etaMins: 15,
    rating: 4.9,
    spice: 'Sweet',
    dietTag: 'Veg • Saffron',
    isVeg: true,
    image: '/food/gulab-jamun.jpg',
    temptingLine: 'Warm khoya dumplings in cardamom syrup topped with roasted pistachios',
  },
  {
    id: 'm9',
    dishId: 'D0160',
    name: 'Tandoori Chicken Salad Bowl',
    restaurant: 'Green Fit Kitchen',
    city: 'Pune',
    cuisine: 'Healthy',
    price: 295,
    etaMins: 18,
    rating: 4.9,
    spice: 'Herb Spiced',
    dietTag: 'High Protein',
    isVeg: false,
    image: '/food/tandoori-chicken.jpg',
    temptingLine: 'High-protein grilled chicken over crisp greens with yogurt-mint drizzle',
  },
  {
    id: 'm10',
    dishId: 'D0170',
    name: 'Alphonso Mango Lassi',
    restaurant: 'Bombay Creamery',
    city: 'Mumbai',
    cuisine: 'Desserts',
    price: 110,
    etaMins: 14,
    rating: 4.8,
    spice: 'Chilled',
    dietTag: 'Nut-Free • Veg',
    isVeg: true,
    image: '/food/mango-lassi-glass.jpg',
    temptingLine: 'Thick probiotic yogurt blended with ripe Alphonso mango pulp',
  },
];

interface FoodMarqueeProps {
  onSelectDish: (dish: MarqueeDish) => void;
  onQuickAdd: (dish: MarqueeDish) => void;
}

export function FoodMarquee({ onSelectDish, onQuickAdd }: FoodMarqueeProps) {
  const doubled = [...MARQUEE_DISHES, ...MARQUEE_DISHES];

  return (
    <section aria-label="Auto-scrolling Tempting Menu" className="py-8 border-y border-[var(--border-subtle)] bg-[#F6F2EA]/75 overflow-hidden">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
            <Sparkles className="w-3.5 h-3.5" /> Chef-Plated Highlights • Hover to Pause, Click to Order
          </span>
          <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mt-0.5">
            Fresh from Reputed Kitchens Across 6 Cities
          </h2>
        </div>
        <span className="text-xs text-[var(--text-muted)] font-medium">
          Auto-checked against your diet &amp; allergen guardrails
        </span>
      </div>

      <div className="marquee-wrapper relative">
        {/* Soft edge fade gradients */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#F6F2EA] to-transparent z-10" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#F6F2EA] to-transparent z-10" />

        <div className="animate-marquee gap-4 px-4">
          {doubled.map((dish, idx) => (
            <motion.article
              key={`${dish.id}-${idx}`}
              whileHover={{ y: -4 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              onClick={() => onSelectDish(dish)}
              className="w-[290px] sm:w-[310px] shrink-0 editorial-card rounded-2xl overflow-hidden cursor-pointer group flex flex-col justify-between"
            >
              <div>
                <div className="relative h-40 overflow-hidden bg-[var(--bg-subtle)]">
                  <img
                    src={dish.image}
                    alt={dish.name}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-md ${
                        dish.isVeg
                          ? 'bg-emerald-950/80 text-emerald-100'
                          : 'bg-rose-950/80 text-rose-100'
                      }`}
                    >
                      {dish.dietTag}
                    </span>
                  </div>
                  <div className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-white/95 text-[var(--text-primary)] text-[11px] font-bold flex items-center gap-1 shadow-xs tabular-nums">
                    <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> {dish.rating}
                  </div>
                  <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between text-white">
                    <div>
                      <div className="text-[11px] font-medium text-white/85">{dish.restaurant} • {dish.city}</div>
                      <h3 className="font-display font-bold text-sm leading-tight">{dish.name}</h3>
                    </div>
                  </div>
                </div>

                <div className="p-3.5 space-y-2">
                  <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {dish.temptingLine}
                  </p>
                  <div className="flex items-center gap-3 text-[11px] text-[var(--text-muted)] font-medium tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {dish.etaMins} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Flame className="w-3 h-3 text-[var(--brand-primary)]" /> {dish.spice}
                    </span>
                  </div>
                </div>
              </div>

              <div className="px-3.5 pb-3.5 pt-1 flex items-center justify-between border-t border-[var(--border-subtle)]/60">
                <div className="font-display font-extrabold text-base text-[var(--text-primary)] tabular-nums">
                  ₹{dish.price}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickAdd(dish);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[var(--brand-soft)] hover:bg-[var(--brand-primary)] text-[var(--brand-primary)] hover:text-white text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Safely
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </div>
    </section>
  );
}

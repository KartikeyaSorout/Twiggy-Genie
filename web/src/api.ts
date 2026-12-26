export type DietProfile = 'veg' | 'jain' | 'eggetarian' | 'nonveg';
export type SpiceLevel = 'mild' | 'medium' | 'spicy' | 'extra_spicy';
export type OrderStatus =
  | 'PLACED'
  | 'ACCEPTED'
  | 'PREPARING'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface UserProfile {
  id: string;
  email: string | null;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: DietProfile;
  allergens: string[];
  budget: number;
}

export interface CartItem {
  cart_item_id: string;
  dish_id: string;
  restaurant_id?: string;
  restaurant_name?: string;
  restaurant_area?: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  diet_type: string;
  is_jain: boolean;
  spice_level: string;
  allergens: string[];
}

export interface CartState {
  empty: boolean;
  restaurant: {
    id: string;
    name: string;
    area: string;
    city: string;
    is_open: boolean;
  } | null;
  restaurants?: Array<{
    id: string;
    name: string;
    area: string;
    city: string;
    is_open: boolean;
    delivery_fee: number;
  }>;
  items: CartItem[];
  subtotal: number;
  delivery_fee: number;
  taxes: number;
  total: number;
  eta_mins: number;
  user_budget: number;
  exceeds_user_budget: boolean;
  requires_high_value_ack: boolean;
  high_value_threshold: number;
}

export interface OrderItemLine {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface OrderRecord {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  items: OrderItemLine[];
  subtotal: number;
  delivery_fee: number;
  taxes: number;
  total: number;
  eta_mins: number;
  status: OrderStatus;
  status_history: Array<{ status: string; timestamp: string }>;
  delivery_address: string;
  created_at: string;
  updated_at: string;
}

export interface ToolCallTrace {
  callId: string;
  name: string;
  args: Record<string, unknown>;
  result?: unknown;
  isError?: boolean;
  durationMs?: number;
  running?: boolean;
}

export interface ChatMessageItem {
  id: string;
  role: 'user' | 'assistant' | 'system_event';
  content: string;
  toolCalls?: ToolCallTrace[];
  created_at?: string;
}

export interface RestaurantSummary {
  id: string;
  name: string;
  city: string;
  area: string;
  cuisines: string[];
  rating: number;
  eta_mins: number;
  distance_km: number;
  delivery_fee: number;
  is_open: boolean;
  is_pure_veg: boolean;
  has_jain_menu: boolean;
  description: string;
  untrusted_content_sanitized: boolean;
  matching_safe_dishes_count: number;
}

export interface DishItem {
  id: string;
  name: string;
  description: string;
  cuisine: string;
  category: string;
  price: number;
  diet_type: string;
  is_jain: boolean;
  spice_level: SpiceLevel;
  allergens: string[];
  eta_mins: number;
  rating: number;
  safe_for_user: boolean;
  safety_blocks: Array<{ code: string; message: string }>;
}

export interface LlmSettings {
  provider: string;
  model: string;
  apiKey: string;
}

const TOKEN_KEY = 'twiggy_token';
const LLM_KEY = 'twiggy_llm_settings';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function getLlmSettings(): LlmSettings {
  try {
    const raw = localStorage.getItem(LLM_KEY);
    if (raw) return JSON.parse(raw) as LlmSettings;
  } catch {
    // ignore malformed local storage
  }
  return { provider: 'gemini', model: 'gemini-2.5-flash', apiKey: '' };
}

export function setLlmSettings(settings: LlmSettings) {
  localStorage.setItem(LLM_KEY, JSON.stringify(settings));
}

export async function apiFetch<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const llm = getLlmSettings();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (llm.apiKey) {
    headers['x-llm-provider'] = llm.provider;
    headers['x-llm-api-key'] = llm.apiKey;
    if (llm.model) headers['x-llm-model'] = llm.model;
  }

  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const msg = typeof data.message === 'string'
      ? data.message
      : typeof data.error === 'string'
        ? data.error
        : `HTTP ${res.status}`;
    const err = new Error(msg) as Error & { code?: string };
    err.code = typeof data.code === 'string' ? data.code : typeof data.error === 'string' ? data.error : undefined;
    throw err;
  }
  return data as T;
}

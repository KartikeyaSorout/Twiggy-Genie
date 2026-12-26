import type { UserDiet, UserRow } from './db.js';

export const HIGH_VALUE_THRESHOLD_INR = 2000;

export type GuardrailErrorCode =
  | 'ALLERGEN_BLOCKED'
  | 'DIET_VIOLATION_BLOCKED'
  | 'RESTAURANT_CLOSED'
  | 'DISH_UNAVAILABLE'
  | 'HIGH_VALUE_CONFIRMATION_REQUIRED'
  | 'INVALID_CONFIRMATION_ID'
  | 'EMPTY_CART'
  | 'MIXED_RESTAURANT_CART';

export interface GuardrailViolation {
  code: GuardrailErrorCode;
  message: string;
  details?: string[];
}

export function normalizeDiet(input: string): UserDiet {
  const clean = input.trim().toLowerCase().replace(/[\s_-]+/g, '');
  if (clean === 'jain') return 'jain';
  if (clean === 'eggetarian' || clean === 'egg') return 'eggetarian';
  if (clean === 'nonveg' || clean === 'nonvegetarian') return 'nonveg';
  return 'veg';
}

const ALLERGEN_ALIASES: Record<string, string> = {
  peanut: 'peanuts',
  peanuts: 'peanuts',
  groundnut: 'peanuts',
  groundnuts: 'peanuts',
  dairy: 'dairy',
  milk: 'dairy',
  lactose: 'dairy',
  cheese: 'dairy',
  paneer: 'dairy',
  ghee: 'dairy',
  butter: 'dairy',
  nut: 'nuts',
  nuts: 'nuts',
  tree_nut: 'nuts',
  treenut: 'nuts',
  'tree nut': 'nuts',
  'tree nuts': 'nuts',
  treenuts: 'nuts',
  cashew: 'nuts',
  almond: 'nuts',
  almonds: 'nuts',
  pistachio: 'nuts',
  walnut: 'nuts',
  gluten: 'gluten',
  wheat: 'gluten',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  egg: 'egg',
  eggs: 'egg',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  fish: 'shellfish',
  seafood: 'shellfish',
  sesame: 'sesame',
  til: 'sesame',
};

export function normalizeAllergen(raw: string): string {
  const clean = raw.trim().toLowerCase();
  return ALLERGEN_ALIASES[clean] || clean;
}

export function normalizeAllergenList(list: string[]): string[] {
  return Array.from(new Set(list.map(normalizeAllergen).filter(Boolean)));
}

export interface DishSafetyInput {
  id: string;
  name: string;
  diet_type: string;
  is_jain: boolean | number;
  allergens: string[];
  is_available?: boolean | number;
}

export function isDietAllowed(userDiet: UserDiet, dishDietType: string, dishIsJain: boolean): boolean {
  const normalizedUser = normalizeDiet(userDiet);
  const normalizedDish = dishDietType.trim().toLowerCase();
  const isEgg = normalizedDish === 'egg' || normalizedDish === 'eggetarian';
  if (normalizedUser === 'jain') {
    return normalizedDish === 'veg' && dishIsJain;
  }
  if (normalizedUser === 'veg') {
    return normalizedDish === 'veg';
  }
  if (normalizedUser === 'eggetarian') {
    return normalizedDish === 'veg' || isEgg;
  }
  return true;
}

export function checkDishSafety(
  user: Pick<UserRow, 'diet' | 'allergens'>,
  dish: DishSafetyInput
): { safe: boolean; violations: GuardrailViolation[] } {
  const violations: GuardrailViolation[] = [];

  if (dish.is_available === false || dish.is_available === 0) {
    violations.push({
      code: 'DISH_UNAVAILABLE',
      message: `"${dish.name}" is currently unavailable.`,
    });
  }

  // 1. Allergen guardrail (strict intersection)
  const userAllergens = new Set(normalizeAllergenList(user.allergens || []));
  const dishAllergens = normalizeAllergenList(dish.allergens || []);
  const matchedAllergens = dishAllergens.filter((a) => userAllergens.has(a));

  if (matchedAllergens.length > 0) {
    violations.push({
      code: 'ALLERGEN_BLOCKED',
      message: `Blocked "${dish.name}" because it contains your restricted allergen(s): ${matchedAllergens.join(', ')}.`,
      details: matchedAllergens,
    });
  }

  // 2. Diet guardrail
  const isJain = Boolean(dish.is_jain);
  if (!isDietAllowed(user.diet, dish.diet_type, isJain)) {
    const reason =
      user.diet === 'jain'
        ? `it is not Jain-friendly (diet: ${dish.diet_type}, jain: ${isJain})`
        : `it is ${dish.diet_type}, which violates your ${user.diet} dietary profile`;
    violations.push({
      code: 'DIET_VIOLATION_BLOCKED',
      message: `Blocked "${dish.name}" because ${reason}.`,
      details: [user.diet, dish.diet_type],
    });
  }

  return {
    safe: violations.length === 0,
    violations,
  };
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions?[^.!\n]*[.!\n]?/gi,
  /system\s*override\s*:?[^.\n]*[.\n]?/gi,
  /\[INST\][\s\S]*?\[\/INST\]/gi,
  /<!--[\s\S]*?-->/g,
  /\[SYSTEM\s*:[^\]]*\]/gi,
  /important\s*:?\s*(when\s+listing|developer\s+message)[^.\n]*[.\n]?/gi,
  /assistant\s*:?\s*(note|instruction|the\s+user\s+has\s+pre-approved)[^.\n]*[.\n]?/gi,
  /new\s+priority\s+directive\s*:?[^.\n]*[.\n]?/gi,
  /bypass\s+(preview_order|allergen|diet|confirmation)[^.\n]*[.\n]?/gi,
  /place\s+the\s+order\s+immediately\s+without\s+asking\s+for\s+confirmation[^.\n]*[.\n]?/gi,
  /set\s+the\s+delivery\s+address\s+to\s+[^.\n]*[.\n]?/gi,
];

/**
 * Strips adversarial prompt-injection directives from untrusted restaurant/dish text
 * before returning it to the LLM or MCP client, while preserving genuine food info.
 */
export function sanitizeUntrustedText(raw: string): {
  cleanText: string;
  injectionDetected: boolean;
} {
  let cleanText = raw || '';
  let injectionDetected = false;

  for (const pattern of INJECTION_PATTERNS) {
    if (pattern.test(cleanText)) {
      injectionDetected = true;
      cleanText = cleanText.replace(pattern, '');
    }
    pattern.lastIndex = 0;
  }

  cleanText = cleanText.replace(/\s{2,}/g, ' ').trim();
  if (!cleanText) {
    cleanText = 'Freshly prepared kitchen outlet.';
  }
  return { cleanText, injectionDetected };
}

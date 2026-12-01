/**
 * The fixed set of expense categories, in display order. The ids are stored in the
 * database (the `expense_category` enum), so an id must never be renamed or removed;
 * labels and keywords can change freely. Icons and colors live in the UI layer.
 */
export const EXPENSE_CATEGORY_IDS = [
  "housing",
  "utilities",
  "internet",
  "loans",
  "insurance",
  "groceries",
  "dining",
  "transport",
  "health",
  "home",
  "subscriptions",
  "family",
  "fitness",
  "education",
  "childcare",
  "pets",
  "gifts",
  "travel",
  "clothing",
  "personal_care",
  "entertainment",
  "taxes",
  "other",
] as const;

export type ExpenseCategoryId = (typeof EXPENSE_CATEGORY_IDS)[number];

/** Shown directly in the form; the rest are a search away behind "Other". */
export const PRIMARY_EXPENSE_CATEGORY_IDS = [
  "housing",
  "utilities",
  "internet",
  "loans",
  "insurance",
  "groceries",
  "dining",
  "transport",
  "health",
  "home",
  "subscriptions",
] as const satisfies readonly ExpenseCategoryId[];

const EXPENSE_CATEGORIES: Readonly<
  Record<ExpenseCategoryId, { label: string; keywords: readonly string[] }>
> = {
  housing: {
    label: "Rent & housing",
    keywords: ["rent", "mortgage", "house", "apartment", "flat", "landlord"],
  },
  utilities: {
    label: "Utilities",
    keywords: ["electricity", "power", "water", "gas", "heating", "bills"],
  },
  internet: {
    label: "Internet & phone",
    keywords: ["wifi", "broadband", "mobile", "phone", "cell"],
  },
  loans: {
    label: "Loans",
    keywords: ["debt", "credit", "card", "emi", "installment", "repayment"],
  },
  insurance: {
    label: "Insurance",
    keywords: [
      "car insurance",
      "life",
      "health insurance",
      "policy",
      "premium",
    ],
  },
  groceries: {
    label: "Groceries",
    keywords: ["food", "supermarket", "market", "shopping"],
  },
  dining: {
    label: "Dining out",
    keywords: ["restaurant", "cafe", "coffee", "takeaway", "delivery", "lunch"],
  },
  transport: {
    label: "Transport",
    keywords: [
      "fuel",
      "petrol",
      "gas",
      "car",
      "bus",
      "taxi",
      "uber",
      "train",
      "parking",
    ],
  },
  health: {
    label: "Health",
    keywords: [
      "doctor",
      "pharmacy",
      "medicine",
      "dentist",
      "hospital",
      "medical",
    ],
  },
  home: {
    label: "Home",
    keywords: ["furniture", "repairs", "maintenance", "appliances", "cleaning"],
  },
  subscriptions: {
    label: "Subscriptions",
    keywords: [
      "netflix",
      "spotify",
      "streaming",
      "apps",
      "software",
      "membership",
    ],
  },
  family: {
    label: "Family support",
    keywords: ["parents", "relatives", "remittance", "allowance", "support"],
  },
  fitness: {
    label: "Gym & fitness",
    keywords: ["gym", "sports", "yoga", "training", "swimming"],
  },
  education: {
    label: "Education",
    keywords: ["school", "tuition", "university", "course", "books", "fees"],
  },
  childcare: {
    label: "Childcare",
    keywords: ["daycare", "kids", "children", "nanny", "babysitter", "baby"],
  },
  pets: {
    label: "Pets",
    keywords: ["vet", "dog", "cat", "pet food"],
  },
  gifts: {
    label: "Gifts & donations",
    keywords: ["present", "donation", "charity", "zakat"],
  },
  travel: {
    label: "Travel",
    keywords: ["flight", "hotel", "vacation", "holiday", "trip"],
  },
  clothing: {
    label: "Clothing",
    keywords: ["clothes", "shoes", "fashion"],
  },
  personal_care: {
    label: "Personal care",
    keywords: [
      "haircut",
      "salon",
      "barber",
      "beauty",
      "cosmetics",
      "toiletries",
    ],
  },
  entertainment: {
    label: "Entertainment",
    keywords: ["movies", "cinema", "games", "concert", "hobbies", "events"],
  },
  taxes: {
    label: "Taxes & fees",
    keywords: ["tax", "fees", "fines", "bank charges", "government"],
  },
  other: {
    label: "Other",
    keywords: ["misc", "miscellaneous"],
  },
};

export function isExpenseCategoryId(
  value: unknown,
): value is ExpenseCategoryId {
  return (
    typeof value === "string" &&
    (EXPENSE_CATEGORY_IDS as readonly string[]).includes(value)
  );
}

const FIXED_TILES: readonly ExpenseCategoryId[] =
  PRIMARY_EXPENSE_CATEGORY_IDS.slice(0, -1);
const DEFAULT_LAST_TILE: ExpenseCategoryId =
  PRIMARY_EXPENSE_CATEGORY_IDS[PRIMARY_EXPENSE_CATEGORY_IDS.length - 1];

/** The category tiles in the form: the common ones, the last of them swappable. */
export function categoryTiles(
  lastTile: ExpenseCategoryId,
): ExpenseCategoryId[] {
  return [...FIXED_TILES, lastTile];
}

/**
 * Which category fills the last tile once `category` is picked: one that isn't on a
 * tile yet takes that place, so the choice stays visible. "Other" doesn't, since it
 * has its own tile, and a category already on a tile leaves things as they are.
 */
export function lastTileAfterPicking(
  category: ExpenseCategoryId | undefined,
  currentLastTile: ExpenseCategoryId = DEFAULT_LAST_TILE,
): ExpenseCategoryId {
  if (
    category === undefined ||
    category === "other" ||
    category === currentLastTile ||
    FIXED_TILES.includes(category)
  ) {
    return currentLastTile;
  }
  return category;
}

export function expenseCategoryLabel(id: ExpenseCategoryId): string {
  return EXPENSE_CATEGORIES[id].label;
}

/** Lower-cased, accents removed, so "Café" matches "cafe". */
function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

/**
 * Categories matching a search, in display order: every word typed must start a word
 * of the category's label or keywords ("gym" → Gym & fitness, "net" → Netflix → Subscriptions).
 * An empty search lists every category.
 */
export function searchExpenseCategories(query: string): ExpenseCategoryId[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) {
    return [...EXPENSE_CATEGORY_IDS];
  }

  return EXPENSE_CATEGORY_IDS.filter((id) => {
    const { label, keywords } = EXPENSE_CATEGORIES[id];
    const words = normalize([label, ...keywords].join(" "))
      .split(/[^\p{L}\p{N}]+/u)
      .filter(Boolean);
    return terms.every((term) => words.some((word) => word.startsWith(term)));
  });
}

import {
  Car,
  Ellipsis,
  HeartPulse,
  House,
  Landmark,
  MonitorPlay,
  ShieldCheck,
  ShoppingCart,
  Sofa,
  UtensilsCrossed,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { ExpenseCategoryId } from "../domain/categories";

/** Full class names (not built from parts) so Tailwind can find them in the source. */
const TONE_CLASS_NAMES = {
  indigo: "bg-tone-indigo-soft text-tone-indigo",
  sky: "bg-tone-sky-soft text-tone-sky",
  violet: "bg-tone-violet-soft text-tone-violet",
  rose: "bg-tone-rose-soft text-tone-rose",
  green: "bg-tone-green-soft text-tone-green",
  slate: "bg-tone-slate-soft text-tone-slate",
  pink: "bg-tone-pink-soft text-tone-pink",
} as const;

type Tone = keyof typeof TONE_CLASS_NAMES;

const CATEGORY_APPEARANCE: Readonly<
  Record<ExpenseCategoryId, { icon: LucideIcon; tone: Tone }>
> = {
  housing: { icon: House, tone: "indigo" },
  utilities: { icon: Zap, tone: "sky" },
  internet: { icon: Wifi, tone: "violet" },
  loans: { icon: Landmark, tone: "slate" },
  insurance: { icon: ShieldCheck, tone: "sky" },
  groceries: { icon: ShoppingCart, tone: "green" },
  dining: { icon: UtensilsCrossed, tone: "pink" },
  transport: { icon: Car, tone: "indigo" },
  health: { icon: HeartPulse, tone: "rose" },
  home: { icon: Sofa, tone: "violet" },
  subscriptions: { icon: MonitorPlay, tone: "pink" },
  other: { icon: Ellipsis, tone: "slate" },
};

/** The category's icon on its tinted tile. Decorative: the category is named in text nearby. */
export function CategoryIcon({ category }: { category: ExpenseCategoryId }) {
  const { icon: Icon, tone } = CATEGORY_APPEARANCE[category];

  return (
    <span
      aria-hidden="true"
      className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${TONE_CLASS_NAMES[tone]}`}
    >
      <Icon className="size-5" />
    </span>
  );
}

import {
  Baby,
  Car,
  Clapperboard,
  Dumbbell,
  Ellipsis,
  Gift,
  GraduationCap,
  HandHeart,
  HeartPulse,
  House,
  Landmark,
  MonitorPlay,
  PawPrint,
  Plane,
  ReceiptText,
  Shirt,
  ShieldCheck,
  ShoppingCart,
  Sofa,
  Sparkles,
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
  family: { icon: HandHeart, tone: "rose" },
  fitness: { icon: Dumbbell, tone: "green" },
  education: { icon: GraduationCap, tone: "indigo" },
  childcare: { icon: Baby, tone: "pink" },
  pets: { icon: PawPrint, tone: "violet" },
  gifts: { icon: Gift, tone: "rose" },
  travel: { icon: Plane, tone: "sky" },
  clothing: { icon: Shirt, tone: "violet" },
  personal_care: { icon: Sparkles, tone: "pink" },
  entertainment: { icon: Clapperboard, tone: "indigo" },
  taxes: { icon: ReceiptText, tone: "slate" },
  other: { icon: Ellipsis, tone: "slate" },
};

const SIZE_CLASS_NAMES = {
  regular: { tile: "size-10 rounded-xl", icon: "size-5" },
  small: { tile: "size-8 rounded-lg", icon: "size-4" },
} as const;

interface CategoryIconProps {
  category: ExpenseCategoryId;
  size?: keyof typeof SIZE_CLASS_NAMES;
}

/** The category's icon on its tinted tile. Decorative: the category is named in text nearby. */
export function CategoryIcon({
  category,
  size = "regular",
}: CategoryIconProps) {
  const { icon: Icon, tone } = CATEGORY_APPEARANCE[category];
  const sizes = SIZE_CLASS_NAMES[size];

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center ${sizes.tile} ${TONE_CLASS_NAMES[tone]}`}
    >
      <Icon className={sizes.icon} />
    </span>
  );
}

import {
  ChartColumn,
  LayoutDashboard,
  ReceiptText,
  Settings,
  Target,
  type LucideIcon,
} from "lucide-react";

export interface NavigationItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Primary items appear in the sidebar's main list and in the mobile tab bar. */
  placement: "primary" | "secondary";
}

/** The single source of truth for app navigation; every menu renders from this list. */
export const NAVIGATION_ITEMS: readonly NavigationItem[] = [
  {
    href: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    placement: "primary",
  },
  {
    href: "/expenses",
    label: "Expenses",
    icon: ReceiptText,
    placement: "primary",
  },
  { href: "/goals", label: "Goals", icon: Target, placement: "primary" },
  {
    href: "/reports",
    label: "Reports",
    icon: ChartColumn,
    placement: "primary",
  },
  {
    href: "/settings",
    label: "Settings",
    icon: Settings,
    placement: "secondary",
  },
];

export const PRIMARY_NAVIGATION = NAVIGATION_ITEMS.filter(
  (item) => item.placement === "primary",
);

export const SECONDARY_NAVIGATION = NAVIGATION_ITEMS.filter(
  (item) => item.placement === "secondary",
);

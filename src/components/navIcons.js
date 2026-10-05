import {
  Activity, Apple, Banknote, BarChart3, CalendarDays, ClipboardCheck, ClipboardList, Dumbbell,
  Gift, History, KeyRound, LayoutDashboard, ListChecks, Palette, Percent, Receipt, Ruler, Settings,
  ShoppingBag, Smartphone, Tag, TrendingUp, Users, UserRound, Utensils, UtensilsCrossed, WalletCards,
} from "lucide-react";

// نام آیکون در lib/navigation.js → کامپوننت lucide
export const NAV_ICONS = {
  Activity, Apple, Banknote, BarChart3, CalendarDays, ClipboardCheck, ClipboardList, Dumbbell,
  Gift, History, KeyRound, LayoutDashboard, ListChecks, Palette, Percent, Receipt, Ruler, Settings,
  ShoppingBag, Smartphone, Tag, TrendingUp, Users, UserRound, Utensils, UtensilsCrossed, WalletCards,
};

export function navIcon(name) {
  return NAV_ICONS[name] || LayoutDashboard;
}

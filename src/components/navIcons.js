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

export function NavIcon({ name, ...props }) {
  switch (name) {
    case "Activity": return <Activity {...props} />;
    case "Apple": return <Apple {...props} />;
    case "Banknote": return <Banknote {...props} />;
    case "BarChart3": return <BarChart3 {...props} />;
    case "CalendarDays": return <CalendarDays {...props} />;
    case "ClipboardCheck": return <ClipboardCheck {...props} />;
    case "ClipboardList": return <ClipboardList {...props} />;
    case "Dumbbell": return <Dumbbell {...props} />;
    case "Gift": return <Gift {...props} />;
    case "History": return <History {...props} />;
    case "KeyRound": return <KeyRound {...props} />;
    case "LayoutDashboard": return <LayoutDashboard {...props} />;
    case "ListChecks": return <ListChecks {...props} />;
    case "Palette": return <Palette {...props} />;
    case "Percent": return <Percent {...props} />;
    case "Receipt": return <Receipt {...props} />;
    case "Ruler": return <Ruler {...props} />;
    case "Settings": return <Settings {...props} />;
    case "ShoppingBag": return <ShoppingBag {...props} />;
    case "Smartphone": return <Smartphone {...props} />;
    case "Tag": return <Tag {...props} />;
    case "TrendingUp": return <TrendingUp {...props} />;
    case "Users": return <Users {...props} />;
    case "UserRound": return <UserRound {...props} />;
    case "Utensils": return <Utensils {...props} />;
    case "UtensilsCrossed": return <UtensilsCrossed {...props} />;
    case "WalletCards": return <WalletCards {...props} />;
    default: return <LayoutDashboard {...props} />;
  }
}

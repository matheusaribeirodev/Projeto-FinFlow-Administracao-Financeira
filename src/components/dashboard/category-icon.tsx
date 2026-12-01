import {
  Banknote,
  Briefcase,
  Building2,
  Car,
  Circle,
  Cloud,
  Coffee,
  FileText,
  Fuel,
  Gift,
  GraduationCap,
  Handshake,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Megaphone,
  Package,
  Percent,
  PiggyBank,
  Plane,
  Receipt,
  Repeat,
  Scale,
  Server,
  Shield,
  ShoppingCart,
  Smartphone,
  TrendingUp,
  Truck,
  UserRound,
  Users,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

/** Ícones disponíveis no seletor de categoria (nome Lucide → componente) */
export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  repeat: Repeat,
  cloud: Cloud,
  "trending-up": TrendingUp,
  banknote: Banknote,
  handshake: Handshake,
  "piggy-bank": PiggyBank,
  wallet: Wallet,
  users: Users,
  "user-round": UserRound,
  landmark: Landmark,
  percent: Percent,
  server: Server,
  laptop: Laptop,
  smartphone: Smartphone,
  wifi: Wifi,
  megaphone: Megaphone,
  "building-2": Building2,
  home: Home,
  zap: Zap,
  scale: Scale,
  "file-text": FileText,
  shield: Shield,
  plane: Plane,
  car: Car,
  fuel: Fuel,
  truck: Truck,
  package: Package,
  "shopping-cart": ShoppingCart,
  utensils: Utensils,
  coffee: Coffee,
  wrench: Wrench,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  gift: Gift,
  receipt: Receipt,
  circle: Circle,
};

export function CategoryIcon({ icon, color, className }: { icon?: string; color?: string; className?: string }) {
  const Icon = (icon && CATEGORY_ICONS[icon]) || Circle;
  return (
    <span
      className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg border", className)}
      style={color ? { backgroundColor: `${color}14`, borderColor: `${color}33`, color } : undefined}
      aria-hidden
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}

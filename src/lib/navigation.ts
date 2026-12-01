import {
  ArrowLeftRight,
  BarChart3,
  FolderKanban,
  Landmark,
  LayoutDashboard,
  Settings,
  Tags,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export const NAV_SECTIONS: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Visão geral", icon: LayoutDashboard },
      { href: "/transacoes", label: "Transações", icon: ArrowLeftRight },
      { href: "/contas", label: "Contas e cartões", icon: Landmark },
    ],
  },
  {
    title: "Organização",
    items: [
      { href: "/categorias", label: "Categorias", icon: Tags },
      { href: "/centros-de-custo", label: "Centros de custo", icon: FolderKanban },
      { href: "/relatorios", label: "Relatórios", icon: BarChart3 },
    ],
  },
  {
    items: [{ href: "/configuracoes", label: "Configurações", icon: Settings }],
  },
];

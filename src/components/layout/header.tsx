"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Building2,
  CalendarRange,
  Check,
  ChevronsUpDown,
  Loader2,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Plus,
  Sun,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PERIOD_OPTIONS, parsePeriod } from "@/lib/period";
import { logout } from "@/server/actions/auth";
import { switchOrganizationAction } from "@/server/actions/settings";
import { CreateOrganizationDialog } from "./organization-dialog";

/** Páginas em que o seletor de período tem efeito */
const PERIOD_PAGES = ["/dashboard", "/categorias", "/centros-de-custo", "/relatorios"];

export interface HeaderProps {
  onOpenMobile: () => void;
  organizations: { id: string; name: string; document?: string }[];
  activeOrganizationId: string;
  user: { name: string; email: string; isDemo: boolean };
}

export function Header({ onOpenMobile, organizations, activeOrganizationId, user }: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/80 px-4 backdrop-blur supports-[backdrop-filter]:bg-background/70 sm:px-6">
      <Button variant="ghost" size="icon" className="-ml-2 lg:hidden" onClick={onOpenMobile} aria-label="Abrir menu">
        <Menu />
      </Button>

      <OrganizationSwitcher organizations={organizations} activeId={activeOrganizationId} />

      <div className="ml-auto flex items-center gap-1.5">
        <PeriodSelectorSlot />
        <ThemeToggle />
        <UserMenu user={user} />
      </div>
    </header>
  );
}

function OrganizationSwitcher({ organizations, activeId }: { organizations: HeaderProps["organizations"]; activeId: string }) {
  const active = organizations.find((o) => o.id === activeId) ?? organizations[0];
  const [creating, setCreating] = useState(false);
  const [pending, startTransition] = useTransition();

  const switchTo = (id: string) => {
    if (id === activeId) return;
    startTransition(async () => {
      const res = await switchOrganizationAction(id);
      if (res.ok) toast.success(`Agora em ${organizations.find((o) => o.id === id)?.name}`);
      else toast.error(res.error);
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button className="flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-sm font-medium hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[hsl(var(--brand)/0.12)] text-[11px] font-semibold text-[hsl(var(--brand))]">
              {pending ? <Loader2 className="h-3 w-3 animate-spin" /> : active?.name.slice(0, 1)}
            </span>
            <span className="hidden max-w-[220px] truncate sm:inline">{active?.name}</span>
            <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>Organizações</DropdownMenuLabel>
          {organizations.map((o) => (
            <DropdownMenuItem key={o.id} onSelect={() => switchTo(o.id)}>
              <Building2 className="text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="truncate">{o.name}</p>
                {o.document && <p className="text-[11px] text-muted-foreground">{o.document}</p>}
              </div>
              {o.id === activeId && <Check className="text-foreground" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setCreating(true)}>
            <Plus className="text-muted-foreground" /> Nova organização
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <CreateOrganizationDialog open={creating} onOpenChange={setCreating} />
    </>
  );
}

function PeriodSelectorSlot() {
  const pathname = usePathname();
  return PERIOD_PAGES.some((p) => pathname.startsWith(p)) ? <PeriodSelector /> : null;
}

function PeriodSelector() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const period = parsePeriod(params.get("period") ?? undefined, pathname.startsWith("/relatorios") ? "6m" : "month");
  const label = PERIOD_OPTIONS.find((o) => o.value === period)?.label;

  const onChange = (value: string) => {
    const next = new URLSearchParams(params);
    next.set("period", value);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`, { scroll: false }));
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2" aria-label="Selecionar período">
          {pending ? <Loader2 className="animate-spin" /> : <CalendarRange className="text-muted-foreground" />}
          <span className="hidden sm:inline">{label}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Período</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={period} onValueChange={onChange}>
          {PERIOD_OPTIONS.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>
              {o.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Alternar tema">
          <Sun className="rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0" />
          <Moon className="absolute rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light"><Sun className="mr-2 h-4 w-4" />Claro</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark"><Moon className="mr-2 h-4 w-4" />Escuro</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system"><Monitor className="mr-2 h-4 w-4" />Sistema</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserMenu({ user }: { user: HeaderProps["user"] }) {
  const initials = user.name.split(" ").map((p) => p[0]).slice(0, 2).join("");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          className="ml-1 grid h-8 w-8 place-items-center rounded-full bg-secondary text-xs font-semibold ring-1 ring-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Menu do usuário"
        >
          {initials}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <div className="px-2 py-1.5">
          <p className="text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-muted-foreground">{user.email}</p>
          {user.isDemo && (
            <span className="mt-1.5 inline-block rounded bg-[hsl(var(--brand)/0.12)] px-1.5 py-0.5 text-[10px] font-medium text-[hsl(var(--brand))]">
              Modo demonstração
            </span>
          )}
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/configuracoes">
            <UserRound className="text-muted-foreground" /> Meu perfil
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => logout()}>
          <LogOut className="text-muted-foreground" /> Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

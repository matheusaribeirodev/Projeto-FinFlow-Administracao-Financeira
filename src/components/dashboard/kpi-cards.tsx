import { ArrowDownRight, ArrowUpRight, Minus, type LucideIcon, Landmark, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn, formatCurrency, formatPercentDelta } from "@/lib/utils";
import type { DashboardOverview, Kpi } from "@/server/services/dashboard.service";

interface KpiDef {
  label: string;
  kpi: Kpi;
  icon: LucideIcon;
  /** true quando "subir" é bom (receita, lucro). Para despesas é false. */
  upIsGood: boolean;
  hint?: string;
}

export function KpiCards({ kpis, periodLabel }: { kpis: DashboardOverview["kpis"]; periodLabel: string }) {
  const items: KpiDef[] = [
    { label: "Saldo consolidado", kpi: kpis.balance, icon: Landmark, upIsGood: true, hint: "Contas e investimentos" },
    { label: "Receitas", kpi: kpis.income, icon: TrendingUp, upIsGood: true, hint: periodLabel },
    { label: "Despesas", kpi: kpis.expense, icon: TrendingDown, upIsGood: false, hint: periodLabel },
    {
      label: "Lucro líquido",
      kpi: kpis.net,
      icon: Wallet,
      upIsGood: true,
      hint: kpis.net.margin != null ? `Margem de ${(kpis.net.margin * 100).toFixed(1).replace(".", ",")}%` : periodLabel,
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {items.map((item) => (
        <KpiCard key={item.label} {...item} />
      ))}
    </div>
  );
}

function KpiCard({ label, kpi, icon: Icon, upIsGood, hint }: KpiDef) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground/70" aria-hidden />
      </div>
      <p className={cn("tabular mt-3 text-2xl font-semibold tracking-tight", kpi.value < 0 && "text-expense")}>{formatCurrency(kpi.value)}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <DeltaBadge delta={kpi.delta} upIsGood={upIsGood} />
        <span className="text-muted-foreground">{hint}</span>
      </div>
    </Card>
  );
}

/** Variação com ícone + texto (cor nunca é o único sinal) */
function DeltaBadge({ delta, upIsGood }: { delta: number | null; upIsGood: boolean }) {
  if (delta == null || !Number.isFinite(delta)) {
    return (
      <span className="inline-flex items-center gap-1 text-muted-foreground" title="Sem dados no período anterior">
        <Minus className="h-3 w-3" /> sem comparativo
      </span>
    );
  }
  const up = delta > 0;
  const flat = Math.abs(delta) < 0.0005;
  const good = flat ? null : up === upIsGood;
  const Icon = flat ? Minus : up ? ArrowUpRight : ArrowDownRight;
  return (
    <span
      className={cn(
        "tabular inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 font-medium",
        good === true && "bg-[hsl(var(--income)/0.1)] text-income",
        good === false && "bg-[hsl(var(--expense)/0.1)] text-expense",
        good === null && "bg-muted text-muted-foreground",
      )}
      aria-label={`${up ? "Alta" : "Queda"} de ${formatPercentDelta(Math.abs(delta))} em relação ao período anterior`}
    >
      <Icon className="h-3 w-3" aria-hidden />
      {formatPercentDelta(delta)}
    </span>
  );
}

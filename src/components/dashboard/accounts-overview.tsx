import Link from "next/link";
import { ArrowRight, Banknote, CreditCard, Landmark, PiggyBank } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn, formatCurrency } from "@/lib/utils";
import type { DashboardOverview } from "@/server/services/dashboard.service";

const TYPE_META: Record<string, { label: string; icon: typeof Landmark }> = {
  CHECKING: { label: "Conta corrente", icon: Landmark },
  SAVINGS: { label: "Poupança", icon: PiggyBank },
  CASH: { label: "Caixa físico", icon: Banknote },
  INVESTMENT: { label: "Investimento", icon: PiggyBank },
  CREDIT_CARD: { label: "Cartão de crédito", icon: CreditCard },
};

export function AccountsOverview({ accounts }: { accounts: DashboardOverview["accounts"] }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between space-y-0">
        <div className="space-y-1">
          <CardTitle>Contas e cartões</CardTitle>
          <CardDescription>Saldos atualizados</CardDescription>
        </div>
        <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground">
          <Link href="/contas">
            Gerenciar <ArrowRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="grid gap-1 pt-3 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-1">
        {accounts.map((a) => {
          const meta = TYPE_META[a.type] ?? TYPE_META.CHECKING;
          const isCard = a.type === "CREDIT_CARD";
          const used = isCard ? Math.max(0, -a.balance) : 0;
          const usage = isCard && a.creditLimit ? Math.min(1, used / a.creditLimit) : 0;
          return (
            <div key={a.id} className="rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/60">
              <div className="flex items-center gap-3">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border bg-background" aria-hidden>
                  <meta.icon className="h-4 w-4 text-muted-foreground" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{meta.label}</p>
                </div>
                <div className="text-right">
                  <p className={cn("tabular text-sm font-medium", !isCard && a.balance < 0 && "text-expense")}>
                    {formatCurrency(isCard ? used : a.balance)}
                  </p>
                  {isCard && <p className="text-[11px] text-muted-foreground">fatura em aberto</p>}
                </div>
              </div>
              {isCard && a.creditLimit && (
                <div className="mt-2.5 pl-11">
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={a.creditLimit}
                    aria-valuenow={used}
                    aria-label="Limite utilizado"
                  >
                    <div className="h-full rounded-full bg-foreground/70" style={{ width: `${usage * 100}%` }} />
                  </div>
                  <p className="tabular mt-1 text-[11px] text-muted-foreground">
                    {Math.round(usage * 100)}% de {formatCurrency(a.creditLimit)} utilizado
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

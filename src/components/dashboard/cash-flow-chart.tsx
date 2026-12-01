"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from "recharts";
import { BarChart3 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FLOW_COLORS } from "@/lib/chart-palette";
import { cn, formatCurrency, formatCurrencyCompact } from "@/lib/utils";
import type { DashboardOverview } from "@/server/services/dashboard.service";

type Row = DashboardOverview["cashFlow"][number];

export function CashFlowChart({ data }: { data: Row[] }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const mode = mounted && resolvedTheme === "dark" ? "dark" : "light";

  const incomeColor = FLOW_COLORS.income[mode];
  const expenseColor = FLOW_COLORS.expense[mode];
  const totalNet = data.reduce((s, d) => s + d.net, 0);
  const empty = data.every((d) => d.income === 0 && d.expense === 0);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-row items-start justify-between gap-4 space-y-0">
        <div className="space-y-1">
          <CardTitle>Fluxo de caixa</CardTitle>
          <CardDescription>Entradas e saídas realizadas · últimos 6 meses</CardDescription>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Resultado acumulado</p>
          <p className={cn("tabular text-sm font-semibold", totalNet < 0 ? "text-expense" : "text-foreground")}>{formatCurrency(totalNet)}</p>
        </div>
      </CardHeader>

      <CardContent className="relative flex flex-1 flex-col gap-3 pt-4">
        {/* Legenda sempre presente (≥ 2 séries) */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <LegendDot color={incomeColor} label="Entradas" />
          <LegendDot color={expenseColor} label="Saídas" />
        </div>

        <div className="relative min-h-[260px] w-full flex-1 sm:min-h-[280px]">
          {empty && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 text-center text-sm text-muted-foreground">
              <BarChart3 className="h-5 w-5" />
              Sem entradas ou saídas realizadas nos últimos 6 meses.
            </div>
          )}
          {mounted && !empty && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} barGap={2} barCategoryGap="30%" margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="0" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }} dy={6} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={64}
                  tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                  tickFormatter={(v: number) => formatCurrencyCompact(v)}
                />
                <Tooltip cursor={{ fill: "hsl(var(--muted))", opacity: 0.6 }} content={<FlowTooltip incomeColor={incomeColor} expenseColor={expenseColor} />} />
                <Bar dataKey="income" name="Entradas" fill={incomeColor} radius={[4, 4, 0, 0]} maxBarSize={22} />
                <Bar dataKey="expense" name="Saídas" fill={expenseColor} radius={[4, 4, 0, 0]} maxBarSize={22} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Tabela acessível (leitores de tela / alternativa à cor) */}
        <div className="sr-only">
        <table>
          <caption>Fluxo de caixa mensal</caption>
          <thead>
            <tr><th>Mês</th><th>Entradas</th><th>Saídas</th><th>Resultado</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.key}><td>{d.label}</td><td>{formatCurrency(d.income)}</td><td>{formatCurrency(d.expense)}</td><td>{formatCurrency(d.net)}</td></tr>
            ))}
          </tbody>
        </table>
        </div>
      </CardContent>
    </Card>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-[3px]" style={{ backgroundColor: color }} aria-hidden />
      {label}
    </span>
  );
}

function FlowTooltip({ active, payload, label, incomeColor, expenseColor }: TooltipProps<number, string> & { incomeColor: string; expenseColor: string }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as Row;
  return (
    <div className="min-w-[180px] rounded-lg border bg-popover px-3 py-2.5 text-xs shadow-lg">
      <p className="mb-2 font-medium capitalize">{label}</p>
      <div className="space-y-1">
        <TooltipRow color={incomeColor} label="Entradas" value={row.income} />
        <TooltipRow color={expenseColor} label="Saídas" value={row.expense} />
      </div>
      <div className="mt-2 flex justify-between border-t pt-2 font-medium">
        <span>Resultado</span>
        <span className={cn("tabular", row.net < 0 && "text-expense")}>{formatCurrency(row.net)}</span>
      </div>
    </div>
  );
}

function TooltipRow({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
        <span className="h-2 w-2 rounded-[2px]" style={{ backgroundColor: color }} />
        {label}
      </span>
      <span className="tabular text-foreground">{formatCurrency(value)}</span>
    </div>
  );
}

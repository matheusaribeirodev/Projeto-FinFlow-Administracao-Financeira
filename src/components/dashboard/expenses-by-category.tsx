"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip, type TooltipProps } from "recharts";
import { PieChartIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { OTHER_COLOR, seriesColor } from "@/lib/chart-palette";
import { formatCurrency, formatCurrencyCompact } from "@/lib/utils";
import type { CategorySlice, DashboardOverview } from "@/server/services/dashboard.service";

const pct = (v: number) => `${(v * 100).toFixed(1).replace(".", ",")}%`;

export function ExpensesByCategory({ data, periodLabel }: { data: DashboardOverview["expensesByCategory"]; periodLabel: string }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const mode = mounted && resolvedTheme === "dark" ? "dark" : "light";
  const colorOf = (s: CategorySlice) => (s.color ? seriesColor(s.color, mode) : OTHER_COLOR[mode]);

  return (
    <Card className="flex flex-col">
      <CardHeader>
        <CardTitle>Despesas por categoria</CardTitle>
        <CardDescription>{periodLabel}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-5 pt-4">
        {data.total === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <PieChartIcon className="h-6 w-6" />
            Nenhuma despesa paga no período.
          </div>
        ) : (
          <>
            <div className="relative mx-auto h-[180px] w-[180px]">
              {mounted && (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.slices}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={62}
                      outerRadius={86}
                      paddingAngle={1.5}
                      stroke="hsl(var(--card))"
                      strokeWidth={2}
                      startAngle={90}
                      endAngle={-270}
                      isAnimationActive={false}
                    >
                      {data.slices.map((s) => (
                        <Cell key={s.id} fill={colorOf(s)} />
                      ))}
                    </Pie>
                    <Tooltip content={<SliceTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              )}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] text-muted-foreground">Total</span>
                <span className="tabular text-base font-semibold">{formatCurrencyCompact(data.total)}</span>
              </div>
            </div>

            {/* Rótulos diretos: nome + valor + %, identidade nunca só por cor */}
            <ul className="space-y-2.5 text-sm">
              {data.slices.map((s) => (
                <li key={s.id} className="flex items-center gap-2.5">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: colorOf(s) }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate">{s.name}</span>
                  <span className="tabular text-muted-foreground">{formatCurrencyCompact(s.value)}</span>
                  <span className="tabular w-12 text-right text-xs text-muted-foreground">{pct(s.share)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function SliceTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const s = payload[0].payload as CategorySlice;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-lg">
      <p className="font-medium">{s.name}</p>
      <p className="tabular text-muted-foreground">
        {formatCurrency(s.value)} · {pct(s.share)}
      </p>
    </div>
  );
}

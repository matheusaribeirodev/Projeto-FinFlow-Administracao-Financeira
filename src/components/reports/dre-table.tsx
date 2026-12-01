"use client";

import { Fragment, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn, formatCurrency } from "@/lib/utils";
import type { DreReport } from "@/server/services/reports.service";

const pct = (v: number | null | undefined) => (v == null ? "—" : `${(v * 100).toFixed(1).replace(".", ",")}%`);

export function DreTable({ report }: { report: DreReport }) {
  const [open, setOpen] = useState<Set<string>>(new Set(["OPERATING_EXPENSES"]));
  const toggle = (k: string) =>
    setOpen((s) => {
      const n = new Set(s);
      n.has(k) ? n.delete(k) : n.add(k);
      return n;
    });
  const allOpen = report.lines.filter((l) => l.children?.length).every((l) => open.has(l.key));

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b px-5 py-3">
        <p className="text-sm font-semibold">Demonstrativo do Resultado</p>
        <button
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={() => setOpen(allOpen ? new Set() : new Set(report.lines.filter((l) => l.children?.length).map((l) => l.key)))}
        >
          {allOpen ? "Recolher tudo" : "Expandir tudo"}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="sticky left-0 z-10 min-w-[240px] bg-muted/40 px-5 py-2.5 text-left font-medium backdrop-blur">Conta</th>
              {report.months.map((m) => (
                <th key={m.key} className="whitespace-nowrap px-3 py-2.5 text-right font-medium capitalize">
                  {m.label}
                </th>
              ))}
              <th className="whitespace-nowrap px-5 py-2.5 text-right font-semibold text-foreground">Total</th>
            </tr>
          </thead>
          <tbody>
            {report.lines.map((line) => {
              const isSub = line.kind === "subtotal" || line.kind === "result";
              const expandable = !!line.children?.length;
              const expanded = open.has(line.key);
              return (
                <Fragment key={line.key}>
                  <tr
                    className={cn(
                      "border-b",
                      isSub && "bg-muted/30 font-semibold",
                      line.kind === "result" && "border-t-2 border-t-foreground/20 bg-muted/60 text-base",
                    )}
                  >
                    <td className={cn("sticky left-0 z-10 px-5 py-2.5", isSub ? "bg-muted/60 backdrop-blur" : "bg-card")}>
                      {expandable ? (
                        <button className="inline-flex items-center gap-1.5 text-left font-medium" onClick={() => toggle(line.key)} aria-expanded={expanded}>
                          <ChevronRight className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", expanded && "rotate-90")} />
                          {line.label}
                        </button>
                      ) : (
                        <span className={cn(!isSub && "pl-5 font-medium")}>{line.label}</span>
                      )}
                    </td>
                    {line.values.map((v, i) => (
                      <td key={i} className={cn("tabular whitespace-nowrap px-3 py-2.5 text-right", v < 0 && isSub && "text-expense")}>
                        <span className="block">{formatCurrency(v)}</span>
                        {isSub && <span className="block text-[10px] font-normal text-muted-foreground">{pct(line.margin?.[i])}</span>}
                      </td>
                    ))}
                    <td className={cn("tabular whitespace-nowrap px-5 py-2.5 text-right font-semibold", line.total < 0 && isSub && "text-expense")}>
                      {formatCurrency(line.total)}
                    </td>
                  </tr>
                  {expandable &&
                    expanded &&
                    line.children!.map((c) => (
                      <tr key={c.key} className="border-b text-muted-foreground">
                        <td className="sticky left-0 z-10 bg-card py-2 pl-12 pr-5">{c.label}</td>
                        {c.values.map((v, i) => (
                          <td key={i} className="tabular whitespace-nowrap px-3 py-2 text-right">
                            {formatCurrency(v)}
                          </td>
                        ))}
                        <td className="tabular whitespace-nowrap px-5 py-2 text-right">{formatCurrency(c.total)}</td>
                      </tr>
                    ))}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="border-t px-5 py-3 text-xs text-muted-foreground">
        Regime de competência · inclui lançamentos pagos e a pagar · transferências entre contas não entram no resultado. Percentuais sobre a receita líquida.
      </p>
    </Card>
  );
}

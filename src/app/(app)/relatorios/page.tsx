import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { DreTable } from "@/components/reports/dre-table";
import { ExportMenu } from "@/components/transactions/export-menu";
import { Card } from "@/components/ui/card";
import { parsePeriod, resolvePeriod } from "@/lib/period";
import { cn, formatCurrency } from "@/lib/utils";
import { buildDre } from "@/server/services/reports.service";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Relatórios" };
export const dynamic = "force-dynamic";

export default async function ReportsPage({ searchParams }: { searchParams: { period?: string } }) {
  const { repo, organizationId } = await getAppContext();
  const key = parsePeriod(searchParams.period, "6m");
  const { current, label } = resolvePeriod(key);
  const report = await buildDre(repo, organizationId, current);

  const line = (k: string) => report.lines.find((l) => l.key === k)?.total ?? 0;
  const netRevenue = line("net_revenue");
  const ebit = line("ebit");
  const net = line("net");
  const pct = (v: number) => (netRevenue ? `${((v / netRevenue) * 100).toFixed(1).replace(".", ",")}% da receita líquida` : "—");

  return (
    <PageContainer>
      <PageHeader
        title="Relatórios"
        description={`DRE simplificada · ${label} · regime de competência`}
        actions={<ExportMenu endpoint="/api/export/dre" extra={{ period: key }} label="Exportar DRE" />}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi label="Receita líquida" value={netRevenue} hint={`Receita bruta ${formatCurrency(line("GROSS_REVENUE"))}`} />
        <Kpi label="Resultado operacional" value={ebit} hint={pct(ebit)} />
        <Kpi label="Lucro líquido" value={net} hint={pct(net)} />
      </div>

      <DreTable report={report} />
    </PageContainer>
  );
}

function Kpi({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className={cn("tabular mt-3 text-2xl font-semibold tracking-tight", value < 0 && "text-expense")}>{formatCurrency(value)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}

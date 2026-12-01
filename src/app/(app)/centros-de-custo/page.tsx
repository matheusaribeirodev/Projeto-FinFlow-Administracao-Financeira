import type { Metadata } from "next";
import { CostCentersView } from "@/components/cost-centers/cost-centers-view";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { parsePeriod, resolvePeriod } from "@/lib/period";
import { costCenterReport } from "@/server/services/reports.service";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Centros de custo" };
export const dynamic = "force-dynamic";

export default async function CostCentersPage({ searchParams }: { searchParams: { period?: string } }) {
  const { repo, organizationId } = await getAppContext();
  const { current, label } = resolvePeriod(parsePeriod(searchParams.period));
  const [report, centers] = await Promise.all([costCenterReport(repo, organizationId, current), repo.listCostCenters(organizationId)]);
  const budgets = new Map(centers.map((c) => [c.id, c.budget]));

  return (
    <PageContainer>
      <PageHeader title="Centros de custo" description="Rentabilidade e consumo de orçamento por projeto ou departamento." />
      <CostCentersView
        rows={report.rows.map((r) => ({ ...r, monthlyBudget: budgets.get(r.id) }))}
        unassigned={report.unassigned}
        periodLabel={label}
        months={report.months}
      />
    </PageContainer>
  );
}

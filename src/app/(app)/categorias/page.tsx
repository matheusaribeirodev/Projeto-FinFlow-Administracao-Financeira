import type { Metadata } from "next";
import { CategoriesView } from "@/components/categories/categories-view";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { parsePeriod, resolvePeriod } from "@/lib/period";
import { categoryTotals } from "@/server/services/reports.service";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Categorias" };
export const dynamic = "force-dynamic";

export default async function CategoriesPage({ searchParams }: { searchParams: { period?: string } }) {
  const { repo, organizationId } = await getAppContext();
  const { current, label } = resolvePeriod(parsePeriod(searchParams.period));
  const [categories, totals] = await Promise.all([repo.listCategories(organizationId), categoryTotals(repo, organizationId, current)]);

  const rows = categories
    .filter((c) => !c.archived)
    .map((c) => ({ id: c.id, name: c.name, type: c.type, color: c.color, icon: c.icon, dreGroup: c.dreGroup, ...(totals.get(c.id) ?? { total: 0, count: 0 }) }));

  return (
    <PageContainer>
      <PageHeader title="Categorias" description="Personalize cores, ícones e o grupo do DRE de cada categoria." />
      <CategoriesView categories={rows} periodLabel={label} />
    </PageContainer>
  );
}

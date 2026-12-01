import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { AccountsOverview } from "@/components/dashboard/accounts-overview";
import { CashFlowChart } from "@/components/dashboard/cash-flow-chart";
import { ExpensesByCategory } from "@/components/dashboard/expenses-by-category";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { RecentTransactions, UpcomingBills } from "@/components/dashboard/transaction-lists";
import { ExportMenu } from "@/components/transactions/export-menu";
import { NewTransactionButton } from "@/components/transactions/transaction-sheet";
import { toDateKey } from "@/lib/dates";
import { parsePeriod } from "@/lib/period";
import { formatDate } from "@/lib/utils";
import { getDashboardOverview } from "@/server/services/dashboard.service";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Visão geral" };
export const dynamic = "force-dynamic";

export default async function DashboardPage({ searchParams }: { searchParams: { period?: string } }) {
  const period = parsePeriod(searchParams.period);
  const { repo, organizationId } = await getAppContext();
  const data = await getDashboardOverview(repo, organizationId, period);

  const rangeLabel = `${formatDate(data.period.from, { day: "2-digit", month: "short" })} – ${formatDate(data.period.to, { day: "2-digit", month: "short", year: "numeric" })}`;

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Visão geral</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.organizationName} · {rangeLabel}
          </p>
        </div>
        <div className="flex gap-2">
          <ExportMenu
            endpoint="/api/export/transactions"
            extra={{ from: toDateKey(data.period.from), to: toDateKey(data.period.to), sort: "dueDate", dir: "asc" }}
          />
          <NewTransactionButton size="sm">
            <Plus /> Nova transação
          </NewTransactionButton>
        </div>
      </div>

      <KpiCards kpis={data.kpis} periodLabel={data.period.label} />

      <div className="grid gap-4 lg:grid-cols-3 [&>*]:min-w-0">
        <div className="lg:col-span-2 [&>*]:h-full">
          <CashFlowChart data={data.cashFlow} />
        </div>
        <ExpensesByCategory data={data.expensesByCategory} periodLabel={data.period.label} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3 [&>*]:min-w-0">
        <UpcomingBills rows={data.upcoming} />
        <RecentTransactions rows={data.recent} />
        <div className="lg:col-span-2 2xl:col-span-1">
          <AccountsOverview accounts={data.accounts} />
        </div>
      </div>
    </div>
  );
}

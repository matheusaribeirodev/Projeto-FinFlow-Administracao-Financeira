import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { ExportMenu } from "@/components/transactions/export-menu";
import { TransactionFilters } from "@/components/transactions/transaction-filters";
import { NewTransactionButton } from "@/components/transactions/transaction-sheet";
import { TransactionsTable } from "@/components/transactions/transactions-table";
import { Card } from "@/components/ui/card";
import { parseTransactionQuery } from "@/lib/transaction-query";
import { cn, formatCurrency } from "@/lib/utils";
import { getFormOptions, listTransactions } from "@/server/services/transactions.service";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Transações" };
export const dynamic = "force-dynamic";

export default async function TransactionsPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const { repo, organizationId } = await getAppContext();
  const query = parseTransactionQuery(searchParams);
  const [result, options] = await Promise.all([listTransactions(repo, organizationId, query), getFormOptions(repo, organizationId)]);
  const balance = result.totals.income - result.totals.expense;

  return (
    <PageContainer>
      <PageHeader
        title="Transações"
        description="Contas a pagar e a receber, transferências, parcelas e recorrências."
        actions={
          <>
            <ExportMenu endpoint="/api/export/transactions" />
            <NewTransactionButton size="sm">
              <Plus /> Nova transação
            </NewTransactionButton>
          </>
        }
      />

      <TransactionFilters options={options} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Summary label="Lançamentos" value={String(result.total)} />
        <Summary label="Receitas" value={formatCurrency(result.totals.income)} tone="income" />
        <Summary label="Despesas" value={formatCurrency(result.totals.expense)} />
        <Summary label="Saldo do filtro" value={formatCurrency(balance)} tone={balance < 0 ? "expense" : undefined} />
      </div>

      <TransactionsTable
        rows={result.rows}
        total={result.total}
        page={result.page}
        pageCount={result.pageCount}
        pageSize={query.pageSize}
        sort={query.sort}
        dir={query.dir}
      />
    </PageContainer>
  );
}

function Summary({ label, value, tone }: { label: string; value: string; tone?: "income" | "expense" }) {
  return (
    <Card className="px-4 py-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={cn("tabular mt-1 truncate text-base font-semibold", tone === "income" && "text-income", tone === "expense" && "text-expense")}>{value}</p>
    </Card>
  );
}

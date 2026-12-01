import type { Metadata } from "next";
import { AccountsView } from "@/components/accounts/accounts-view";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { listAccounts } from "@/server/services/accounts.service";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Contas e cartões" };
export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const { repo, organizationId } = await getAppContext();
  const { accounts, totals } = await listAccounts(repo, organizationId);

  return (
    <PageContainer>
      <PageHeader title="Contas e cartões" description="Saldos calculados automaticamente a partir dos lançamentos efetivados." />
      <AccountsView accounts={accounts} totals={totals} />
    </PageContainer>
  );
}

import { AppShell } from "@/components/layout/app-shell";
import { TransactionSheetProvider } from "@/components/transactions/transaction-sheet";
import { getFormOptions } from "@/server/services/transactions.service";
import { getAppContext } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const ctx = await getAppContext();
  const options = await getFormOptions(ctx.repo, ctx.organizationId);

  return (
    <TransactionSheetProvider options={options}>
      <AppShell organizations={ctx.organizations} activeOrganizationId={ctx.organizationId} user={ctx.user}>
        {children}
      </AppShell>
    </TransactionSheetProvider>
  );
}

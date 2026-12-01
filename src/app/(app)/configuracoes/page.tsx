import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { SettingsForms } from "@/components/settings/settings-forms";
import { getAppContext } from "@/server/session";

export const metadata: Metadata = { title: "Configurações" };
export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { organizations, organizationId, user } = await getAppContext();
  const org = organizations.find((o) => o.id === organizationId)!;

  return (
    <PageContainer>
      <PageHeader title="Configurações" description="Empresa, perfil e dados da sessão." />
      <SettingsForms
        key={`${org.id}-${org.name}-${user.email}`}
        organization={{ name: org.name, document: org.document }}
        user={user}
        demoMode={process.env.DATA_SOURCE !== "prisma"}
      />
    </PageContainer>
  );
}

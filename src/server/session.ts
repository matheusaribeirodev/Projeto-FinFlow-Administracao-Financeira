import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { FinanceRepository } from "@/server/repositories/finance.repository";
import { MockFinanceRepository } from "@/server/repositories/mock-finance.repository";
import { getWorkspace } from "@/server/store/demo-store";
import type { Organization } from "@/types/finance";

export const SESSION_COOKIE = "ff_session";
export const ORG_COOKIE = "ff_org";

export interface SessionCookie {
  sid: string;
  name: string;
  email: string;
  demo: boolean;
}

export interface AppContext {
  sid: string;
  user: { name: string; email: string; isDemo: boolean };
  repo: FinanceRepository;
  organizationId: string;
  organizations: Organization[];
}

export function encodeSession(s: SessionCookie) {
  return Buffer.from(JSON.stringify(s), "utf8").toString("base64url");
}

export function readSessionCookie(): SessionCookie | null {
  const raw = cookies().get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    if (typeof parsed?.sid === "string" && typeof parsed?.email === "string") return parsed as SessionCookie;
  } catch {
    /* cookie inválido → trata como deslogado */
  }
  return null;
}

/**
 * Contexto da requisição: usuário, repositório e organização ativa.
 * Memoizado por requisição com React.cache.
 *
 * Modo demo (padrão): sessão em cookie + dados em memória por visitante.
 * DATA_SOURCE=prisma: mesmo fluxo, mas o usuário é buscado/criado no PostgreSQL.
 * Em produção, troque a leitura do cookie por `await auth()` do Auth.js.
 */
export const getAppContext = cache(async (): Promise<AppContext> => {
  const session = readSessionCookie();
  if (!session) redirect("/login");

  let repo: FinanceRepository;
  let user: AppContext["user"];

  if (process.env.DATA_SOURCE === "prisma") {
    const [{ prisma }, { PrismaFinanceRepository }] = await Promise.all([
      import("@/server/db"),
      import("@/server/repositories/prisma-finance.repository"),
    ]);
    const dbUser = await prisma.user.upsert({
      where: { email: session.email },
      update: {},
      create: { email: session.email, name: session.name, isDemo: session.demo },
    });
    repo = new PrismaFinanceRepository(dbUser.id);
    user = { name: dbUser.name ?? session.name, email: dbUser.email, isDemo: dbUser.isDemo };
  } else {
    const ws = getWorkspace(session.sid, { name: session.name, email: session.email });
    repo = new MockFinanceRepository(ws);
    user = { ...ws.user, isDemo: session.demo };
  }

  let organizations = await repo.listOrganizations();
  if (organizations.length === 0) {
    organizations = [await repo.createOrganization({ name: "Minha empresa" })];
  }
  const preferred = cookies().get(ORG_COOKIE)?.value;
  const organizationId = organizations.some((o) => o.id === preferred) ? preferred! : organizations[0].id;

  return { sid: session.sid, user, repo, organizationId, organizations };
});

"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import {
  organizationFormSchema,
  profileFormSchema,
  type OrganizationFormValues,
  type ProfileFormValues,
} from "@/lib/validation";
import { runAction, zodFailure, type ActionResult } from "@/server/action-utils";
import { AppError } from "@/server/errors";
import { encodeSession, ORG_COOKIE, readSessionCookie, SESSION_COOKIE } from "@/server/session";
import { getWorkspace, resetWorkspace } from "@/server/store/demo-store";

const ORG_COOKIE_OPTS = { httpOnly: true, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 30 };
const formatCnpj = (v?: string) => {
  const d = v?.replace(/\D/g, "");
  return d ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : undefined;
};

export async function switchOrganizationAction(orgId: string): Promise<ActionResult> {
  if (!z.string().min(1).safeParse(orgId).success) return { ok: false, error: "Organização inválida." };
  return runAction(async ({ organizations }) => {
    if (!organizations.some((o) => o.id === orgId)) throw new AppError("Organização não encontrada.");
    cookies().set(ORG_COOKIE, orgId, ORG_COOKIE_OPTS);
  });
}

export async function createOrganizationAction(values: OrganizationFormValues): Promise<ActionResult<{ id: string }>> {
  const parsed = organizationFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  return runAction(async ({ repo }) => {
    const org = await repo.createOrganization({ name: parsed.data.name, document: formatCnpj(parsed.data.document) });
    cookies().set(ORG_COOKIE, org.id, ORG_COOKIE_OPTS);
    return { id: org.id };
  });
}

export async function updateOrganizationAction(values: OrganizationFormValues): Promise<ActionResult> {
  const parsed = organizationFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  return runAction(async ({ repo, organizationId }) => {
    await repo.updateOrganization(organizationId, { name: parsed.data.name, document: formatCnpj(parsed.data.document) });
  });
}

export async function updateProfileAction(values: ProfileFormValues): Promise<ActionResult> {
  const parsed = profileFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  return runAction(async ({ sid }) => {
    const session = readSessionCookie();
    if (!session) throw new AppError("Sessão expirada.");
    if (process.env.DATA_SOURCE === "prisma") {
      const { prisma } = await import("@/server/db");
      await prisma.user.update({ where: { email: session.email }, data: { name: parsed.data.name, email: parsed.data.email } });
    } else {
      const ws = getWorkspace(sid, session);
      ws.user = { name: parsed.data.name, email: parsed.data.email };
    }
    cookies().set(SESSION_COOKIE, encodeSession({ ...session, name: parsed.data.name, email: parsed.data.email }), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  });
}

/** Restaura os dados fictícios originais do visitante (somente modo demo) */
export async function resetDemoDataAction(): Promise<ActionResult> {
  return runAction(async ({ sid }) => {
    if (process.env.DATA_SOURCE === "prisma") throw new AppError("Disponível apenas no modo demonstração.");
    resetWorkspace(sid);
    cookies().delete(ORG_COOKIE);
  });
}

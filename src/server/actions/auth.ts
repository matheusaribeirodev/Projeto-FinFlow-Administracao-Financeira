"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { loginFormSchema } from "@/lib/validation";
import { encodeSession, ORG_COOKIE, SESSION_COOKIE, type SessionCookie } from "@/server/session";

const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 7, // 7 dias
};

const safeNext = (next: FormDataEntryValue | null) => {
  const v = typeof next === "string" ? next : "";
  // só caminhos internos (evita open redirect)
  return v.startsWith("/") && !v.startsWith("//") ? v : "/dashboard";
};

function startSession(s: Omit<SessionCookie, "sid">) {
  cookies().set(SESSION_COOKIE, encodeSession({ ...s, sid: randomUUID() }), COOKIE_OPTS);
  cookies().delete(ORG_COOKIE);
}

/**
 * Modo demonstração: entra sem cadastro, com uma cópia própria dos dados fictícios.
 * Com Auth.js: `await signIn("demo", { redirectTo })` usando um provider Credentials.
 */
export async function enterDemoMode(formData: FormData) {
  startSession({ name: "Visitante Demo", email: "demo@finflow.app", demo: true });
  redirect(safeNext(formData.get("next")));
}

export type LoginState = { error?: string; fieldErrors?: { email?: string; name?: string } } | undefined;

/**
 * Login por e-mail (simulado): qualquer e-mail válido entra, com dados de demonstração.
 * Em produção este é o ponto do magic link do Auth.js (provider Email/Resend).
 */
export async function loginWithEmail(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = loginFormSchema.safeParse({
    email: formData.get("email"),
    name: formData.get("name") || undefined,
  });
  if (!parsed.success) {
    const f = parsed.error.flatten().fieldErrors;
    return { fieldErrors: { email: f.email?.[0], name: f.name?.[0] } };
  }
  const { email } = parsed.data;
  const fromEmail = email
    .split("@")[0]
    .split(/[._-]+/)
    .filter(Boolean)
    .map((p) => p[0].toUpperCase() + p.slice(1))
    .join(" ");
  startSession({ name: parsed.data.name || fromEmail || "Usuário", email, demo: false });
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  cookies().delete(SESSION_COOKIE);
  cookies().delete(ORG_COOKIE);
  redirect("/login");
}

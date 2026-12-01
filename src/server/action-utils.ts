import "server-only";
import { revalidatePath } from "next/cache";
import { isRedirectError } from "next/dist/client/components/redirect";
import type { ZodError } from "zod";
import { AppError } from "@/server/errors";
import { getAppContext, type AppContext } from "@/server/session";

export type ActionResult<T = void> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function zodFailure(error: ZodError): ActionResult<never> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { ok: false, error: "Revise os campos destacados.", fieldErrors };
}

/**
 * Envelope padrão das Server Actions: resolve o contexto (usuário + organização),
 * converte erros em mensagens seguras e revalida as páginas da área logada.
 */
export async function runAction<T>(fn: (ctx: AppContext) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const ctx = await getAppContext();
    const data = await fn(ctx);
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (e) {
    if (isRedirectError(e)) throw e;
    if (e instanceof AppError) return { ok: false, error: e.message };
    console.error("[action]", e);
    return { ok: false, error: "Algo deu errado. Tente novamente." };
  }
}

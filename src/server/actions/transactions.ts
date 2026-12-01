"use server";

import { z } from "zod";
import { transactionFormSchema, type TransactionFormValues } from "@/lib/validation";
import { runAction, zodFailure, type ActionResult } from "@/server/action-utils";
import {
  createTransaction,
  deleteTransaction,
  togglePaid,
  updateTransaction,
  type DeleteScope,
} from "@/server/services/transactions.service";

export async function saveTransactionAction(id: string | null, values: TransactionFormValues): Promise<ActionResult<{ count: number }>> {
  const parsed = transactionFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  return runAction(async ({ repo, organizationId }) => {
    if (id) {
      await updateTransaction(repo, organizationId, id, parsed.data);
      return { count: 1 };
    }
    const created = await createTransaction(repo, organizationId, parsed.data);
    return { count: created.length };
  });
}

const idSchema = z.string().min(1).max(100);

export async function togglePaidAction(id: string): Promise<ActionResult<{ paid: boolean }>> {
  if (!idSchema.safeParse(id).success) return { ok: false, error: "Transação inválida." };
  return runAction(async ({ repo, organizationId }) => {
    const t = await togglePaid(repo, organizationId, id);
    return { paid: t.status === "PAID" };
  });
}

/** Mantido para o botão rápido do dashboard */
export async function markTransactionAsPaid(input: { id: string }) {
  return togglePaidAction(input.id);
}

const scopeSchema = z.enum(["single", "future", "all"]);

export async function deleteTransactionAction(id: string, scope: DeleteScope = "single"): Promise<ActionResult<{ count: number }>> {
  if (!idSchema.safeParse(id).success || !scopeSchema.safeParse(scope).success) return { ok: false, error: "Requisição inválida." };
  return runAction(async ({ repo, organizationId }) => ({ count: await deleteTransaction(repo, organizationId, id, scope) }));
}

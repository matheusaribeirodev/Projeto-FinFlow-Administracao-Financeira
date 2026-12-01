"use server";

import { z } from "zod";
import {
  accountFormSchema,
  categoryFormSchema,
  costCenterFormSchema,
  type AccountFormValues,
  type CategoryFormValues,
  type CostCenterFormValues,
} from "@/lib/validation";
import { runAction, zodFailure, type ActionResult } from "@/server/action-utils";
import { AppError } from "@/server/errors";

/** Cadastros: contas e cartões, categorias e centros de custo */

const idSchema = z.string().min(1).max(100);
const invalid = { ok: false as const, error: "Requisição inválida." };

// ─── Contas e cartões ───────────────────────────────────────────────────────
export async function saveAccountAction(id: string | null, values: AccountFormValues): Promise<ActionResult> {
  const parsed = accountFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  const v = parsed.data;
  const isCard = v.type === "CREDIT_CARD";
  const input = {
    name: v.name,
    type: v.type,
    institution: v.institution || undefined,
    color: v.color,
    // cartão começa sem saldo; o "saldo" dele é a fatura (negativo)
    initialBalance: isCard ? 0 : v.initialBalance,
    includeInTotal: isCard ? false : v.includeInTotal,
    creditLimit: isCard ? v.creditLimit : undefined,
    closingDay: isCard ? v.closingDay : undefined,
    dueDay: isCard ? v.dueDay : undefined,
    paymentAccountId: isCard ? v.paymentAccountId || undefined : undefined,
  };
  return runAction(async ({ repo, organizationId }) => {
    if (input.paymentAccountId) {
      const accounts = await repo.listBankAccounts(organizationId);
      const pay = accounts.find((a) => a.id === input.paymentAccountId);
      if (!pay || pay.type === "CREDIT_CARD" || pay.archived) throw new AppError("Conta de pagamento inválida.");
    }
    if (id) await repo.updateBankAccount(organizationId, id, input);
    else await repo.createBankAccount(organizationId, input);
  });
}

export async function archiveAccountAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return invalid;
  return runAction(async ({ repo, organizationId }) => {
    const accounts = (await repo.listBankAccounts(organizationId)).filter((a) => !a.archived);
    if (accounts.length <= 1) throw new AppError("A organização precisa de pelo menos uma conta ativa.");
    await repo.archiveBankAccount(organizationId, id);
  });
}

// ─── Categorias ─────────────────────────────────────────────────────────────
export async function saveCategoryAction(id: string | null, values: CategoryFormValues): Promise<ActionResult> {
  const parsed = categoryFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  return runAction(async ({ repo, organizationId }) => {
    const existing = await repo.listCategories(organizationId);
    const dup = existing.find(
      (c) => !c.archived && c.id !== id && c.type === parsed.data.type && c.name.toLowerCase() === parsed.data.name.toLowerCase(),
    );
    if (dup) throw new AppError("Já existe uma categoria com esse nome.");
    if (id) {
      const current = existing.find((c) => c.id === id);
      if (current && current.type !== parsed.data.type) throw new AppError("Não é possível trocar o tipo de uma categoria existente.");
      await repo.updateCategory(organizationId, id, parsed.data);
    } else await repo.createCategory(organizationId, parsed.data);
  });
}

export async function archiveCategoryAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return invalid;
  return runAction(({ repo, organizationId }) => repo.archiveCategory(organizationId, id));
}

// ─── Centros de custo ───────────────────────────────────────────────────────
export async function saveCostCenterAction(id: string | null, values: CostCenterFormValues): Promise<ActionResult> {
  const parsed = costCenterFormSchema.safeParse(values);
  if (!parsed.success) return zodFailure(parsed.error);
  return runAction(async ({ repo, organizationId }) => {
    const existing = await repo.listCostCenters(organizationId);
    if (existing.some((c) => !c.archived && c.id !== id && c.name.toLowerCase() === parsed.data.name.toLowerCase()))
      throw new AppError("Já existe um centro de custo com esse nome.");
    const input = { name: parsed.data.name, code: parsed.data.code ?? "", color: parsed.data.color, budget: parsed.data.budget || undefined };
    if (id) await repo.updateCostCenter(organizationId, id, input);
    else await repo.createCostCenter(organizationId, input);
  });
}

export async function archiveCostCenterAction(id: string): Promise<ActionResult> {
  if (!idSchema.safeParse(id).success) return invalid;
  return runAction(({ repo, organizationId }) => repo.archiveCostCenter(organizationId, id));
}

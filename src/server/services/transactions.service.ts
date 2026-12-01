import "server-only";
import { randomUUID } from "node:crypto";
import { addMonths, addWeeks, addYears, startOfDay } from "date-fns";
import { fromDateKey, toDateKey } from "@/lib/dates";
import type { TransactionFormValues } from "@/lib/validation";
import { AppError } from "@/server/errors";
import type { FinanceRepository, TransactionInput } from "@/server/repositories/finance.repository";
import type { FormOptions, TransactionDTO } from "@/types/dto";
import type {
  BankAccount,
  Category,
  Contact,
  CostCenter,
  DisplayStatus,
  RecurrenceFrequency,
  Transaction,
  TransactionQuery,
} from "@/types/finance";

// ─── Regras puras ───────────────────────────────────────────────────────────
export function displayStatus(t: Pick<Transaction, "status" | "dueDate">, today = startOfDay(new Date())): DisplayStatus {
  if (t.status === "PENDING" && t.dueDate < today) return "OVERDUE";
  return t.status;
}

/** Data de pagamento ao marcar como pago: o vencimento, ou hoje se ainda não venceu */
export const settlementDate = (due: Date, today: Date) => (due <= today ? due : startOfDay(today));

const nextDate = (base: Date, freq: RecurrenceFrequency, i: number) => {
  switch (freq) {
    case "WEEKLY":
      return addWeeks(base, i);
    case "QUARTERLY":
      return addMonths(base, 3 * i);
    case "YEARLY":
      return addYears(base, i);
    default:
      return addMonths(base, i);
  }
};

/** Divide um total em N parcelas; a última absorve a diferença de centavos */
export function splitInstallments(total: number, n: number): number[] {
  const cents = Math.round(total * 100);
  const base = Math.floor(cents / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? cents - base * (n - 1) : base) / 100);
}

/** Converte o formulário nas transações a gravar (1, N parcelas ou N ocorrências) */
export function buildTransactionInputs(v: TransactionFormValues, now = new Date()): TransactionInput[] {
  const today = startOfDay(now);
  const due = fromDateKey(v.dueDate);
  const competence = v.competenceDate ? fromDateKey(v.competenceDate) : due;
  const isTransfer = v.type === "TRANSFER";

  const base: Omit<TransactionInput, "amount" | "dueDate" | "competenceDate" | "status" | "paidAt" | "description"> = {
    type: v.type,
    notes: v.notes?.trim() || undefined,
    bankAccountId: v.bankAccountId,
    destinationAccountId: isTransfer ? v.destinationAccountId || undefined : undefined,
    categoryId: isTransfer ? undefined : v.categoryId || undefined,
    costCenterId: v.costCenterId || undefined,
    contactId: isTransfer ? undefined : v.contactId || undefined,
  };

  // Em parcelas/recorrências, "pago" vale só para a primeira ocorrência
  const paidStatus = (d: Date) => ({ status: "PAID" as const, paidAt: settlementDate(d, today) });
  const pending = { status: "PENDING" as const, paidAt: null };

  if (v.repeat === "INSTALLMENTS" && v.installments) {
    const n = v.installments;
    const groupId = `inst_${randomUUID()}`;
    return splitInstallments(v.amount, n).map((amount, i) => {
      const d = addMonths(due, i);
      return {
        ...base,
        description: `${v.description.trim()} (${i + 1}/${n})`,
        amount,
        dueDate: d,
        competenceDate: competence,
        installmentGroupId: groupId,
        installmentNumber: i + 1,
        installmentTotal: n,
        ...(i === 0 && v.paid ? paidStatus(d) : pending),
      };
    });
  }

  if (v.repeat === "RECURRING" && v.occurrences && v.frequency) {
    const groupId = `rec_${randomUUID()}`;
    return Array.from({ length: v.occurrences }, (_, i) => {
      const d = nextDate(due, v.frequency!, i);
      return {
        ...base,
        description: v.description.trim(),
        amount: v.amount,
        dueDate: d,
        competenceDate: i === 0 ? competence : d,
        recurrenceGroupId: groupId,
        ...(i === 0 && v.paid ? paidStatus(d) : pending),
      };
    });
  }

  return [
    {
      ...base,
      description: v.description.trim(),
      amount: v.amount,
      dueDate: due,
      competenceDate: competence,
      ...(v.paid ? paidStatus(due) : pending),
    },
  ];
}

// ─── Mapeamento para DTO ────────────────────────────────────────────────────
export interface Lookups {
  accounts: Map<string, BankAccount>;
  categories: Map<string, Category>;
  costCenters: Map<string, CostCenter>;
  contacts: Map<string, Contact>;
}

export async function loadLookups(repo: FinanceRepository, orgId: string): Promise<Lookups> {
  const [accounts, categories, costCenters, contacts] = await Promise.all([
    repo.listBankAccounts(orgId),
    repo.listCategories(orgId),
    repo.listCostCenters(orgId),
    repo.listContacts(orgId),
  ]);
  return {
    accounts: new Map(accounts.map((a) => [a.id, a])),
    categories: new Map(categories.map((c) => [c.id, c])),
    costCenters: new Map(costCenters.map((c) => [c.id, c])),
    contacts: new Map(contacts.map((c) => [c.id, c])),
  };
}

export function toTransactionDTO(t: Transaction, l: Lookups, today = startOfDay(new Date())): TransactionDTO {
  const cat = t.categoryId ? l.categories.get(t.categoryId) : undefined;
  return {
    id: t.id,
    type: t.type,
    status: displayStatus(t, today),
    rawStatus: t.status,
    description: t.description,
    notes: t.notes,
    amount: t.amount,
    dueDate: toDateKey(t.dueDate),
    competenceDate: toDateKey(t.competenceDate),
    paidAt: t.paidAt ? toDateKey(t.paidAt) : null,
    bankAccountId: t.bankAccountId,
    accountName: l.accounts.get(t.bankAccountId)?.name ?? "—",
    destinationAccountId: t.destinationAccountId,
    destinationAccountName: t.destinationAccountId ? l.accounts.get(t.destinationAccountId)?.name : undefined,
    categoryId: t.categoryId,
    category: cat ? { name: cat.name, color: cat.color, icon: cat.icon } : undefined,
    costCenterId: t.costCenterId,
    costCenterName: t.costCenterId ? l.costCenters.get(t.costCenterId)?.name : undefined,
    contactId: t.contactId,
    contactName: t.contactId ? l.contacts.get(t.contactId)?.name : undefined,
    installment: t.installmentTotal ? `${t.installmentNumber}/${t.installmentTotal}` : undefined,
    groupId: t.installmentGroupId ?? t.recurrenceGroupId,
    groupKind: t.installmentGroupId ? "INSTALLMENT" : t.recurrenceGroupId ? "RECURRENCE" : undefined,
  };
}

export async function getFormOptions(repo: FinanceRepository, orgId: string): Promise<FormOptions> {
  const l = await loadLookups(repo, orgId);
  return {
    accounts: [...l.accounts.values()].map((a) => ({ id: a.id, name: a.name, type: a.type, archived: a.archived })),
    categories: [...l.categories.values()]
      .map((c) => ({ id: c.id, name: c.name, type: c.type, color: c.color, icon: c.icon, dreGroup: c.dreGroup, archived: c.archived }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    costCenters: [...l.costCenters.values()].map((c) => ({ id: c.id, name: c.name, code: c.code, archived: c.archived })),
    contacts: [...l.contacts.values()]
      .map((c) => ({ id: c.id, name: c.name, type: c.type }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
  };
}

// ─── Use-cases ──────────────────────────────────────────────────────────────
export async function listTransactions(repo: FinanceRepository, orgId: string, query: TransactionQuery, now = new Date()) {
  const today = startOfDay(now);
  const [page, lookups] = await Promise.all([repo.queryTransactions(orgId, query, today), loadLookups(repo, orgId)]);
  // página fora do intervalo (ex.: após excluir) → volta para a última página válida
  const pageCount = Math.max(1, Math.ceil(page.total / query.pageSize));
  if (query.page > pageCount && page.total > 0) {
    return listTransactions(repo, orgId, { ...query, page: pageCount }, now);
  }
  return {
    rows: page.rows.map((t) => toTransactionDTO(t, lookups, today)),
    total: page.total,
    totals: page.totals,
    page: query.page,
    pageCount,
  };
}

async function assertReferences(repo: FinanceRepository, orgId: string, v: TransactionFormValues) {
  const l = await loadLookups(repo, orgId);
  const activeAccount = (id?: string) => !!id && !!l.accounts.get(id) && !l.accounts.get(id)!.archived;
  if (!activeAccount(v.bankAccountId)) throw new AppError("Conta inválida.");
  if (v.type === "TRANSFER" && !activeAccount(v.destinationAccountId)) throw new AppError("Conta de destino inválida.");
  if (v.type !== "TRANSFER") {
    const cat = v.categoryId ? l.categories.get(v.categoryId) : undefined;
    if (!cat || cat.type !== v.type) throw new AppError("Categoria inválida para este tipo de lançamento.");
  }
  if (v.costCenterId && !l.costCenters.get(v.costCenterId)) throw new AppError("Centro de custo inválido.");
  if (v.contactId && !l.contacts.get(v.contactId)) throw new AppError("Contato inválido.");
}

export async function createTransaction(repo: FinanceRepository, orgId: string, v: TransactionFormValues) {
  await assertReferences(repo, orgId, v);
  const inputs = buildTransactionInputs(v);
  return repo.createTransactions(orgId, inputs, { frequency: v.repeat === "RECURRING" ? v.frequency : undefined });
}

/** Edição altera somente esta ocorrência; parcelamento/recorrência são mantidos */
export async function updateTransaction(repo: FinanceRepository, orgId: string, id: string, v: TransactionFormValues) {
  const current = await repo.getTransaction(orgId, id);
  if (!current) throw new AppError("Transação não encontrada.");
  await assertReferences(repo, orgId, v);
  const [input] = buildTransactionInputs({ ...v, repeat: "NONE" });
  return repo.updateTransaction(orgId, id, {
    ...input,
    // mantém a data de pagamento original se já estava pago e continua pago
    paidAt: input.status === "PAID" && current.paidAt ? current.paidAt : input.paidAt,
    installmentGroupId: current.installmentGroupId,
    installmentNumber: current.installmentNumber,
    installmentTotal: current.installmentTotal,
    recurrenceGroupId: current.recurrenceGroupId,
  });
}

export type DeleteScope = "single" | "future" | "all";

export async function deleteTransaction(repo: FinanceRepository, orgId: string, id: string, scope: DeleteScope) {
  const t = await repo.getTransaction(orgId, id);
  if (!t) throw new AppError("Transação não encontrada.");
  const groupId = t.installmentGroupId ?? t.recurrenceGroupId;
  if (scope === "single" || !groupId) return repo.deleteTransactions(orgId, [id]);
  const group = await repo.listTransactionGroup(orgId, groupId);
  const ids = group.filter((g) => scope === "all" || g.dueDate >= t.dueDate).map((g) => g.id);
  return repo.deleteTransactions(orgId, ids);
}

export async function togglePaid(repo: FinanceRepository, orgId: string, id: string, now = new Date()) {
  const t = await repo.getTransaction(orgId, id);
  if (!t) throw new AppError("Transação não encontrada.");
  if (t.status === "PAID") return repo.markAsPending(orgId, id);
  // Baixa rápida: registra o pagamento hoje (inclusive para contas em atraso)
  return repo.markAsPaid(orgId, id, startOfDay(now));
}

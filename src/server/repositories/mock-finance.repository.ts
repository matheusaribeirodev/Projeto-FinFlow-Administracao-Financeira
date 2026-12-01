import "server-only";
import { randomUUID } from "node:crypto";
import { startOfDay } from "date-fns";
import { emptyOrganization, type Workspace } from "@/server/store/demo-store";
import type { FinanceDataset, TransactionQuery } from "@/types/finance";
import {
  balanceEffect,
  normalize,
  NotFoundError,
  TransactionNotFoundError,
  type BankAccountInput,
  type CategoryInput,
  type CostCenterInput,
  type CreateTransactionsMeta,
  type FinanceRepository,
  type OrganizationInput,
  type TransactionInput,
} from "./finance.repository";

const newId = (prefix: string) => `${prefix}_${randomUUID().replace(/-/g, "").slice(0, 12)}`;

/**
 * Repositório em memória sobre o workspace do visitante.
 * Mesma interface do Prisma: a UI e os services não sabem a diferença.
 */
export class MockFinanceRepository implements FinanceRepository {
  constructor(private readonly ws: Workspace) {}

  private org(orgId: string): FinanceDataset {
    const data = this.ws.orgs.get(orgId);
    if (!data) throw new NotFoundError("Organização");
    return data;
  }

  // ─── Organizações ──────────────────────────────────────────────────────────
  async listOrganizations() {
    return [...this.ws.orgs.values()].map((d) => d.organization);
  }

  async getOrganization(orgId: string) {
    return this.ws.orgs.get(orgId)?.organization ?? null;
  }

  async createOrganization(input: OrganizationInput) {
    const id = newId("org");
    const data = emptyOrganization(id, input.name, input.document);
    this.ws.orgs.set(id, data);
    return data.organization;
  }

  async updateOrganization(orgId: string, input: OrganizationInput) {
    const o = this.org(orgId).organization;
    o.name = input.name;
    o.document = input.document;
    return o;
  }

  // ─── Contas ───────────────────────────────────────────────────────────────
  async listBankAccounts(orgId: string) {
    return this.org(orgId).bankAccounts;
  }

  async getAccountBalances(orgId: string) {
    const { bankAccounts, transactions } = this.org(orgId);
    return new Map(
      bankAccounts.map((a) => [a.id, transactions.reduce((s, t) => s + balanceEffect(t, a.id), a.initialBalance)]),
    );
  }

  async createBankAccount(orgId: string, input: BankAccountInput) {
    const acc = { ...input, id: newId("acc"), archived: false };
    this.org(orgId).bankAccounts.push(acc);
    return acc;
  }

  async updateBankAccount(orgId: string, id: string, input: BankAccountInput) {
    const acc = this.org(orgId).bankAccounts.find((a) => a.id === id);
    if (!acc) throw new NotFoundError("Conta");
    Object.assign(acc, input);
    return acc;
  }

  async archiveBankAccount(orgId: string, id: string) {
    const acc = this.org(orgId).bankAccounts.find((a) => a.id === id);
    if (!acc) throw new NotFoundError("Conta");
    acc.archived = true;
  }

  // ─── Categorias ───────────────────────────────────────────────────────────
  async listCategories(orgId: string) {
    return this.org(orgId).categories;
  }

  async createCategory(orgId: string, input: CategoryInput) {
    const cat = { ...input, id: newId("cat"), archived: false };
    this.org(orgId).categories.push(cat);
    return cat;
  }

  async updateCategory(orgId: string, id: string, input: CategoryInput) {
    const cat = this.org(orgId).categories.find((c) => c.id === id);
    if (!cat) throw new NotFoundError("Categoria");
    Object.assign(cat, input);
    return cat;
  }

  async archiveCategory(orgId: string, id: string) {
    const cat = this.org(orgId).categories.find((c) => c.id === id);
    if (!cat) throw new NotFoundError("Categoria");
    cat.archived = true;
  }

  // ─── Centros de custo ─────────────────────────────────────────────────────
  async listCostCenters(orgId: string) {
    return this.org(orgId).costCenters;
  }

  async createCostCenter(orgId: string, input: CostCenterInput) {
    const cc = { ...input, id: newId("cc"), archived: false };
    this.org(orgId).costCenters.push(cc);
    return cc;
  }

  async updateCostCenter(orgId: string, id: string, input: CostCenterInput) {
    const cc = this.org(orgId).costCenters.find((c) => c.id === id);
    if (!cc) throw new NotFoundError("Centro de custo");
    Object.assign(cc, input);
    return cc;
  }

  async archiveCostCenter(orgId: string, id: string) {
    const cc = this.org(orgId).costCenters.find((c) => c.id === id);
    if (!cc) throw new NotFoundError("Centro de custo");
    cc.archived = true;
  }

  async listContacts(orgId: string) {
    return this.org(orgId).contacts;
  }

  // ─── Transações ───────────────────────────────────────────────────────────
  async queryTransactions(orgId: string, q: TransactionQuery, today: Date) {
    const data = this.org(orgId);
    const day = startOfDay(today);
    const cats = new Map(data.categories.map((c) => [c.id, c.name]));
    const contacts = new Map(data.contacts.map((c) => [c.id, c.name]));
    const term = q.q ? normalize(q.q.trim()) : "";

    const filtered = data.transactions.filter((t) => {
      if (t.status === "CANCELED") return false;
      if (q.type && t.type !== q.type) return false;
      if (q.status) {
        const overdue = t.status === "PENDING" && t.dueDate < day;
        if (q.status === "OVERDUE" && !overdue) return false;
        if (q.status === "PENDING" && (t.status !== "PENDING" || overdue)) return false;
        if (q.status === "PAID" && t.status !== "PAID") return false;
      }
      if (q.categoryId && t.categoryId !== q.categoryId) return false;
      if (q.costCenterId && t.costCenterId !== q.costCenterId) return false;
      if (q.accountId && t.bankAccountId !== q.accountId && t.destinationAccountId !== q.accountId) return false;
      if (q.from && t.dueDate < q.from) return false;
      if (q.to && t.dueDate > q.to) return false;
      if (term) {
        const haystack = normalize(
          [t.description, t.notes, t.categoryId && cats.get(t.categoryId), t.contactId && contacts.get(t.contactId)]
            .filter(Boolean)
            .join(" "),
        );
        if (!haystack.includes(term)) return false;
      }
      return true;
    });

    const dir = q.dir === "asc" ? 1 : -1;
    filtered.sort((a, b) => {
      let cmp = 0;
      if (q.sort === "amount") cmp = a.amount - b.amount;
      else if (q.sort === "description") cmp = a.description.localeCompare(b.description, "pt-BR");
      else cmp = a.dueDate.getTime() - b.dueDate.getTime();
      return cmp * dir || a.id.localeCompare(b.id);
    });

    const totals = filtered.reduce(
      (acc, t) => {
        if (t.type === "INCOME") acc.income += t.amount;
        if (t.type === "EXPENSE") acc.expense += t.amount;
        return acc;
      },
      { income: 0, expense: 0 },
    );

    const start = (q.page - 1) * q.pageSize;
    return { rows: filtered.slice(start, start + q.pageSize), total: filtered.length, totals };
  }

  async listTransactionsSince(orgId: string, since: Date) {
    return this.org(orgId).transactions.filter(
      (t) => t.status !== "CANCELED" && (t.dueDate >= since || (t.paidAt && t.paidAt >= since)),
    );
  }

  async listTransactionsByCompetence(orgId: string, from: Date, to: Date) {
    return this.org(orgId).transactions.filter(
      (t) => t.status !== "CANCELED" && t.competenceDate >= from && t.competenceDate <= to,
    );
  }

  async listTransactionGroup(orgId: string, groupId: string) {
    return this.org(orgId)
      .transactions.filter((t) => t.installmentGroupId === groupId || t.recurrenceGroupId === groupId)
      .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());
  }

  async getTransaction(orgId: string, id: string) {
    return this.org(orgId).transactions.find((t) => t.id === id) ?? null;
  }

  async createTransactions(orgId: string, inputs: TransactionInput[], _meta?: CreateTransactionsMeta) {
    const now = new Date();
    const created = inputs.map((i) => ({ ...i, id: newId("tx"), createdAt: now }));
    this.org(orgId).transactions.push(...created);
    return created;
  }

  async updateTransaction(orgId: string, id: string, input: TransactionInput) {
    const t = this.org(orgId).transactions.find((x) => x.id === id);
    if (!t) throw new TransactionNotFoundError();
    // remove chaves opcionais que deixaram de existir (ex.: virou transferência → sem categoria)
    for (const k of ["destinationAccountId", "categoryId", "costCenterId", "contactId", "notes"] as const) delete t[k];
    Object.assign(t, input);
    return t;
  }

  async deleteTransactions(orgId: string, ids: string[]) {
    const data = this.org(orgId);
    const set = new Set(ids);
    const before = data.transactions.length;
    data.transactions = data.transactions.filter((t) => !set.has(t.id));
    return before - data.transactions.length;
  }

  async markAsPaid(orgId: string, transactionId: string, paidAt: Date) {
    const t = this.org(orgId).transactions.find((x) => x.id === transactionId && x.status === "PENDING");
    if (!t) throw new TransactionNotFoundError();
    t.status = "PAID";
    t.paidAt = paidAt;
    return t;
  }

  async markAsPending(orgId: string, transactionId: string) {
    const t = this.org(orgId).transactions.find((x) => x.id === transactionId && x.status === "PAID");
    if (!t) throw new TransactionNotFoundError();
    t.status = "PENDING";
    t.paidAt = null;
    return t;
  }
}


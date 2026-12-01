import "server-only";
import { Prisma, type Transaction as PrismaTransaction } from "@prisma/client";
import { startOfDay } from "date-fns";
import { prisma } from "@/server/db";
import type { BankAccount, Category, CostCenter, Organization, Transaction, TransactionQuery } from "@/types/finance";
import {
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

const num = (d: Prisma.Decimal | null | undefined) => (d == null ? undefined : Number(d.toString()));
const dec = (n: number | undefined) => (n == null ? null : new Prisma.Decimal(n.toFixed(2)));
const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Implementação de produção. Toda consulta filtra por organizationId (isolamento
 * multi-tenant) e as organizações são limitadas às Memberships do usuário.
 */
export class PrismaFinanceRepository implements FinanceRepository {
  constructor(private readonly userId: string) {}

  private async assertMember(orgId: string) {
    const m = await prisma.membership.findUnique({ where: { userId_organizationId: { userId: this.userId, organizationId: orgId } } });
    if (!m) throw new NotFoundError("Organização");
  }

  // ─── Organizações ──────────────────────────────────────────────────────────
  async listOrganizations(): Promise<Organization[]> {
    const rows = await prisma.organization.findMany({
      where: { memberships: { some: { userId: this.userId } } },
      orderBy: { createdAt: "asc" },
    });
    return rows.map((o) => ({ id: o.id, name: o.name, slug: o.slug, document: o.document ?? undefined }));
  }

  async getOrganization(orgId: string) {
    const o = await prisma.organization.findFirst({ where: { id: orgId, memberships: { some: { userId: this.userId } } } });
    return o ? { id: o.id, name: o.name, slug: o.slug, document: o.document ?? undefined } : null;
  }

  async createOrganization(input: OrganizationInput) {
    const o = await prisma.organization.create({
      data: {
        name: input.name,
        document: input.document,
        slug: `${slugify(input.name)}-${Date.now().toString(36)}`,
        memberships: { create: { userId: this.userId, role: "OWNER" } },
        bankAccounts: { create: [{ name: "Conta principal", type: "CHECKING" }] },
      },
    });
    return { id: o.id, name: o.name, slug: o.slug, document: o.document ?? undefined };
  }

  async updateOrganization(orgId: string, input: OrganizationInput) {
    await this.assertMember(orgId);
    const o = await prisma.organization.update({ where: { id: orgId }, data: { name: input.name, document: input.document ?? null } });
    return { id: o.id, name: o.name, slug: o.slug, document: o.document ?? undefined };
  }

  // ─── Contas ───────────────────────────────────────────────────────────────
  private toAccount(a: Prisma.BankAccountGetPayload<object>): BankAccount {
    return {
      id: a.id,
      name: a.name,
      type: a.type,
      institution: a.institution ?? undefined,
      color: a.color,
      initialBalance: num(a.initialBalance) ?? 0,
      includeInTotal: a.includeInTotal,
      creditLimit: num(a.creditLimit),
      closingDay: a.closingDay ?? undefined,
      dueDay: a.dueDay ?? undefined,
      paymentAccountId: a.paymentAccountId ?? undefined,
      archived: a.archivedAt != null,
    };
  }

  private accountData(input: BankAccountInput) {
    return {
      name: input.name,
      type: input.type,
      institution: input.institution ?? null,
      color: input.color,
      initialBalance: dec(input.initialBalance) ?? new Prisma.Decimal(0),
      includeInTotal: input.includeInTotal,
      creditLimit: dec(input.creditLimit),
      closingDay: input.closingDay ?? null,
      dueDay: input.dueDay ?? null,
      paymentAccountId: input.paymentAccountId ?? null,
    };
  }

  async listBankAccounts(orgId: string) {
    const rows = await prisma.bankAccount.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "asc" } });
    return rows.map((a) => this.toAccount(a));
  }

  /** Saldo calculado no banco: inicial + Σ PAID (entradas, saídas e transferências) */
  async getAccountBalances(orgId: string) {
    const [accounts, out, inc] = await Promise.all([
      prisma.bankAccount.findMany({ where: { organizationId: orgId }, select: { id: true, initialBalance: true } }),
      prisma.transaction.groupBy({
        by: ["bankAccountId", "type"],
        where: { organizationId: orgId, status: "PAID" },
        _sum: { amount: true },
      }),
      prisma.transaction.groupBy({
        by: ["destinationAccountId"],
        where: { organizationId: orgId, status: "PAID", type: "TRANSFER" },
        _sum: { amount: true },
      }),
    ]);
    const map = new Map(accounts.map((a) => [a.id, num(a.initialBalance) ?? 0]));
    for (const g of out) {
      const v = num(g._sum.amount) ?? 0;
      map.set(g.bankAccountId, (map.get(g.bankAccountId) ?? 0) + (g.type === "INCOME" ? v : -v));
    }
    for (const g of inc) {
      if (g.destinationAccountId) map.set(g.destinationAccountId, (map.get(g.destinationAccountId) ?? 0) + (num(g._sum.amount) ?? 0));
    }
    return map;
  }

  async createBankAccount(orgId: string, input: BankAccountInput) {
    const a = await prisma.bankAccount.create({ data: { organizationId: orgId, ...this.accountData(input) } });
    return this.toAccount(a);
  }

  async updateBankAccount(orgId: string, id: string, input: BankAccountInput) {
    const { count } = await prisma.bankAccount.updateMany({ where: { id, organizationId: orgId }, data: this.accountData(input) });
    if (!count) throw new NotFoundError("Conta");
    return this.toAccount(await prisma.bankAccount.findUniqueOrThrow({ where: { id } }));
  }

  async archiveBankAccount(orgId: string, id: string) {
    const { count } = await prisma.bankAccount.updateMany({ where: { id, organizationId: orgId }, data: { archivedAt: new Date() } });
    if (!count) throw new NotFoundError("Conta");
  }

  // ─── Categorias ───────────────────────────────────────────────────────────
  private toCategory(c: Prisma.CategoryGetPayload<object>): Category {
    return { id: c.id, name: c.name, type: c.type, color: c.color, icon: c.icon, dreGroup: c.dreGroup, archived: c.archivedAt != null };
  }

  async listCategories(orgId: string) {
    const rows = await prisma.category.findMany({ where: { organizationId: orgId }, orderBy: { name: "asc" } });
    return rows.map((c) => this.toCategory(c));
  }

  async createCategory(orgId: string, input: CategoryInput) {
    return this.toCategory(await prisma.category.create({ data: { organizationId: orgId, ...input } }));
  }

  async updateCategory(orgId: string, id: string, input: CategoryInput) {
    const { count } = await prisma.category.updateMany({ where: { id, organizationId: orgId }, data: input });
    if (!count) throw new NotFoundError("Categoria");
    return this.toCategory(await prisma.category.findUniqueOrThrow({ where: { id } }));
  }

  async archiveCategory(orgId: string, id: string) {
    const { count } = await prisma.category.updateMany({ where: { id, organizationId: orgId }, data: { archivedAt: new Date() } });
    if (!count) throw new NotFoundError("Categoria");
  }

  // ─── Centros de custo ─────────────────────────────────────────────────────
  private toCostCenter(c: Prisma.CostCenterGetPayload<object>): CostCenter {
    return { id: c.id, name: c.name, code: c.code ?? "", color: c.color, budget: num(c.budget), archived: c.archivedAt != null };
  }

  async listCostCenters(orgId: string) {
    const rows = await prisma.costCenter.findMany({ where: { organizationId: orgId }, orderBy: { code: "asc" } });
    return rows.map((c) => this.toCostCenter(c));
  }

  async createCostCenter(orgId: string, input: CostCenterInput) {
    const c = await prisma.costCenter.create({
      data: { organizationId: orgId, name: input.name, code: input.code, color: input.color, budget: dec(input.budget) },
    });
    return this.toCostCenter(c);
  }

  async updateCostCenter(orgId: string, id: string, input: CostCenterInput) {
    const { count } = await prisma.costCenter.updateMany({
      where: { id, organizationId: orgId },
      data: { name: input.name, code: input.code, color: input.color, budget: dec(input.budget) },
    });
    if (!count) throw new NotFoundError("Centro de custo");
    return this.toCostCenter(await prisma.costCenter.findUniqueOrThrow({ where: { id } }));
  }

  async archiveCostCenter(orgId: string, id: string) {
    const { count } = await prisma.costCenter.updateMany({ where: { id, organizationId: orgId }, data: { archivedAt: new Date() } });
    if (!count) throw new NotFoundError("Centro de custo");
  }

  async listContacts(orgId: string) {
    const rows = await prisma.contact.findMany({ where: { organizationId: orgId, archivedAt: null }, orderBy: { name: "asc" } });
    return rows.map((c) => ({ id: c.id, name: c.name, type: c.type }));
  }

  // ─── Transações ───────────────────────────────────────────────────────────
  private toDomain(t: PrismaTransaction): Transaction {
    return {
      id: t.id,
      type: t.type,
      status: t.status,
      description: t.description,
      notes: t.notes ?? undefined,
      amount: num(t.amount) ?? 0,
      competenceDate: t.competenceDate,
      dueDate: t.dueDate,
      paidAt: t.paidAt,
      bankAccountId: t.bankAccountId,
      destinationAccountId: t.destinationAccountId ?? undefined,
      categoryId: t.categoryId ?? undefined,
      costCenterId: t.costCenterId ?? undefined,
      contactId: t.contactId ?? undefined,
      installmentGroupId: t.installmentGroupId ?? undefined,
      installmentNumber: t.installmentNumber ?? undefined,
      installmentTotal: t.installmentTotal ?? undefined,
      recurrenceGroupId: t.recurrenceRuleId ?? undefined,
      createdAt: t.createdAt,
    };
  }

  private toData(input: TransactionInput) {
    return {
      type: input.type,
      status: input.status,
      description: input.description,
      notes: input.notes ?? null,
      amount: new Prisma.Decimal(input.amount.toFixed(2)),
      competenceDate: input.competenceDate,
      dueDate: input.dueDate,
      paidAt: input.paidAt,
      bankAccountId: input.bankAccountId,
      destinationAccountId: input.destinationAccountId ?? null,
      categoryId: input.categoryId ?? null,
      costCenterId: input.costCenterId ?? null,
      contactId: input.contactId ?? null,
      installmentGroupId: input.installmentGroupId ?? null,
      installmentNumber: input.installmentNumber ?? null,
      installmentTotal: input.installmentTotal ?? null,
    };
  }

  private buildWhere(orgId: string, q: TransactionQuery, today: Date): Prisma.TransactionWhereInput {
    const day = startOfDay(today);
    const and: Prisma.TransactionWhereInput[] = [{ organizationId: orgId, status: { not: "CANCELED" } }];
    if (q.type) and.push({ type: q.type });
    if (q.status === "PAID") and.push({ status: "PAID" });
    if (q.status === "PENDING") and.push({ status: "PENDING", dueDate: { gte: day } });
    if (q.status === "OVERDUE") and.push({ status: "PENDING", dueDate: { lt: day } });
    if (q.categoryId) and.push({ categoryId: q.categoryId });
    if (q.costCenterId) and.push({ costCenterId: q.costCenterId });
    if (q.accountId) and.push({ OR: [{ bankAccountId: q.accountId }, { destinationAccountId: q.accountId }] });
    if (q.from) and.push({ dueDate: { gte: q.from } });
    if (q.to) and.push({ dueDate: { lte: q.to } });
    if (q.q?.trim()) {
      const term = q.q.trim();
      and.push({
        OR: [
          { description: { contains: term, mode: "insensitive" } },
          { notes: { contains: term, mode: "insensitive" } },
          { category: { name: { contains: term, mode: "insensitive" } } },
          { contact: { name: { contains: term, mode: "insensitive" } } },
        ],
      });
    }
    return { AND: and };
  }

  async queryTransactions(orgId: string, q: TransactionQuery, today: Date) {
    const where = this.buildWhere(orgId, q, today);
    const [rows, total, sums] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: [{ [q.sort]: q.dir }, { id: "asc" }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
      }),
      prisma.transaction.count({ where }),
      prisma.transaction.groupBy({ by: ["type"], where, _sum: { amount: true } }),
    ]);
    const sumOf = (type: string) => num(sums.find((s) => s.type === type)?._sum.amount) ?? 0;
    return { rows: rows.map((t) => this.toDomain(t)), total, totals: { income: sumOf("INCOME"), expense: sumOf("EXPENSE") } };
  }

  async listTransactionsSince(orgId: string, since: Date) {
    const rows = await prisma.transaction.findMany({
      where: { organizationId: orgId, status: { not: "CANCELED" }, OR: [{ dueDate: { gte: since } }, { paidAt: { gte: since } }] },
      orderBy: { dueDate: "asc" },
    });
    return rows.map((t) => this.toDomain(t));
  }

  async listTransactionsByCompetence(orgId: string, from: Date, to: Date) {
    const rows = await prisma.transaction.findMany({
      where: { organizationId: orgId, status: { not: "CANCELED" }, competenceDate: { gte: from, lte: to } },
    });
    return rows.map((t) => this.toDomain(t));
  }

  async listTransactionGroup(orgId: string, groupId: string) {
    const rows = await prisma.transaction.findMany({
      where: { organizationId: orgId, OR: [{ installmentGroupId: groupId }, { recurrenceRuleId: groupId }] },
      orderBy: { dueDate: "asc" },
    });
    return rows.map((t) => this.toDomain(t));
  }

  async getTransaction(orgId: string, id: string) {
    const t = await prisma.transaction.findFirst({ where: { id, organizationId: orgId } });
    return t ? this.toDomain(t) : null;
  }

  async createTransactions(orgId: string, inputs: TransactionInput[], meta?: CreateTransactionsMeta) {
    return prisma.$transaction(async (db) => {
      // Recorrência: cria a regra e vincula as ocorrências a ela
      let ruleId: string | undefined;
      const first = inputs[0];
      if (first?.recurrenceGroupId) {
        const last = inputs[inputs.length - 1];
        const rule = await db.recurrenceRule.create({
          data: {
            organizationId: orgId,
            type: first.type,
            description: first.description,
            amount: new Prisma.Decimal(first.amount.toFixed(2)),
            frequency: meta?.frequency ?? "MONTHLY",
            startDate: first.dueDate,
            endDate: last.dueDate,
            generatedUntil: last.dueDate,
            bankAccountId: first.bankAccountId,
            categoryId: first.categoryId ?? null,
          },
        });
        ruleId = rule.id;
      }
      const created: Transaction[] = [];
      for (const input of inputs) {
        const row = await db.transaction.create({ data: { organizationId: orgId, ...this.toData(input), recurrenceRuleId: ruleId ?? null } });
        created.push(this.toDomain(row));
      }
      return created;
    });
  }

  async updateTransaction(orgId: string, id: string, input: TransactionInput) {
    const { count } = await prisma.transaction.updateMany({ where: { id, organizationId: orgId }, data: this.toData(input) });
    if (!count) throw new TransactionNotFoundError();
    return this.toDomain(await prisma.transaction.findUniqueOrThrow({ where: { id } }));
  }

  async deleteTransactions(orgId: string, ids: string[]) {
    const { count } = await prisma.transaction.deleteMany({ where: { id: { in: ids }, organizationId: orgId } });
    return count;
  }

  async markAsPaid(orgId: string, transactionId: string, paidAt: Date) {
    const { count } = await prisma.transaction.updateMany({
      where: { id: transactionId, organizationId: orgId, status: "PENDING" },
      data: { status: "PAID", paidAt },
    });
    if (!count) throw new TransactionNotFoundError();
    await prisma.auditLog.create({
      data: { organizationId: orgId, userId: this.userId, action: "transaction.paid", entity: "Transaction", entityId: transactionId },
    });
    return this.toDomain(await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } }));
  }

  async markAsPending(orgId: string, transactionId: string) {
    const { count } = await prisma.transaction.updateMany({
      where: { id: transactionId, organizationId: orgId, status: "PAID" },
      data: { status: "PENDING", paidAt: null },
    });
    if (!count) throw new TransactionNotFoundError();
    return this.toDomain(await prisma.transaction.findUniqueOrThrow({ where: { id: transactionId } }));
  }
}

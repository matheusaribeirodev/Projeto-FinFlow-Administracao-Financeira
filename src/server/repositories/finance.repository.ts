import { AppError } from "@/server/errors";
import type {
  BankAccount,
  Category,
  Contact,
  CostCenter,
  Organization,
  RecurrenceFrequency,
  Transaction,
  TransactionPage,
  TransactionQuery,
} from "@/types/finance";

export type TransactionInput = Omit<Transaction, "id" | "createdAt">;
export type BankAccountInput = Omit<BankAccount, "id" | "archived">;
export type CategoryInput = Omit<Category, "id" | "archived">;
export type CostCenterInput = Omit<CostCenter, "id" | "archived">;
export type OrganizationInput = { name: string; document?: string };
export type CreateTransactionsMeta = { frequency?: RecurrenceFrequency };

/**
 * Contrato de acesso a dados. Services dependem desta interface — nunca do ORM.
 * Uma instância é criada por requisição já no contexto do usuário logado.
 * Implementações: Prisma (produção) e Mock (demo em memória, uma cópia por visitante).
 */
export interface FinanceRepository {
  // Organizações (do usuário atual)
  listOrganizations(): Promise<Organization[]>;
  getOrganization(orgId: string): Promise<Organization | null>;
  createOrganization(input: OrganizationInput): Promise<Organization>;
  updateOrganization(orgId: string, input: OrganizationInput): Promise<Organization>;

  // Contas e cartões
  listBankAccounts(orgId: string): Promise<BankAccount[]>;
  /** Saldo atual por conta (inicial + Σ transações PAID) */
  getAccountBalances(orgId: string): Promise<Map<string, number>>;
  createBankAccount(orgId: string, input: BankAccountInput): Promise<BankAccount>;
  updateBankAccount(orgId: string, id: string, input: BankAccountInput): Promise<BankAccount>;
  archiveBankAccount(orgId: string, id: string): Promise<void>;

  // Categorias
  listCategories(orgId: string): Promise<Category[]>;
  createCategory(orgId: string, input: CategoryInput): Promise<Category>;
  updateCategory(orgId: string, id: string, input: CategoryInput): Promise<Category>;
  archiveCategory(orgId: string, id: string): Promise<void>;

  // Centros de custo
  listCostCenters(orgId: string): Promise<CostCenter[]>;
  createCostCenter(orgId: string, input: CostCenterInput): Promise<CostCenter>;
  updateCostCenter(orgId: string, id: string, input: CostCenterInput): Promise<CostCenter>;
  archiveCostCenter(orgId: string, id: string): Promise<void>;

  listContacts(orgId: string): Promise<Contact[]>;

  // Transações
  queryTransactions(orgId: string, query: TransactionQuery, today: Date): Promise<TransactionPage>;
  /** Transações não canceladas com vencimento OU pagamento a partir de `since` */
  listTransactionsSince(orgId: string, since: Date): Promise<Transaction[]>;
  /** Transações não canceladas por data de competência (DRE) */
  listTransactionsByCompetence(orgId: string, from: Date, to: Date): Promise<Transaction[]>;
  /** Parcelas ou ocorrências do mesmo grupo */
  listTransactionGroup(orgId: string, groupId: string): Promise<Transaction[]>;
  getTransaction(orgId: string, id: string): Promise<Transaction | null>;
  createTransactions(orgId: string, inputs: TransactionInput[], meta?: CreateTransactionsMeta): Promise<Transaction[]>;
  updateTransaction(orgId: string, id: string, input: TransactionInput): Promise<Transaction>;
  deleteTransactions(orgId: string, ids: string[]): Promise<number>;
  /** Baixa (PENDING → PAID) */
  markAsPaid(orgId: string, transactionId: string, paidAt: Date): Promise<Transaction>;
  /** Estorno da baixa (PAID → PENDING) */
  markAsPending(orgId: string, transactionId: string): Promise<Transaction>;
}

export class NotFoundError extends AppError {
  constructor(what = "Registro") {
    super(`${what} não encontrado(a).`);
  }
}

export class TransactionNotFoundError extends NotFoundError {
  constructor() {
    super("Transação");
  }
}

/** Efeito de uma transação PAID no saldo de uma conta específica */
export function balanceEffect(t: Transaction, accountId: string): number {
  if (t.status !== "PAID") return 0;
  if (t.type === "INCOME" && t.bankAccountId === accountId) return t.amount;
  if (t.type === "EXPENSE" && t.bankAccountId === accountId) return -t.amount;
  if (t.type === "TRANSFER") {
    if (t.bankAccountId === accountId) return -t.amount;
    if (t.destinationAccountId === accountId) return t.amount;
  }
  return 0;
}

/** Normaliza para comparação de busca: minúsculas e sem acento */
export const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

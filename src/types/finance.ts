/**
 * Tipos de domínio — independentes do Prisma.
 * A camada de UI e os services dependem destes tipos, nunca do ORM diretamente.
 */

export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";
export type TransactionStatus = "PENDING" | "PAID" | "CANCELED";
/** Status exibido na UI — OVERDUE é derivado (PENDING + vencido) */
export type DisplayStatus = "PAID" | "PENDING" | "OVERDUE" | "CANCELED";

export type BankAccountType = "CHECKING" | "SAVINGS" | "CASH" | "INVESTMENT" | "CREDIT_CARD";
export type CategoryType = "INCOME" | "EXPENSE";
export type ContactType = "CUSTOMER" | "SUPPLIER" | "BOTH";
export type DreGroup =
  | "GROSS_REVENUE"
  | "DEDUCTIONS"
  | "COST_OF_SERVICES"
  | "OPERATING_EXPENSES"
  | "FINANCIAL_RESULT"
  | "INCOME_TAX"
  | "NON_OPERATING";
export type RecurrenceFrequency = "WEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY";

export interface Organization {
  id: string;
  name: string;
  slug: string;
  document?: string;
}

export interface BankAccount {
  id: string;
  name: string;
  type: BankAccountType;
  institution?: string;
  color: string;
  initialBalance: number;
  includeInTotal: boolean;
  creditLimit?: number;
  closingDay?: number;
  dueDay?: number;
  paymentAccountId?: string;
  archived?: boolean;
}

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  dreGroup: DreGroup;
  archived?: boolean;
}

export interface CostCenter {
  id: string;
  name: string;
  code: string;
  color: string;
  budget?: number;
  archived?: boolean;
}

export interface Contact {
  id: string;
  name: string;
  type: ContactType;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  status: TransactionStatus;
  description: string;
  notes?: string;
  amount: number;
  competenceDate: Date;
  dueDate: Date;
  paidAt: Date | null;
  bankAccountId: string;
  destinationAccountId?: string;
  categoryId?: string;
  costCenterId?: string;
  contactId?: string;
  installmentGroupId?: string;
  installmentNumber?: number;
  installmentTotal?: number;
  /** Ocorrências geradas pela mesma regra de recorrência */
  recurrenceGroupId?: string;
  createdAt?: Date;
}

export interface FinanceDataset {
  organization: Organization;
  bankAccounts: BankAccount[];
  categories: Category[];
  costCenters: CostCenter[];
  contacts: Contact[];
  transactions: Transaction[];
}

export type PeriodKey = "30d" | "month" | "year" | "6m";

/** Filtros da listagem de transações (vindos da URL) */
export interface TransactionQuery {
  q?: string;
  type?: TransactionType;
  status?: DisplayStatus;
  categoryId?: string;
  accountId?: string;
  costCenterId?: string;
  /** intervalo sobre a data de vencimento */
  from?: Date;
  to?: Date;
  sort: "dueDate" | "amount" | "description";
  dir: "asc" | "desc";
  page: number;
  pageSize: number;
}

export interface TransactionPage {
  rows: Transaction[];
  total: number;
  totals: { income: number; expense: number };
}

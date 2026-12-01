import type { DateKey } from "@/lib/dates";
import type {
  BankAccountType,
  CategoryType,
  ContactType,
  DisplayStatus,
  DreGroup,
  TransactionStatus,
  TransactionType,
} from "./finance";

/**
 * DTOs serializáveis enviados do servidor para componentes client.
 * Datas de calendário viajam como "yyyy-MM-dd" (ver lib/dates.ts).
 */

export interface TransactionDTO {
  id: string;
  type: TransactionType;
  status: DisplayStatus;
  rawStatus: TransactionStatus;
  description: string;
  notes?: string;
  amount: number;
  dueDate: DateKey;
  competenceDate: DateKey;
  paidAt: DateKey | null;
  bankAccountId: string;
  accountName: string;
  destinationAccountId?: string;
  destinationAccountName?: string;
  categoryId?: string;
  category?: { name: string; color: string; icon: string };
  costCenterId?: string;
  costCenterName?: string;
  contactId?: string;
  contactName?: string;
  /** "3/10" */
  installment?: string;
  groupId?: string;
  groupKind?: "INSTALLMENT" | "RECURRENCE";
}

export interface AccountOption {
  id: string;
  name: string;
  type: BankAccountType;
  archived?: boolean;
}

export interface CategoryOption {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  dreGroup: DreGroup;
  archived?: boolean;
}

export interface CostCenterOption {
  id: string;
  name: string;
  code: string;
  archived?: boolean;
}

export interface ContactOption {
  id: string;
  name: string;
  type: ContactType;
}

/** Listas usadas pelos formulários e filtros em toda a área logada */
export interface FormOptions {
  accounts: AccountOption[];
  categories: CategoryOption[];
  costCenters: CostCenterOption[];
  contacts: ContactOption[];
}

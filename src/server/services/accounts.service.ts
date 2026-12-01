import "server-only";
import { addMonths, getDaysInMonth, setDate, startOfDay, startOfMonth } from "date-fns";
import { toDateKey, type DateKey } from "@/lib/dates";
import type { FinanceRepository } from "@/server/repositories/finance.repository";
import type { BankAccount, BankAccountType } from "@/types/finance";

export interface CardInfo {
  creditLimit: number;
  used: number;
  available: number;
  usage: number;
  closingDay: number;
  dueDay: number;
  /** compras do ciclo atual (fatura aberta) */
  openInvoice: number;
  nextClosing: DateKey;
  nextDue: DateKey;
  paymentAccountId?: string;
}

export interface AccountDTO {
  id: string;
  name: string;
  type: BankAccountType;
  institution?: string;
  color: string;
  initialBalance: number;
  includeInTotal: boolean;
  balance: number;
  monthIn: number;
  monthOut: number;
  card?: CardInfo;
  /** valores crus para o formulário de edição */
  raw: BankAccount;
}

const dayIn = (month: Date, day: number) => setDate(month, Math.min(day, getDaysInMonth(month)));

/** Próximo fechamento e vencimento a partir de hoje */
export function cardCycle(closingDay: number, dueDay: number, today: Date) {
  const thisMonth = startOfMonth(today);
  let closing = dayIn(thisMonth, closingDay);
  if (today >= closing) closing = dayIn(addMonths(thisMonth, 1), closingDay);
  const prevClosing = dayIn(addMonths(startOfMonth(closing), -1), closingDay);
  // vencimento cai no mesmo mês do fechamento ou no seguinte (se o dia de vencimento for antes do fechamento)
  let due = dayIn(startOfMonth(closing), dueDay);
  if (due <= closing) due = dayIn(addMonths(startOfMonth(closing), 1), dueDay);
  return { prevClosing, closing, due };
}

export async function listAccounts(repo: FinanceRepository, orgId: string, now = new Date()) {
  const today = startOfDay(now);
  const monthStart = startOfMonth(today);
  const [accounts, balances, txs] = await Promise.all([
    repo.listBankAccounts(orgId),
    repo.getAccountBalances(orgId),
    repo.listTransactionsSince(orgId, addMonths(monthStart, -2)),
  ]);

  const result: AccountDTO[] = accounts
    .filter((a) => !a.archived)
    .map((a) => {
      const balance = balances.get(a.id) ?? a.initialBalance;
      let monthIn = 0;
      let monthOut = 0;
      for (const t of txs) {
        if (t.status !== "PAID" || !t.paidAt || t.paidAt < monthStart) continue;
        if (t.bankAccountId === a.id) {
          if (t.type === "INCOME") monthIn += t.amount;
          else monthOut += t.amount;
        } else if (t.type === "TRANSFER" && t.destinationAccountId === a.id) monthIn += t.amount;
      }

      let card: CardInfo | undefined;
      if (a.type === "CREDIT_CARD" && a.creditLimit && a.closingDay && a.dueDay) {
        const { prevClosing, closing, due } = cardCycle(a.closingDay, a.dueDay, today);
        const used = Math.max(0, -balance);
        const openInvoice = txs
          .filter((t) => t.bankAccountId === a.id && t.type === "EXPENSE" && t.dueDate >= prevClosing && t.dueDate < closing)
          .reduce((s, t) => s + t.amount, 0);
        card = {
          creditLimit: a.creditLimit,
          used,
          available: Math.max(0, a.creditLimit - used),
          usage: Math.min(1, used / a.creditLimit),
          closingDay: a.closingDay,
          dueDay: a.dueDay,
          openInvoice,
          nextClosing: toDateKey(closing),
          nextDue: toDateKey(due),
          paymentAccountId: a.paymentAccountId,
        };
      }

      return {
        id: a.id,
        name: a.name,
        type: a.type,
        institution: a.institution,
        color: a.color,
        initialBalance: a.initialBalance,
        includeInTotal: a.includeInTotal,
        balance,
        monthIn,
        monthOut,
        card,
        raw: a,
      };
    });

  const totals = {
    available: result.filter((a) => a.includeInTotal && a.type !== "CREDIT_CARD").reduce((s, a) => s + a.balance, 0),
    cardDebt: result.filter((a) => a.card).reduce((s, a) => s + (a.card?.used ?? 0), 0),
  };
  return { accounts: result, totals };
}

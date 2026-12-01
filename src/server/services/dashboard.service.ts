import "server-only";
import { addDays, endOfMonth, startOfDay, startOfMonth, subMonths } from "date-fns";
import { inRange, resolvePeriod, type DateRange } from "@/lib/period";
import { balanceEffect, type FinanceRepository } from "@/server/repositories/finance.repository";
import type { TransactionDTO } from "@/types/dto";
import type { Category, PeriodKey, Transaction } from "@/types/finance";
import { loadLookups, toTransactionDTO } from "./transactions.service";

// ─── DTOs consumidos pela UI ────────────────────────────────────────────────
export interface Kpi {
  value: number;
  previous: number | null;
  /** variação relativa (0.12 = +12%). null quando não há base de comparação */
  delta: number | null;
}

export interface CategorySlice {
  id: string;
  name: string;
  color: string | null; // null = "Outros"
  value: number;
  share: number;
}

export interface DashboardOverview {
  organizationName: string;
  period: { key: PeriodKey; label: string; from: Date; to: Date };
  kpis: { balance: Kpi; income: Kpi; expense: Kpi; net: Kpi & { margin: number | null } };
  cashFlow: { key: string; label: string; income: number; expense: number; net: number }[];
  expensesByCategory: { total: number; slices: CategorySlice[] };
  recent: TransactionDTO[];
  upcoming: TransactionDTO[];
  accounts: { id: string; name: string; type: string; color: string; balance: number; creditLimit?: number }[];
}

// ─── Regras de negócio puras (testáveis sem banco) ──────────────────────────
const delta = (value: number, previous: number | null): number | null =>
  previous == null || previous === 0 ? null : (value - previous) / Math.abs(previous);

/** Receitas/despesas realizadas (regime de caixa). Transferências não são resultado. */
function sumRealized(txs: Transaction[], type: "INCOME" | "EXPENSE", range: DateRange) {
  return txs.reduce((s, t) => (t.type === type && t.status === "PAID" && inRange(t.paidAt, range) ? s + t.amount : s), 0);
}

const MAX_SLICES = 5;

export function groupExpensesByCategory(txs: Transaction[], categories: Category[], range: DateRange) {
  const byId = new Map<string, number>();
  for (const t of txs) {
    if (t.type !== "EXPENSE" || t.status !== "PAID" || !inRange(t.paidAt, range)) continue;
    const key = t.categoryId ?? "uncategorized";
    byId.set(key, (byId.get(key) ?? 0) + t.amount);
  }
  const total = [...byId.values()].reduce((a, b) => a + b, 0);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const sorted = [...byId.entries()]
    .map(([id, value]) => ({ id, value, cat: catMap.get(id) }))
    .sort((a, b) => b.value - a.value);

  const top = sorted.slice(0, MAX_SLICES);
  const rest = sorted.slice(MAX_SLICES);
  const slices: CategorySlice[] = top.map((s) => ({
    id: s.id,
    name: s.cat?.name ?? "Sem categoria",
    color: s.cat?.color ?? null,
    value: s.value,
    share: total ? s.value / total : 0,
  }));
  if (rest.length) {
    const value = rest.reduce((a, b) => a + b.value, 0);
    slices.push({ id: "others", name: `Outros (${rest.length})`, color: null, value, share: total ? value / total : 0 });
  }
  return { total, slices };
}

// ─── Use-case principal ─────────────────────────────────────────────────────
export async function getDashboardOverview(
  repo: FinanceRepository,
  orgId: string,
  periodKey: PeriodKey,
  now = new Date(),
): Promise<DashboardOverview> {
  const { current, previous, label } = resolvePeriod(periodKey, now);
  const today = startOfDay(now);
  const chartStart = startOfMonth(subMonths(now, 5));
  const since = [previous.from, chartStart].sort((a, b) => a.getTime() - b.getTime())[0];

  const [org, lookups, balances, txs] = await Promise.all([
    repo.getOrganization(orgId),
    loadLookups(repo, orgId),
    repo.getAccountBalances(orgId),
    repo.listTransactionsSince(orgId, since),
  ]);

  const accounts = [...lookups.accounts.values()].filter((a) => !a.archived);
  const categories = [...lookups.categories.values()];
  const included = accounts.filter((a) => a.includeInTotal);

  // Saldo consolidado agora e ao fim do período anterior (para a variação)
  const balanceNow = included.reduce((s, a) => s + (balances.get(a.id) ?? 0), 0);
  const flowAfterPrev = txs
    .filter((t) => t.paidAt && t.paidAt > previous.to)
    .reduce((s, t) => s + included.reduce((x, a) => x + balanceEffect(t, a.id), 0), 0);
  const balancePrev = balanceNow - flowAfterPrev;

  const income = sumRealized(txs, "INCOME", current);
  const expense = sumRealized(txs, "EXPENSE", current);
  const prevIncome = sumRealized(txs, "INCOME", previous);
  const prevExpense = sumRealized(txs, "EXPENSE", previous);
  const hasPrevData = txs.some((t) => inRange(t.paidAt, previous));

  const net = income - expense;
  const prevNet = prevIncome - prevExpense;

  // Fluxo de caixa mensal — últimos 6 meses
  const cashFlow = Array.from({ length: 6 }, (_, i) => {
    const monthStart = startOfMonth(subMonths(now, 5 - i));
    const range = { from: monthStart, to: endOfMonth(monthStart) };
    const inc = sumRealized(txs, "INCOME", range);
    const exp = sumRealized(txs, "EXPENSE", range);
    return {
      key: monthStart.toISOString().slice(0, 7),
      label: new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(monthStart).replace(".", ""),
      income: inc,
      expense: exp,
      net: inc - exp,
    };
  });

  const recent = txs
    .filter((t) => t.status === "PAID" && t.paidAt && t.paidAt <= now && t.type !== "TRANSFER")
    .sort((a, b) => b.paidAt!.getTime() - a.paidAt!.getTime())
    .slice(0, 7)
    .map((t) => toTransactionDTO(t, lookups, today));

  const horizon = addDays(today, 15);
  const upcoming = txs
    .filter((t) => t.status === "PENDING" && t.dueDate <= horizon)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())
    .slice(0, 7)
    .map((t) => toTransactionDTO(t, lookups, today));

  return {
    organizationName: org?.name ?? "",
    period: { key: periodKey, label, from: current.from, to: current.to },
    kpis: {
      balance: { value: balanceNow, previous: balancePrev, delta: delta(balanceNow, balancePrev) },
      income: { value: income, previous: hasPrevData ? prevIncome : null, delta: hasPrevData ? delta(income, prevIncome) : null },
      expense: { value: expense, previous: hasPrevData ? prevExpense : null, delta: hasPrevData ? delta(expense, prevExpense) : null },
      net: {
        value: net,
        previous: hasPrevData ? prevNet : null,
        delta: hasPrevData ? delta(net, prevNet) : null,
        margin: income ? net / income : null,
      },
    },
    cashFlow,
    expensesByCategory: groupExpensesByCategory(txs, categories, current),
    recent,
    upcoming,
    accounts: accounts.map((a) => ({
      id: a.id,
      name: a.name,
      type: a.type,
      color: a.color,
      balance: balances.get(a.id) ?? 0,
      creditLimit: a.creditLimit,
    })),
  };
}

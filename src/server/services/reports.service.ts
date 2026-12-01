import "server-only";
import { addMonths, endOfMonth, startOfMonth } from "date-fns";
import { inRange, type DateRange } from "@/lib/period";
import type { FinanceRepository } from "@/server/repositories/finance.repository";
import type { Category, DreGroup, Transaction } from "@/types/finance";

// ─── DRE simplificada (regime de competência) ───────────────────────────────
export interface DreLine {
  key: string;
  label: string;
  kind: "group" | "subtotal" | "result" | "category";
  /** sinal com que a linha entra no resultado: +1 receita, -1 despesa */
  sign?: 1 | -1;
  values: number[];
  total: number;
  /** linhas de categoria dentro de um grupo */
  children?: DreLine[];
  /** margem sobre a receita líquida (só em subtotais/resultado) */
  margin?: (number | null)[];
}

export interface DreReport {
  months: { key: string; label: string }[];
  lines: DreLine[];
  netMargin: number | null;
}

const GROUP_LABELS: Record<DreGroup, string> = {
  GROSS_REVENUE: "Receita bruta",
  DEDUCTIONS: "(−) Deduções e impostos sobre vendas",
  COST_OF_SERVICES: "(−) Custos dos serviços prestados",
  OPERATING_EXPENSES: "(−) Despesas operacionais",
  FINANCIAL_RESULT: "(+/−) Resultado financeiro",
  NON_OPERATING: "(+/−) Resultado não operacional",
  INCOME_TAX: "(−) IRPJ e CSLL",
};

export function monthsInRange(range: DateRange) {
  const months: Date[] = [];
  for (let m = startOfMonth(range.from); m <= range.to; m = addMonths(m, 1)) months.push(m);
  return months;
}

export async function buildDre(repo: FinanceRepository, orgId: string, range: DateRange): Promise<DreReport> {
  const months = monthsInRange(range);
  const from = months[0];
  const to = endOfMonth(months[months.length - 1]);
  const [txs, categories] = await Promise.all([repo.listTransactionsByCompetence(orgId, from, to), repo.listCategories(orgId)]);
  const catMap = new Map(categories.map((c) => [c.id, c]));
  const idx = (d: Date) => months.findIndex((m) => d >= m && d <= endOfMonth(m));

  // valores com sinal por categoria e mês (receita +, despesa −)
  const byCat = new Map<string, number[]>();
  for (const t of txs) {
    if (t.type === "TRANSFER" || !t.categoryId) continue;
    const i = idx(t.competenceDate);
    if (i < 0) continue;
    const arr = byCat.get(t.categoryId) ?? Array(months.length).fill(0);
    arr[i] += t.type === "INCOME" ? t.amount : -t.amount;
    byCat.set(t.categoryId, arr);
  }

  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
  const add = (...rows: number[][]) => months.map((_, i) => rows.reduce((s, r) => s + r[i], 0));

  const group = (g: DreGroup): DreLine => {
    const children: DreLine[] = [...byCat.entries()]
      .filter(([id]) => catMap.get(id)?.dreGroup === g)
      .map(([id, values]) => {
        const c = catMap.get(id) as Category;
        return { key: id, label: c.name, kind: "category" as const, values, total: sum(values) };
      })
      .sort((a, b) => Math.abs(b.total) - Math.abs(a.total));
    const values = children.length ? add(...children.map((c) => c.values)) : months.map(() => 0);
    return { key: g, label: GROUP_LABELS[g], kind: "group", values, total: sum(values), children };
  };

  const gross = group("GROSS_REVENUE");
  const deductions = group("DEDUCTIONS");
  const netRevenueValues = add(gross.values, deductions.values);
  const cos = group("COST_OF_SERVICES");
  const grossProfit = add(netRevenueValues, cos.values);
  const opex = group("OPERATING_EXPENSES");
  const ebit = add(grossProfit, opex.values);
  const fin = group("FINANCIAL_RESULT");
  const nonOp = group("NON_OPERATING");
  const ebt = add(ebit, fin.values, nonOp.values);
  const tax = group("INCOME_TAX");
  const net = add(ebt, tax.values);

  const margin = (values: number[]) => values.map((v, i) => (netRevenueValues[i] ? v / netRevenueValues[i] : null));
  const subtotal = (key: string, label: string, values: number[], kind: DreLine["kind"] = "subtotal"): DreLine => ({
    key,
    label,
    kind,
    values,
    total: sum(values),
    margin: margin(values),
  });

  const lines: DreLine[] = [
    gross,
    deductions,
    subtotal("net_revenue", "= Receita líquida", netRevenueValues),
    cos,
    subtotal("gross_profit", "= Lucro bruto", grossProfit),
    opex,
    subtotal("ebit", "= Resultado operacional", ebit),
    fin,
    nonOp,
    subtotal("ebt", "= Resultado antes do IR", ebt),
    tax,
    subtotal("net", "= Lucro líquido", net, "result"),
  ].filter((l) => l.kind !== "group" || l.children?.length || l.key === "GROSS_REVENUE" || l.key === "OPERATING_EXPENSES");

  // arredonda para centavos (evita ruído de ponto flutuante nos relatórios e exportações)
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const round = (l: DreLine) => {
    l.values = l.values.map(r2);
    l.total = r2(l.total);
    l.children?.forEach(round);
  };
  lines.forEach(round);

  const totalNetRevenue = sum(netRevenueValues);
  return {
    months: months.map((m) => ({
      key: m.toISOString().slice(0, 7),
      label: `${new Intl.DateTimeFormat("pt-BR", { month: "short" }).format(m).replace(".", "")}/${String(m.getFullYear()).slice(2)}`,
    })),
    lines,
    netMargin: totalNetRevenue ? sum(net) / totalNetRevenue : null,
  };
}

// ─── Totais por categoria e por centro de custo (regime de caixa) ───────────
function paidIn(txs: Transaction[], range: DateRange) {
  return txs.filter((t) => t.status === "PAID" && inRange(t.paidAt, range) && t.type !== "TRANSFER");
}

export async function categoryTotals(repo: FinanceRepository, orgId: string, range: DateRange) {
  const txs = paidIn(await repo.listTransactionsSince(orgId, range.from), range);
  const map = new Map<string, { total: number; count: number }>();
  for (const t of txs) {
    if (!t.categoryId) continue;
    const cur = map.get(t.categoryId) ?? { total: 0, count: 0 };
    cur.total += t.amount;
    cur.count += 1;
    map.set(t.categoryId, cur);
  }
  return map;
}

export interface CostCenterRow {
  id: string;
  name: string;
  code: string;
  color: string;
  income: number;
  expense: number;
  result: number;
  budget: number | null;
  /** consumo do orçamento (despesa ÷ orçamento do período) */
  usage: number | null;
  count: number;
}

export async function costCenterReport(repo: FinanceRepository, orgId: string, range: DateRange) {
  const [centers, all] = await Promise.all([repo.listCostCenters(orgId), repo.listTransactionsSince(orgId, range.from)]);
  const txs = paidIn(all, range);
  // orçamento proporcional ao período (30 dias ≈ 1 mês; mês corrente = 1)
  const months = Math.max(1, Math.round((range.to.getTime() - range.from.getTime()) / (30.44 * 86_400_000)));

  const rows: CostCenterRow[] = centers
    .filter((c) => !c.archived)
    .map((c) => {
      const mine = txs.filter((t) => t.costCenterId === c.id);
      const income = mine.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amount, 0);
      const expense = mine.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0);
      const budget = c.budget ? c.budget * months : null;
      return {
        id: c.id,
        name: c.name,
        code: c.code,
        color: c.color,
        income,
        expense,
        result: income - expense,
        budget,
        usage: budget ? expense / budget : null,
        count: mine.length,
      };
    });

  const unassigned = txs.filter((t) => !t.costCenterId);
  return {
    rows,
    unassigned: {
      income: unassigned.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amount, 0),
      expense: unassigned.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0),
      count: unassigned.length,
    },
    months,
  };
}

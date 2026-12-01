/**
 * Gerador determinístico de dados de demonstração.
 *
 * Fonte única de verdade para:
 *  • prisma/seed.ts  → popula o PostgreSQL
 *  • MockFinanceRepository → permite rodar o dashboard sem banco
 *
 * Todas as datas são relativas a `reference` (padrão: hoje), então a demo
 * sempre exibe "os últimos 6 meses" — nunca fica com cara de dado velho.
 */
import { addDays, addMonths, getDaysInMonth, setDate, startOfDay, startOfMonth, subDays } from "date-fns";
import type {
  BankAccount,
  Category,
  Contact,
  CostCenter,
  FinanceDataset,
  Transaction,
} from "@/types/finance";

// ─── PRNG determinístico (mulberry32) ────────────────────────────────────────
function createRng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    between: (min: number, max: number) => min + next() * (max - min),
    int: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
  };
}

const money = (v: number) => Math.round(v * 100) / 100;

// ─── Cadastros fixos ─────────────────────────────────────────────────────────
export const DEMO_ORG = {
  id: "org_nimbus",
  name: "Nimbus Tecnologia Ltda",
  slug: "nimbus",
  document: "12.345.678/0001-90",
};

const ACCOUNTS: BankAccount[] = [
  { id: "acc_itau", name: "Itaú PJ", type: "CHECKING", institution: "Itaú Unibanco", color: "#ec7000", initialBalance: 86_400, includeInTotal: true },
  { id: "acc_inter", name: "Inter Empresas", type: "CHECKING", institution: "Banco Inter", color: "#ff7a00", initialBalance: 21_750, includeInTotal: true },
  { id: "acc_cash", name: "Caixa físico", type: "CASH", color: "#64748b", initialBalance: 4_600, includeInTotal: true },
  { id: "acc_invest", name: "CDB Liquidez Diária", type: "INVESTMENT", institution: "Itaú Unibanco", color: "#0ea5e9", initialBalance: 118_000, includeInTotal: true },
  { id: "acc_card", name: "Nubank Empresas", type: "CREDIT_CARD", institution: "Nubank", color: "#820ad1", initialBalance: 0, includeInTotal: false, creditLimit: 60_000, closingDay: 3, dueDay: 10, paymentAccountId: "acc_itau" },
];

export const DEFAULT_CATEGORIES: Category[] = [
  // Receitas
  { id: "cat_retainer", name: "Serviços recorrentes", type: "INCOME", color: "#10b981", icon: "repeat", dreGroup: "GROSS_REVENUE" },
  { id: "cat_projects", name: "Projetos", type: "INCOME", color: "#14b8a6", icon: "briefcase", dreGroup: "GROSS_REVENUE" },
  { id: "cat_saas", name: "Assinaturas SaaS", type: "INCOME", color: "#22c55e", icon: "cloud", dreGroup: "GROSS_REVENUE" },
  { id: "cat_fin_income", name: "Receitas financeiras", type: "INCOME", color: "#84cc16", icon: "trending-up", dreGroup: "FINANCIAL_RESULT" },
  // Despesas
  { id: "cat_payroll", name: "Folha de pagamento", type: "EXPENSE", color: "#257de0", icon: "users", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_prolabore", name: "Pró-labore", type: "EXPENSE", color: "#f47230", icon: "user-round", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_taxes", name: "Impostos", type: "EXPENSE", color: "#00b894", icon: "landmark", dreGroup: "DEDUCTIONS" },
  { id: "cat_software", name: "Software & Infra", type: "EXPENSE", color: "#008a17", icon: "server", dreGroup: "COST_OF_SERVICES" },
  { id: "cat_marketing", name: "Marketing", type: "EXPENSE", color: "#ee7fac", icon: "megaphone", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_office", name: "Ocupação", type: "EXPENSE", color: "#f2a600", icon: "building-2", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_services", name: "Serviços profissionais", type: "EXPENSE", color: "#6a4ce2", icon: "scale", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_equipment", name: "Equipamentos", type: "EXPENSE", color: "#ec4647", icon: "laptop", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_travel", name: "Viagens & eventos", type: "EXPENSE", color: "#8b95a5", icon: "plane", dreGroup: "OPERATING_EXPENSES" },
  { id: "cat_bank_fees", name: "Tarifas bancárias", type: "EXPENSE", color: "#a3abb8", icon: "receipt", dreGroup: "FINANCIAL_RESULT" },
];

const COST_CENTERS: CostCenter[] = [
  { id: "cc_sales", name: "Comercial", code: "CC-100", color: "#00b894", budget: 8_000 },
  { id: "cc_product", name: "Produto & Engenharia", code: "CC-200", color: "#257de0", budget: 95_000 },
  { id: "cc_marketing", name: "Marketing", code: "CC-300", color: "#f2a600", budget: 14_000 },
  { id: "cc_admin", name: "Administrativo", code: "CC-900", color: "#6a4ce2", budget: 70_000 },
];

const CONTACTS: Contact[] = [
  { id: "ct_vertice", name: "Grupo Vértice", type: "CUSTOMER" },
  { id: "ct_lumen", name: "Lumen Saúde", type: "CUSTOMER" },
  { id: "ct_atlas", name: "Atlas Logística", type: "CUSTOMER" },
  { id: "ct_casabrava", name: "Casa Brava Móveis", type: "CUSTOMER" },
  { id: "ct_orbe", name: "Orbe Educação", type: "CUSTOMER" },
  { id: "ct_stripe", name: "Stripe Brasil", type: "CUSTOMER" },
  { id: "ct_aws", name: "Amazon Web Services", type: "SUPPLIER" },
  { id: "ct_contab", name: "Prisma Contabilidade", type: "SUPPLIER" },
  { id: "ct_imob", name: "Imobiliária Paulista", type: "SUPPLIER" },
  { id: "ct_clima", name: "ClimaTec Refrigeração", type: "SUPPLIER" },
];

const RETAINERS = [
  { contactId: "ct_vertice", label: "Grupo Vértice", amount: 42_000, account: "acc_itau" },
  { contactId: "ct_lumen", label: "Lumen Saúde", amount: 31_500, account: "acc_itau" },
  { contactId: "ct_atlas", label: "Atlas Logística", amount: 26_000, account: "acc_itau" },
  { contactId: "ct_casabrava", label: "Casa Brava Móveis", amount: 14_500, account: "acc_inter" },
  { contactId: "ct_orbe", label: "Orbe Educação", amount: 21_000, account: "acc_inter" },
];

const PROJECT_MILESTONES: Record<number, { label: string; contactId: string; amount: number }[]> = {
  [-4]: [{ label: "Projeto: Portal do Paciente — Lumen Saúde (marco 1/3)", contactId: "ct_lumen", amount: 28_000 }],
  [-2]: [{ label: "Projeto: Portal do Paciente — Lumen Saúde (marco 2/3)", contactId: "ct_lumen", amount: 28_000 }],
  [-1]: [{ label: "Projeto: App de rastreio — Atlas Logística", contactId: "ct_atlas", amount: 41_500 }],
  [0]: [{ label: "Projeto: Portal do Paciente — Lumen Saúde (marco 3/3)", contactId: "ct_lumen", amount: 28_000 }],
  [1]: [{ label: "Projeto: Dashboard BI — Grupo Vértice", contactId: "ct_vertice", amount: 36_000 }],
};

export interface GenerateOptions {
  reference?: Date;
  seed?: number;
  /** Meses de histórico (inclui o mês corrente). Padrão: 6 */
  months?: number;
}

export function generateDemoDataset(opts: GenerateOptions = {}): FinanceDataset {
  const ref = startOfDay(opts.reference ?? new Date());
  const rng = createRng(opts.seed ?? 20260101);
  const months = opts.months ?? 6;
  const firstOffset = -(months - 1);

  const transactions: Transaction[] = [];
  let seq = 0;
  const nextId = () => `tx_${String(++seq).padStart(4, "0")}`;

  /** Data no mês (offset relativo ao mês de `ref`) com o dia limitado ao tamanho do mês */
  const dateIn = (offset: number, day: number) => {
    const base = addMonths(startOfMonth(ref), offset);
    return setDate(base, Math.min(day, getDaysInMonth(base)));
  };

  type Draft = Omit<Transaction, "id" | "status" | "paidAt" | "competenceDate"> & {
    competenceDate?: Date;
    /** dias entre vencimento e pagamento efetivo (ex: cliente paga com atraso) */
    settleLagDays?: number;
  };

  const push = (d: Draft) => {
    const { settleLagDays = 0, ...rest } = d;
    const settle = addDays(d.dueDate, settleLagDays);
    const paid = settle <= ref;
    transactions.push({
      ...rest,
      id: nextId(),
      amount: money(d.amount),
      competenceDate: d.competenceDate ?? d.dueDate,
      status: paid ? "PAID" : "PENDING",
      paidAt: paid ? settle : null,
    });
  };

  // Faturamento estimado por mês (usado para o DAS do mês seguinte)
  const grossRevenueByOffset = new Map<number, number>();
  const addRevenue = (offset: number, v: number) =>
    grossRevenueByOffset.set(offset, (grossRevenueByOffset.get(offset) ?? 0) + v);

  for (let m = firstOffset; m <= 1; m++) {
    const step = m - firstOffset; // 0..months
    const growth = 1 + 0.045 * step;
    const isFuture = m === 1;

    // ───────────── RECEITAS ─────────────
    for (const r of RETAINERS) {
      const amount = r.amount * (1 + 0.01 * step);
      push({
        type: "INCOME",
        description: `Mensalidade — ${r.label}`,
        amount,
        dueDate: dateIn(m, 10),
        settleLagDays: rng.int(0, 3),
        bankAccountId: r.account,
        categoryId: "cat_retainer",
        costCenterId: "cc_sales",
        contactId: r.contactId,
        recurrenceGroupId: `rec_${r.contactId}`,
      });
      addRevenue(m, amount);
    }

    for (const day of [7, 21]) {
      const amount = 18_600 * growth * rng.between(0.94, 1.08);
      push({
        type: "INCOME",
        description: "Repasse Stripe — Nimbus Analytics",
        amount,
        dueDate: dateIn(m, day),
        bankAccountId: "acc_itau",
        categoryId: "cat_saas",
        costCenterId: "cc_product",
        contactId: "ct_stripe",
      });
      addRevenue(m, amount);
    }

    for (const p of PROJECT_MILESTONES[m] ?? []) {
      push({
        type: "INCOME",
        description: p.label,
        amount: p.amount,
        dueDate: dateIn(m, rng.int(14, 24)),
        bankAccountId: "acc_itau",
        categoryId: "cat_projects",
        costCenterId: "cc_sales",
        contactId: p.contactId,
      });
      addRevenue(m, p.amount);
    }

    if (!isFuture) {
      push({
        type: "INCOME",
        description: "Rendimento CDB",
        amount: rng.between(1_050, 1_320) * (1 + 0.06 * step),
        dueDate: dateIn(m, 28),
        bankAccountId: "acc_invest",
        categoryId: "cat_fin_income",
        costCenterId: "cc_admin",
      });
    }

    // ───────────── DESPESAS FIXAS (conta corrente) ─────────────
    const payroll = 64_000 * (1 + 0.012 * step) + (step >= 3 ? 7_500 : 0); // contratação no 4º mês
    push({ type: "EXPENSE", description: "Salários", amount: payroll, dueDate: dateIn(m, 5), bankAccountId: "acc_itau", categoryId: "cat_payroll", costCenterId: "cc_product", recurrenceGroupId: "rec_salaries" });
    push({ type: "EXPENSE", description: "Encargos e benefícios (FGTS, VR, saúde)", amount: payroll * 0.22, dueDate: dateIn(m, 7), bankAccountId: "acc_inter", categoryId: "cat_payroll", costCenterId: "cc_admin" });
    push({ type: "EXPENSE", description: "Pró-labore sócios", amount: 22_000, dueDate: dateIn(m, 5), bankAccountId: "acc_itau", categoryId: "cat_prolabore", costCenterId: "cc_admin", recurrenceGroupId: "rec_prolabore" });

    const prevRevenue = grossRevenueByOffset.get(m - 1) ?? 170_000;
    push({ type: "EXPENSE", description: "DAS — Simples Nacional", amount: prevRevenue * 0.096, dueDate: dateIn(m, 20), competenceDate: dateIn(m - 1, 1), bankAccountId: "acc_itau", categoryId: "cat_taxes", costCenterId: "cc_admin" });

    push({ type: "EXPENSE", description: "Aluguel escritório", amount: 9_800, dueDate: dateIn(m, 10), bankAccountId: "acc_itau", categoryId: "cat_office", costCenterId: "cc_admin", contactId: "ct_imob", recurrenceGroupId: "rec_rent" });
    push({ type: "EXPENSE", description: "Condomínio + IPTU", amount: 2_340, dueDate: dateIn(m, 10), bankAccountId: "acc_itau", categoryId: "cat_office", costCenterId: "cc_admin", contactId: "ct_imob" });
    push({ type: "EXPENSE", description: "Energia elétrica", amount: rng.between(880, 1_340), dueDate: dateIn(m, 15), bankAccountId: "acc_inter", categoryId: "cat_office", costCenterId: "cc_admin" });
    push({ type: "EXPENSE", description: "Internet fibra 1 Gb", amount: 449.9, dueDate: dateIn(m, 12), bankAccountId: "acc_inter", categoryId: "cat_office", costCenterId: "cc_admin", recurrenceGroupId: "rec_internet" });
    push({ type: "EXPENSE", description: "Honorários contábeis", amount: 2_400, dueDate: dateIn(m, 8), bankAccountId: "acc_itau", categoryId: "cat_services", costCenterId: "cc_admin", contactId: "ct_contab", recurrenceGroupId: "rec_accounting" });
    push({ type: "EXPENSE", description: "Tarifa pacote PJ", amount: 189, dueDate: dateIn(m, 1), bankAccountId: "acc_itau", categoryId: "cat_bank_fees", costCenterId: "cc_admin" });
    if (!isFuture) push({ type: "EXPENSE", description: "Café e materiais (caixa)", amount: rng.between(320, 610), dueDate: dateIn(m, rng.int(3, 26)), bankAccountId: "acc_cash", categoryId: "cat_office", costCenterId: "cc_admin" });

    // ───────────── CARTÃO DE CRÉDITO (somente compras já realizadas) ─────────────
    const cardPurchases: { description: string; day: number; amount: number; categoryId: string; costCenterId: string; contactId?: string }[] = [
      { description: "AWS — infraestrutura", day: 3, amount: 6_200 * growth * rng.between(0.95, 1.1), categoryId: "cat_software", costCenterId: "cc_product", contactId: "ct_aws" },
      { description: "Google Workspace", day: 1, amount: 1_380, categoryId: "cat_software", costCenterId: "cc_admin" },
      { description: "Figma Organization", day: 12, amount: 945, categoryId: "cat_software", costCenterId: "cc_product" },
      { description: "GitHub Team", day: 9, amount: 812, categoryId: "cat_software", costCenterId: "cc_product" },
      { description: "Slack Pro", day: 18, amount: 690, categoryId: "cat_software", costCenterId: "cc_admin" },
      { description: "Notion Plus", day: 22, amount: 420, categoryId: "cat_software", costCenterId: "cc_admin" },
      { description: "Google Ads", day: 28, amount: 7_000 * rng.between(0.85, 1.2), categoryId: "cat_marketing", costCenterId: "cc_marketing" },
      { description: "Meta Ads", day: 26, amount: 4_500 * rng.between(0.8, 1.2), categoryId: "cat_marketing", costCenterId: "cc_marketing" },
    ];
    if (step === 2) cardPurchases.push({ description: "Estande — Feira TechSul", day: 17, amount: 14_600, categoryId: "cat_travel", costCenterId: "cc_marketing" });
    if (step === 1 || step === 4) cardPurchases.push({ description: "Viagem — reunião com cliente (aéreo + hotel)", day: 13, amount: rng.between(2_800, 4_200), categoryId: "cat_travel", costCenterId: "cc_sales" });

    for (const p of cardPurchases) {
      const date = dateIn(m, p.day);
      if (date > ref) continue;
      push({ type: "EXPENSE", description: p.description, amount: p.amount, dueDate: date, bankAccountId: "acc_card", categoryId: p.categoryId, costCenterId: p.costCenterId, contactId: p.contactId });
    }

    // ───────────── TRANSFERÊNCIAS ─────────────
    if (!isFuture) {
      push({ type: "TRANSFER", description: "Aplicação CDB", amount: 10_000, dueDate: dateIn(m, 15), bankAccountId: "acc_itau", destinationAccountId: "acc_invest" });
    }
  }

  // ───────────── PARCELAMENTO: MacBook Pro 10x no cartão ─────────────
  const purchase = dateIn(firstOffset + 2, 14);
  for (let i = 0; i < 10; i++) {
    const due = addMonths(purchase, i);
    if (due > ref) break; // parcelas futuras aparecem na fatura quando chegarem
    push({
      type: "EXPENSE",
      description: `MacBook Pro 14" (${i + 1}/10)`,
      amount: 1_899,
      dueDate: due,
      competenceDate: purchase,
      bankAccountId: "acc_card",
      categoryId: "cat_equipment",
      costCenterId: "cc_product",
      installmentGroupId: "inst_macbook",
      installmentNumber: i + 1,
      installmentTotal: 10,
    });
  }

  // ───────────── PAGAMENTO DE FATURAS (cartão fecha dia 3, vence dia 10) ─────────────
  for (let m = firstOffset + 1; m <= 1; m++) {
    const closing = dateIn(m, 3);
    const opening = dateIn(m - 1, 3);
    const invoiceTotal = transactions
      .filter((t) => t.bankAccountId === "acc_card" && t.type === "EXPENSE" && t.dueDate >= opening && t.dueDate < closing)
      .reduce((s, t) => s + t.amount, 0);
    if (invoiceTotal > 0) {
      push({ type: "TRANSFER", description: "Pagamento fatura Nubank Empresas", amount: invoiceTotal, dueDate: dateIn(m, 10), bankAccountId: "acc_itau", destinationAccountId: "acc_card" });
    }
  }

  // ───────────── INADIMPLÊNCIA / ATRASOS (para os badges "Atrasado") ─────────────
  // Cliente com mensalidade vencida e não paga
  const lateRetainer = transactions
    .filter((t) => t.contactId === "ct_casabrava" && t.dueDate < subDays(ref, 2))
    .sort((a, b) => b.dueDate.getTime() - a.dueDate.getTime())[0];
  if (lateRetainer) {
    lateRetainer.status = "PENDING";
    lateRetainer.paidAt = null;
  }
  // Fornecedor com boleto em atraso
  push({ type: "EXPENSE", description: "Manutenção ar-condicionado", amount: 1_480, dueDate: subDays(ref, 6), settleLagDays: 999, bankAccountId: "acc_inter", categoryId: "cat_office", costCenterId: "cc_admin", contactId: "ct_clima" });

  transactions.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  return {
    organization: { ...DEMO_ORG },
    bankAccounts: ACCOUNTS.map((a) => ({ ...a })),
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    costCenters: COST_CENTERS.map((c) => ({ ...c })),
    contacts: CONTACTS.map((c) => ({ ...c })),
    transactions,
  };
}

import { fromDateKey, isDateKey } from "@/lib/dates";
import type { DisplayStatus, TransactionQuery, TransactionType } from "@/types/finance";

type Params = Record<string, string | string[] | undefined> | URLSearchParams;

const get = (p: Params, k: string) => {
  const v = p instanceof URLSearchParams ? p.get(k) ?? undefined : p[k];
  return Array.isArray(v) ? v[0] : v || undefined;
};

const TYPES: TransactionType[] = ["INCOME", "EXPENSE", "TRANSFER"];
const STATUSES: DisplayStatus[] = ["PAID", "PENDING", "OVERDUE"];
export const PAGE_SIZES = [10, 20, 50, 100];

/** Converte os parâmetros da URL em um TransactionQuery seguro (valores inválidos são ignorados) */
export function parseTransactionQuery(p: Params, opts: { pageSize?: number } = {}): TransactionQuery {
  const type = get(p, "type") as TransactionType | undefined;
  const status = get(p, "status") as DisplayStatus | undefined;
  const from = get(p, "from");
  const to = get(p, "to");
  const sort = get(p, "sort");
  const page = Number(get(p, "page"));
  const size = Number(get(p, "size"));
  const toDate = to && isDateKey(to) ? fromDateKey(to) : undefined;
  if (toDate) toDate.setHours(23, 59, 59, 999);

  return {
    q: get(p, "q")?.slice(0, 100),
    type: type && TYPES.includes(type) ? type : undefined,
    status: status && STATUSES.includes(status) ? status : undefined,
    categoryId: get(p, "category"),
    accountId: get(p, "account"),
    costCenterId: get(p, "costCenter"),
    from: from && isDateKey(from) ? fromDateKey(from) : undefined,
    to: toDate,
    sort: sort === "amount" || sort === "description" ? sort : "dueDate",
    dir: get(p, "dir") === "asc" ? "asc" : "desc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: opts.pageSize ?? (PAGE_SIZES.includes(size) ? size : 20),
  };
}

/** Parâmetros que representam filtros (usados para "Limpar filtros" e exportação) */
export const FILTER_KEYS = ["q", "type", "status", "category", "account", "costCenter", "from", "to"] as const;

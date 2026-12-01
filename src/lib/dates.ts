/**
 * Datas "de calendário" (vencimento, competência) trafegam entre servidor e
 * navegador como string "yyyy-MM-dd". Assim um vencimento em 10/12 continua
 * 10/12 mesmo se o servidor estiver em UTC e o navegador em UTC-3.
 */
export type DateKey = string;

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateKey(d: Date): DateKey {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isDateKey(v: unknown): v is DateKey {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(fromDateKey(v).getTime());
}

export function formatDateKey(key: DateKey, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" }) {
  return new Intl.DateTimeFormat("pt-BR", opts).format(fromDateKey(key)).replace(".", "");
}

export const todayKey = () => toDateKey(new Date());

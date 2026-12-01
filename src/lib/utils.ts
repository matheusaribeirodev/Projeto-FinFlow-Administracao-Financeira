import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });

export const formatCurrency = (value: number) => brl.format(value);
/**
 * "R$ 176,5 mil" / "R$ 1,2 mi". Implementado à mão porque `notation: "compact"`
 * varia entre versões do ICU (Node × navegador) e quebraria a hidratação.
 */
export function formatCurrencyCompact(value: number) {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const one = (n: number) => n.toFixed(1).replace(/\.0$/, "").replace(".", ",");
  if (abs >= 1e9) return `${sign}R$ ${one(abs / 1e9)} bi`;
  if (abs >= 1e6) return `${sign}R$ ${one(abs / 1e6)} mi`;
  if (abs >= 1e3) return `${sign}R$ ${one(abs / 1e3)} mil`;
  return `${sign}R$ ${Math.round(abs)}`;
}
/** 0.123 → "+12,3%" */
export const formatPercentDelta = (ratio: number) => pct.format(ratio);

export const formatDate = (d: Date, opts: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short" }) =>
  new Intl.DateTimeFormat("pt-BR", opts).format(d).replace(".", "");

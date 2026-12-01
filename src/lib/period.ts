import {
  endOfDay,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  subYears,
} from "date-fns";
import type { PeriodKey } from "@/types/finance";

export interface DateRange {
  from: Date;
  to: Date;
}

export const PERIOD_OPTIONS: { value: PeriodKey; label: string }[] = [
  { value: "30d", label: "Últimos 30 dias" },
  { value: "month", label: "Este mês" },
  { value: "6m", label: "Últimos 6 meses" },
  { value: "year", label: "Este ano" },
];

export function parsePeriod(value: string | string[] | undefined | null, fallback: PeriodKey = "month"): PeriodKey {
  const v = Array.isArray(value) ? value[0] : value;
  return PERIOD_OPTIONS.some((o) => o.value === v) ? (v as PeriodKey) : fallback;
}

/**
 * Retorna o período atual e o período de comparação com a MESMA duração.
 * Ex.: "Este mês" em 18/nov compara 01–18/nov com 01–18/out (e não com outubro inteiro),
 * evitando quedas artificiais no começo de cada mês.
 */
export function resolvePeriod(key: PeriodKey, now = new Date()): { current: DateRange; previous: DateRange; label: string } {
  const to = endOfDay(now);
  let from: Date;
  let prevFrom: Date;
  let prevTo: Date;

  switch (key) {
    case "30d":
      from = startOfDay(subDays(now, 29));
      prevFrom = subDays(from, 30);
      prevTo = endOfDay(subDays(from, 1));
      break;
    case "6m":
      from = startOfMonth(subMonths(now, 5));
      prevFrom = subMonths(from, 6);
      prevTo = endOfDay(subDays(from, 1));
      break;
    case "year":
      from = startOfYear(now);
      prevFrom = subYears(from, 1);
      prevTo = endOfDay(subYears(now, 1));
      break;
    case "month":
    default: {
      from = startOfMonth(now);
      prevFrom = subMonths(from, 1);
      // subMonths já limita ao último dia quando o mês anterior é mais curto (31/mar → 28/fev)
      prevTo = endOfDay(subMonths(now, 1));
      break;
    }
  }

  const label = PERIOD_OPTIONS.find((o) => o.value === key)?.label ?? "";
  return { current: { from, to }, previous: { from: prevFrom, to: prevTo }, label };
}

export const inRange = (d: Date | null | undefined, r: DateRange) => !!d && d >= r.from && d <= r.to;

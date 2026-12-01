"use client";

import { Check } from "lucide-react";
import { CATEGORICAL_LIGHT } from "@/lib/chart-palette";
import { cn } from "@/lib/utils";

/** Paleta validada (CVD) + neutros. Cores fora da paleta via seletor nativo. */
export const SWATCHES = [...CATEGORICAL_LIGHT, "#64748b", "#a3abb8", "#18181b"];

export function ColorPicker({ value, onChange, id }: { value: string; onChange: (v: string) => void; id?: string }) {
  const custom = !SWATCHES.includes(value.toLowerCase());
  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Cor" id={id}>
      {SWATCHES.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value.toLowerCase() === c}
          aria-label={`Cor ${c}`}
          onClick={() => onChange(c)}
          className={cn(
            "grid h-7 w-7 place-items-center rounded-full ring-offset-2 ring-offset-card transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            value.toLowerCase() === c && "ring-2 ring-foreground/60",
          )}
          style={{ backgroundColor: c }}
        >
          {value.toLowerCase() === c && <Check className="h-3.5 w-3.5 text-white" />}
        </button>
      ))}
      <label
        className={cn(
          "relative grid h-7 w-7 cursor-pointer place-items-center overflow-hidden rounded-full border border-dashed text-xs text-muted-foreground ring-offset-2 ring-offset-card",
          custom && "border-solid ring-2 ring-foreground/60",
        )}
        title="Outra cor"
        style={custom ? { backgroundColor: value } : undefined}
      >
        {!custom && "+"}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Escolher outra cor" />
      </label>
    </div>
  );
}

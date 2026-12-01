"use client";

import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-md border border-input bg-card px-3 text-sm shadow-sm outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-[hsl(var(--expense))] aria-[invalid=true]:focus-visible:ring-[hsl(var(--expense)/0.4)]";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldBase, "h-9", className)} {...props} />
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(fieldBase, "min-h-[72px] py-2", className)} {...props} />,
);
Textarea.displayName = "Textarea";

/** Select nativo estilizado — acessível e com o picker nativo no mobile */
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <div className="relative">
      <select ref={ref} className={cn(fieldBase, "h-9 appearance-none pr-8", className)} {...props}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  ),
);
Select.displayName = "Select";

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-sm font-medium leading-none", className)} {...props} />;
}

/** Rótulo + controle + mensagem de erro, com aria ligado */
export function Field({
  label,
  htmlFor,
  error,
  hint,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="text-xs font-medium text-expense" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

const brl = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/**
 * Campo de valor em reais: o usuário digita só números e o campo formata
 * (1 → 0,01 · 1234 → 12,34). `allowNegative` habilita o botão de sinal.
 */
export const MoneyInput = React.forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
    value: number | undefined;
    onValueChange: (v: number | undefined) => void;
    allowNegative?: boolean;
  }
>(({ value, onValueChange, allowNegative, className, ...props }, ref) => {
  const negative = (value ?? 0) < 0;
  const display = value == null ? "" : brl.format(Math.abs(value));
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        {negative ? "−R$" : "R$"}
      </span>
      <input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        className={cn(fieldBase, "tabular h-9 pl-11 text-right", allowNegative && "pr-10", className)}
        value={display}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "").slice(0, 13);
          if (!digits) return onValueChange(undefined);
          const n = Number(digits) / 100;
          onValueChange(negative ? -n : n);
        }}
        {...props}
      />
      {allowNegative && (
        <button
          type="button"
          onClick={() => onValueChange(value == null ? undefined : -value)}
          className="absolute right-1.5 top-1/2 h-6 w-7 -translate-y-1/2 rounded text-sm text-muted-foreground hover:bg-accent"
          aria-label={negative ? "Tornar positivo" : "Tornar negativo"}
          title="Inverter sinal"
        >
          ±
        </button>
      )}
    </div>
  );
});
MoneyInput.displayName = "MoneyInput";

/** Grupo de botões exclusivos (ex.: Despesa | Receita | Transferência) */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; icon?: React.ReactNode; disabled?: boolean }[];
  className?: string;
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className={cn("inline-flex w-full rounded-lg border bg-muted/50 p-0.5", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "flex h-8 flex-1 items-center justify-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors disabled:opacity-40 [&_svg]:size-4",
            value === o.value ? "bg-card text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.icon}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Interruptor acessível (role=switch) */
export function Switch({
  checked,
  onCheckedChange,
  id,
  disabled,
  ...rest
}: { checked: boolean; onCheckedChange: (v: boolean) => void; id?: string; disabled?: boolean } & Pick<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  "aria-label" | "aria-describedby"
>) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onCheckedChange(!checked)}
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50",
        checked ? "bg-primary" : "bg-input",
      )}
      {...rest}
    >
      <span className={cn("inline-block h-4 w-4 rounded-full bg-background shadow transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}

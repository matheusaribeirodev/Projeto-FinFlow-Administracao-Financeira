"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/form-controls";
import { useUrlParams } from "@/lib/hooks/use-url-params";
import { FILTER_KEYS } from "@/lib/transaction-query";
import { cn } from "@/lib/utils";
import type { FormOptions } from "@/types/dto";

export function TransactionFilters({ options }: { options: FormOptions }) {
  const { params, update, pending } = useUrlParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [open, setOpen] = useState(() => FILTER_KEYS.some((k) => k !== "q" && !!params.get(k)));
  const first = useRef(true);

  // busca em tempo real com debounce de 300ms
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = setTimeout(() => update({ q: q.trim() || null }), 300);
    return () => clearTimeout(t);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  // mantém o campo sincronizado se a URL mudar por fora (ex.: "Limpar filtros")
  const urlQ = params.get("q") ?? "";
  useEffect(() => {
    if (urlQ !== q.trim()) setQ(urlQ);
  }, [urlQ]); // eslint-disable-line react-hooks/exhaustive-deps

  const active = FILTER_KEYS.filter((k) => k !== "q" && params.get(k)).length;
  const hasAny = active > 0 || !!urlQ;
  const sel = (k: string) => ({
    value: params.get(k) ?? "",
    onChange: (e: React.ChangeEvent<HTMLSelectElement | HTMLInputElement>) => update({ [k]: e.target.value || null }),
  });

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por descrição, categoria, cliente ou fornecedor…"
            className="pl-9 pr-9"
            aria-label="Buscar transações"
          />
          {pending && <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted-foreground" />}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" className="flex-1 sm:flex-none" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="tx-filters">
            <SlidersHorizontal /> Filtros
            {active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] text-primary-foreground">{active}</span>}
          </Button>
          {hasAny && (
            <Button
              variant="ghost"
              onClick={() => {
                setQ("");
                update(Object.fromEntries(FILTER_KEYS.map((k) => [k, null])));
              }}
            >
              <X /> Limpar
            </Button>
          )}
        </div>
      </div>

      <div id="tx-filters" className={cn("grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7", !open && "hidden")}>
        <Select aria-label="Tipo" {...sel("type")}>
          <option value="">Todos os tipos</option>
          <option value="INCOME">Receitas</option>
          <option value="EXPENSE">Despesas</option>
          <option value="TRANSFER">Transferências</option>
        </Select>
        <Select aria-label="Status" {...sel("status")}>
          <option value="">Todos os status</option>
          <option value="PAID">Pago / recebido</option>
          <option value="PENDING">Pendente</option>
          <option value="OVERDUE">Atrasado</option>
        </Select>
        <Select aria-label="Categoria" {...sel("category")}>
          <option value="">Todas as categorias</option>
          <optgroup label="Receitas">
            {options.categories
              .filter((c) => c.type === "INCOME" && !c.archived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
          <optgroup label="Despesas">
            {options.categories
              .filter((c) => c.type === "EXPENSE" && !c.archived)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
          </optgroup>
        </Select>
        <Select aria-label="Conta" {...sel("account")}>
          <option value="">Todas as contas</option>
          {options.accounts
            .filter((a) => !a.archived)
            .map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
        </Select>
        <Select aria-label="Centro de custo" {...sel("costCenter")}>
          <option value="">Todos os centros</option>
          {options.costCenters
            .filter((c) => !c.archived)
            .map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
        </Select>
        <Input type="date" aria-label="Vencimento a partir de" title="Vencimento a partir de" {...sel("from")} />
        <Input type="date" aria-label="Vencimento até" title="Vencimento até" {...sel("to")} />
      </div>
    </div>
  );
}

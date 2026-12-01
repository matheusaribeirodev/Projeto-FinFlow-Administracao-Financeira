"use client";

import { useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, ArrowUpDown, Check, ChevronLeft, ChevronRight, Copy, Loader2, MoreHorizontal, Pencil, Repeat, RotateCcw, SearchX, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/dashboard/category-icon";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/form-controls";
import { formatDateKey } from "@/lib/dates";
import { useUrlParams } from "@/lib/hooks/use-url-params";
import { PAGE_SIZES } from "@/lib/transaction-query";
import { cn, formatCurrency } from "@/lib/utils";
import { togglePaidAction } from "@/server/actions/transactions";
import type { TransactionDTO } from "@/types/dto";
import { useTransactionSheet } from "./transaction-sheet";

interface Props {
  rows: TransactionDTO[];
  total: number;
  page: number;
  pageCount: number;
  pageSize: number;
  sort: string;
  dir: "asc" | "desc";
}

export function TransactionsTable({ rows, total, page, pageCount, pageSize, sort, dir }: Props) {
  const { update, pending } = useUrlParams();
  const { openEdit, openCreate, requestDelete } = useTransactionSheet();
  const [busy, setBusy] = useState<string | null>(null);

  const toggle = async (t: TransactionDTO) => {
    setBusy(t.id);
    const res = await togglePaidAction(t.id);
    setBusy(null);
    if (!res.ok) return toast.error(res.error);
    const label = t.type === "INCOME" ? (res.data?.paid ? "Recebimento registrado" : "Recebimento estornado") : res.data?.paid ? "Pagamento registrado" : "Pagamento estornado";
    toast.success(label, { description: `${t.description} · ${formatCurrency(t.amount)}` });
  };

  const duplicate = (t: TransactionDTO) =>
    openCreate({
      type: t.type,
      description: t.description.replace(/\s\(\d+\/\d+\)$/, ""),
      amount: t.amount,
      bankAccountId: t.bankAccountId,
      destinationAccountId: t.destinationAccountId,
      categoryId: t.categoryId,
    });

  const sortBy = (field: string) =>
    update({ sort: field, dir: sort === field && dir === "desc" ? "asc" : "desc" }, { resetPage: false });

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed py-16 text-center">
        <SearchX className="h-6 w-6 text-muted-foreground" />
        <div>
          <p className="font-medium">Nenhum lançamento encontrado</p>
          <p className="text-sm text-muted-foreground">Ajuste os filtros ou crie um novo lançamento.</p>
        </div>
        <Button size="sm" onClick={() => openCreate()}>
          Novo lançamento
        </Button>
      </div>
    );
  }

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(total, page * pageSize);

  return (
    <div className={cn("overflow-hidden rounded-xl border bg-card transition-opacity", pending && "opacity-60")}>
      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-sm">
          <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
            <tr>
              <SortHeader label="Vencimento" field="dueDate" sort={sort} dir={dir} onSort={sortBy} className="hidden w-[104px] pl-4 sm:table-cell" />
              <SortHeader label="Descrição" field="description" sort={sort} dir={dir} onSort={sortBy} className="pl-4 sm:pl-3" />
              <th className="hidden w-[170px] px-3 py-2.5 font-medium lg:table-cell">Conta</th>
              <th className="hidden w-[120px] px-3 py-2.5 font-medium md:table-cell">Status</th>
              <SortHeader label="Valor" field="amount" sort={sort} dir={dir} onSort={sortBy} className="w-[118px] text-right sm:w-[150px]" />
              <th className="w-[52px] px-3 py-2.5 pr-4 text-right font-medium sm:w-[92px]">
                <span className="sr-only">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((t) => {
              const isTransfer = t.type === "TRANSFER";
              return (
                <tr key={t.id} className="group cursor-pointer transition-colors hover:bg-muted/40" onClick={() => openEdit(t)}>
                  <td className="hidden whitespace-nowrap py-3 pl-4 pr-3 align-middle sm:table-cell">
                    <span className={cn("tabular", t.status === "OVERDUE" && "font-medium text-expense")}>
                      {formatDateKey(t.dueDate, { day: "2-digit", month: "2-digit", year: "numeric" })}
                    </span>
                  </td>
                  <td className="py-3 pl-4 pr-3 sm:pl-3">
                    <div className="flex items-center gap-3">
                      {isTransfer ? (
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border bg-muted text-muted-foreground" aria-hidden>
                          <ArrowLeftRight className="h-4 w-4" />
                        </span>
                      ) : (
                        <CategoryIcon icon={t.category?.icon} color={t.category?.color} />
                      )}
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 truncate font-medium">
                          <span className="truncate">{t.description}</span>
                          {t.groupKind === "RECURRENCE" && <Repeat className="h-3 w-3 shrink-0 text-muted-foreground" aria-label="Recorrente" />}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {isTransfer ? `${t.accountName} → ${t.destinationAccountName ?? "—"}` : [t.category?.name, t.contactName].filter(Boolean).join(" · ") || "Sem categoria"}
                          <span className="lg:hidden"> · {t.accountName}</span>
                          <span className="sm:hidden"> · {formatDateKey(t.dueDate, { day: "2-digit", month: "2-digit" })}</span>
                        </p>
                        <div className="mt-1 md:hidden">
                          <StatusBadge status={t.status} type={t.type} />
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="hidden truncate px-3 py-3 text-muted-foreground lg:table-cell">{t.accountName}</td>
                  <td className="hidden px-3 py-3 md:table-cell">
                    <StatusBadge status={t.status} type={t.type} />
                  </td>
                  <td
                    className={cn(
                      "tabular whitespace-nowrap px-3 py-3 text-right font-medium",
                      t.type === "INCOME" ? "text-income" : isTransfer ? "text-muted-foreground" : "text-foreground",
                    )}
                  >
                    {t.type === "INCOME" ? "+ " : t.type === "EXPENSE" ? "− " : ""}
                    {formatCurrency(t.amount)}
                  </td>
                  <td className="py-3 pl-1 pr-3 text-right sm:pl-3 sm:pr-4" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      {t.rawStatus === "PENDING" && (
                        <Button
                          variant="outline"
                          size="icon"
                          className="hidden h-8 w-8 sm:inline-flex"
                          disabled={busy === t.id}
                          onClick={() => toggle(t)}
                          title={t.type === "INCOME" ? "Marcar como recebido" : "Marcar como pago"}
                          aria-label={`${t.type === "INCOME" ? "Marcar como recebido" : "Marcar como pago"}: ${t.description}`}
                        >
                          {busy === t.id ? <Loader2 className="animate-spin" /> : <Check />}
                        </Button>
                      )}
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Ações: ${t.description}`}>
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-52">
                          <DropdownMenuItem onSelect={() => openEdit(t)}>
                            <Pencil className="text-muted-foreground" /> Editar
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => toggle(t)}>
                            {t.rawStatus === "PAID" ? <RotateCcw className="text-muted-foreground" /> : <Check className="text-muted-foreground" />}
                            {t.rawStatus === "PAID" ? "Estornar baixa" : t.type === "INCOME" ? "Marcar como recebido" : "Marcar como pago"}
                          </DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => duplicate(t)}>
                            <Copy className="text-muted-foreground" /> Duplicar
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem className="text-expense focus:text-expense" onSelect={() => requestDelete(t)}>
                            <Trash2 /> Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:flex-row">
        <div className="flex items-center gap-3 text-muted-foreground">
          <span className="tabular">
            {first}–{last} de {total}
          </span>
          <Select
            aria-label="Itens por página"
            className="h-8 w-[92px] text-xs"
            value={String(pageSize)}
            onChange={(e) => update({ size: e.target.value })}
          >
            {PAGE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s} / pág.
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update({ page: page - 1 }, { resetPage: false })} aria-label="Página anterior">
            <ChevronLeft />
          </Button>
          <span className="tabular px-3 text-muted-foreground">
            Página {page} de {pageCount}
          </span>
          <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => update({ page: page + 1 }, { resetPage: false })} aria-label="Próxima página">
            <ChevronRight />
          </Button>
        </div>
      </div>
    </div>
  );
}

function SortHeader({
  label,
  field,
  sort,
  dir,
  onSort,
  className,
}: {
  label: string;
  field: string;
  sort: string;
  dir: "asc" | "desc";
  onSort: (f: string) => void;
  className?: string;
}) {
  const active = sort === field;
  const Icon = !active ? ArrowUpDown : dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th className={cn("px-3 py-2.5 font-medium", className)} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" onClick={() => onSort(field)} className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}>
        {label}
        <Icon className="h-3 w-3" />
      </button>
    </th>
  );
}

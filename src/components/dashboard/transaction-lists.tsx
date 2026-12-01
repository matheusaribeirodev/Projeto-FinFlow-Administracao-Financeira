"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowRight, Check, Inbox, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateKey } from "@/lib/dates";
import { cn, formatCurrency } from "@/lib/utils";
import { togglePaidAction } from "@/server/actions/transactions";
import type { TransactionDTO as TransactionRow } from "@/types/dto";
import { useTransactionSheet } from "@/components/transactions/transaction-sheet";
import { CategoryIcon } from "./category-icon";
import { StatusBadge } from "./status-badge";

function Amount({ row }: { row: TransactionRow }) {
  const income = row.type === "INCOME";
  return (
    <span className={cn("tabular whitespace-nowrap text-sm font-medium", income ? "text-income" : "text-foreground")}>
      {income ? "+" : "−"} {formatCurrency(row.amount)}
    </span>
  );
}

function RowMeta({ row }: { row: TransactionRow }) {
  return (
    <p className="truncate text-xs text-muted-foreground">
      {row.category?.name ?? (row.type === "TRANSFER" ? "Transferência" : "Sem categoria")} · {row.accountName}
      {row.installment && <> · parcela {row.installment}</>}
    </p>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
      <Inbox className="h-5 w-5" />
      {text}
    </div>
  );
}

function SectionHeader({ title, description, href = "/transacoes" }: { title: string; description: string; href?: string }) {
  return (
    <CardHeader className="flex-row items-start justify-between space-y-0">
      <div className="space-y-1">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </div>
      <Button asChild variant="ghost" size="sm" className="-mr-2 text-muted-foreground">
        <Link href={href}>
          Ver todas <ArrowRight />
        </Link>
      </Button>
    </CardHeader>
  );
}

export function RecentTransactions({ rows }: { rows: TransactionRow[] }) {
  const { openEdit } = useTransactionSheet();
  return (
    <Card>
      <SectionHeader title="Transações recentes" description="Últimas movimentações efetivadas" />
      <CardContent className="pt-3">
        {rows.length === 0 ? (
          <EmptyState text="Nenhuma movimentação ainda." />
        ) : (
          <ul className="divide-y">
            {rows.map((row) => (
              <li
                key={row.id}
                className="-mx-2 flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/50"
                onClick={() => openEdit(row)}
              >
                <CategoryIcon icon={row.category?.icon} color={row.category?.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{row.description}</p>
                  <RowMeta row={row} />
                </div>
                <div className="flex flex-col items-end gap-1">
                  <Amount row={row} />
                  <span className="text-[11px] text-muted-foreground">{formatDateKey(row.paidAt ?? row.dueDate)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function UpcomingBills({ rows }: { rows: TransactionRow[] }) {
  // Remove da lista imediatamente ao baixar; o revalidatePath traz KPIs/saldo atualizados
  const { openEdit } = useTransactionSheet();
  const [paidIds, setPaidIds] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const optimisticRows = rows.filter((r) => !paidIds.has(r.id));
  const overdueCount = optimisticRows.filter((r) => r.status === "OVERDUE").length;

  const handlePay = (row: TransactionRow) =>
    startTransition(async () => {
      setBusyId(row.id);
      const res = await togglePaidAction(row.id);
      setBusyId(null);
      if (res.ok) {
        setPaidIds((prev) => new Set(prev).add(row.id));
        toast.success(row.type === "INCOME" ? "Recebimento registrado" : "Pagamento registrado", {
          description: `${row.description} · ${formatCurrency(row.amount)}`,
        });
      } else {
        toast.error(res.error);
      }
    });

  return (
    <Card>
      <SectionHeader
        title="Contas a vencer"
        href="/transacoes?sort=dueDate&dir=asc&status=PENDING"
        description={overdueCount ? `Próximos 15 dias · ${overdueCount} em atraso` : "Próximos 15 dias"}
      />
      <CardContent className="pt-3">
        {optimisticRows.length === 0 ? (
          <EmptyState text="Tudo em dia por aqui." />
        ) : (
          <ul className="divide-y">
            {optimisticRows.map((row) => (
              <li key={row.id} className="group -mx-2 flex cursor-pointer items-center gap-3 rounded-md px-2 py-2.5 transition-colors hover:bg-muted/50" onClick={() => openEdit(row)}>
                <div className="flex w-10 shrink-0 flex-col items-center rounded-md border py-1 text-center leading-none">
                  <span className="text-[10px] uppercase text-muted-foreground">{formatDateKey(row.dueDate, { month: "short" })}</span>
                  <span className={cn("tabular mt-0.5 text-sm font-semibold", row.status === "OVERDUE" && "text-expense")}>
                    {formatDateKey(row.dueDate, { day: "2-digit" })}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{row.description}</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <StatusBadge status={row.status} type={row.type} />
                    <span className="hidden truncate text-xs text-muted-foreground sm:inline">{row.category?.name}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Amount row={row} />
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePay(row);
                    }}
                    disabled={busyId !== null}
                    title={row.type === "INCOME" ? "Marcar como recebido" : "Marcar como pago"}
                    aria-label={`${row.type === "INCOME" ? "Marcar como recebido" : "Marcar como pago"}: ${row.description}`}
                  >
                    {busyId === row.id ? <Loader2 className="animate-spin" /> : <Check />}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

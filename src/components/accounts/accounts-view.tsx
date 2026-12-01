"use client";

import { useState } from "react";
import Link from "next/link";
import { Archive, ArrowLeftRight, Banknote, CreditCard, Landmark, List, MoreHorizontal, Pencil, PiggyBank, Plus, Receipt, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useTransactionSheet } from "@/components/transactions/transaction-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { formatDateKey } from "@/lib/dates";
import { cn, formatCurrency } from "@/lib/utils";
import { archiveAccountAction } from "@/server/actions/registry";
import type { AccountDTO } from "@/server/services/accounts.service";
import type { BankAccount, BankAccountType } from "@/types/finance";
import { ACCOUNT_TYPE_LABEL, AccountFormDialog } from "./account-form-dialog";

const ICONS = { CHECKING: Landmark, SAVINGS: PiggyBank, CASH: Banknote, INVESTMENT: PiggyBank, CREDIT_CARD: CreditCard };

export function AccountsView({ accounts, totals }: { accounts: AccountDTO[]; totals: { available: number; cardDebt: number } }) {
  const [dialog, setDialog] = useState<{ account: BankAccount | null; type: BankAccountType } | null>(null);
  const [toArchive, setToArchive] = useState<AccountDTO | null>(null);
  const { openCreate } = useTransactionSheet();

  const paymentAccounts = accounts.filter((a) => a.type !== "CREDIT_CARD").map((a) => ({ id: a.id, name: a.name }));
  const banks = accounts.filter((a) => a.type !== "CREDIT_CARD");
  const cards = accounts.filter((a) => a.type === "CREDIT_CARD");

  const openNew = (type: BankAccountType = "CHECKING") => setDialog({ account: null, type });
  const openEditAccount = (a: AccountDTO) => setDialog({ account: a.raw, type: a.type });

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat icon={Wallet} label="Saldo disponível" value={totals.available} hint="Contas somadas no consolidado" />
        <Stat icon={CreditCard} label="Faturas em aberto" value={-totals.cardDebt} hint={`${cards.length} cartão(ões)`} />
        <Stat icon={Landmark} label="Posição líquida" value={totals.available - totals.cardDebt} hint="Disponível − cartões" />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Contas</h2>
          <Button size="sm" variant="outline" onClick={() => openNew()}>
            <Plus /> Nova conta
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {banks.map((a) => {
            const Icon = ICONS[a.type];
            return (
              <Card key={a.id} className="flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: a.color }} aria-hidden>
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{a.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {ACCOUNT_TYPE_LABEL[a.type]}
                      {a.institution && ` · ${a.institution}`}
                      {!a.includeInTotal && " · fora do consolidado"}
                    </p>
                  </div>
                  <AccountMenu
                    account={a}
                    onEdit={() => openEditAccount(a)}
                    onArchive={() => setToArchive(a)}
                    onTransfer={() => openCreate({ type: "TRANSFER", bankAccountId: a.id })}
                  />
                </div>
                <p className={cn("tabular mt-5 text-2xl font-semibold tracking-tight", a.balance < 0 && "text-expense")}>{formatCurrency(a.balance)}</p>
                <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Entradas no mês</p>
                    <p className="tabular font-medium text-income">+ {formatCurrency(a.monthIn)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Saídas no mês</p>
                    <p className="tabular font-medium">− {formatCurrency(a.monthOut)}</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">Cartões de crédito</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() => openNew("CREDIT_CARD")}
          >
            <Plus /> Novo cartão
          </Button>
        </div>
        {cards.length === 0 ? (
          <Card className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
            <CreditCard className="h-5 w-5" />
            Nenhum cartão cadastrado.
          </Card>
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {cards.map((a) => {
              const c = a.card!;
              return (
                <Card key={a.id} className="p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white" style={{ backgroundColor: a.color }} aria-hidden>
                      <CreditCard className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{a.name}</p>
                      <p className="text-xs text-muted-foreground">
                        Fecha dia {c.closingDay} · vence dia {c.dueDay}
                      </p>
                    </div>
                    <AccountMenu account={a} onEdit={() => openEditAccount(a)} onArchive={() => setToArchive(a)} />
                  </div>

                  <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <p className="text-xs text-muted-foreground">Fatura atual</p>
                      <p className="tabular font-semibold">{formatCurrency(c.openInvoice)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Total utilizado</p>
                      <p className="tabular font-semibold">{formatCurrency(c.used)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Disponível</p>
                      <p className="tabular font-semibold">{formatCurrency(c.available)}</p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <div
                      className="h-2 overflow-hidden rounded-full bg-muted"
                      role="meter"
                      aria-label="Limite utilizado"
                      aria-valuemin={0}
                      aria-valuemax={c.creditLimit}
                      aria-valuenow={c.used}
                    >
                      <div
                        className={cn("h-full rounded-full", c.usage > 0.85 ? "bg-[hsl(var(--expense))]" : "bg-foreground/70")}
                        style={{ width: `${c.usage * 100}%` }}
                      />
                    </div>
                    <p className="tabular mt-1.5 text-xs text-muted-foreground">
                      {Math.round(c.usage * 100)}% de {formatCurrency(c.creditLimit)} · fecha em {formatDateKey(c.nextClosing)} · vence em {formatDateKey(c.nextDue)}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 border-t pt-4">
                    <Button
                      size="sm"
                      disabled={c.used <= 0}
                      onClick={() =>
                        openCreate({
                          type: "TRANSFER",
                          description: `Pagamento fatura ${a.name}`,
                          amount: Math.round(c.used * 100) / 100,
                          bankAccountId: c.paymentAccountId ?? paymentAccounts[0]?.id,
                          destinationAccountId: a.id,
                        })
                      }
                    >
                      <Receipt /> Pagar fatura
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => openCreate({ type: "EXPENSE", bankAccountId: a.id })}>
                      <Plus /> Nova compra
                    </Button>
                    <Button size="sm" variant="ghost" asChild>
                      <Link href={`/transacoes?account=${a.id}`}>
                        <List /> Lançamentos
                      </Link>
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <AccountFormDialog
        key={dialog ? dialog.account?.id ?? `new-${dialog.type}` : "closed"}
        open={!!dialog}
        onOpenChange={(v) => !v && setDialog(null)}
        account={dialog?.account ?? null}
        defaultType={dialog?.type ?? "CHECKING"}
        paymentAccounts={paymentAccounts}
      />

      <ConfirmDialog
        open={!!toArchive}
        onOpenChange={(v) => !v && setToArchive(null)}
        options={
          toArchive && {
            title: `Arquivar ${toArchive.name}?`,
            description: "A conta deixa de aparecer nas listas e formulários. Os lançamentos existentes são mantidos no histórico.",
            confirmLabel: "Arquivar",
            destructive: true,
          }
        }
        onConfirm={async () => {
          if (!toArchive) return;
          const res = await archiveAccountAction(toArchive.id);
          if (res.ok) {
            toast.success("Conta arquivada", { description: toArchive.name });
            setToArchive(null);
          } else toast.error(res.error);
        }}
      />
    </>
  );
}

function AccountMenu({ account, onEdit, onArchive, onTransfer }: { account: AccountDTO; onEdit: () => void; onArchive: () => void; onTransfer?: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="-mr-2 -mt-1 h-8 w-8" aria-label={`Ações: ${account.name}`}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil className="text-muted-foreground" /> Editar
        </DropdownMenuItem>
        {onTransfer && (
          <DropdownMenuItem onSelect={onTransfer}>
            <ArrowLeftRight className="text-muted-foreground" /> Transferir
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href={`/transacoes?account=${account.id}`}>
            <List className="text-muted-foreground" /> Ver lançamentos
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="text-expense focus:text-expense" onSelect={onArchive}>
          <Archive /> Arquivar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Wallet; label: string; value: number; hint: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted-foreground">{label}</p>
        <Icon className="h-4 w-4 text-muted-foreground/70" aria-hidden />
      </div>
      <p className={cn("tabular mt-3 text-2xl font-semibold tracking-tight", value < 0 && "text-expense")}>{formatCurrency(value)}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Card>
  );
}

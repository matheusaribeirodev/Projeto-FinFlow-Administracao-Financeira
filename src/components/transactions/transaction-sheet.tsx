"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ChevronDown, Info, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogDescription, DialogFooter, DialogHeader, DialogTitle, SheetContent } from "@/components/ui/dialog";
import { Field, Input, MoneyInput, Segmented, Select, Switch, Textarea } from "@/components/ui/form-controls";
import { todayKey } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { transactionFormSchema, type TransactionFormValues } from "@/lib/validation";
import { deleteTransactionAction, saveTransactionAction } from "@/server/actions/transactions";
import type { FormOptions, TransactionDTO } from "@/types/dto";
import type { TransactionType } from "@/types/finance";

type CreateDefaults = Partial<Pick<TransactionFormValues, "type" | "bankAccountId" | "destinationAccountId" | "amount" | "description" | "categoryId">>;

interface SheetApi {
  openCreate: (defaults?: CreateDefaults) => void;
  openEdit: (tx: TransactionDTO) => void;
  requestDelete: (tx: TransactionDTO) => void;
  options: FormOptions;
}

const Ctx = createContext<SheetApi | null>(null);

export function useTransactionSheet() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useTransactionSheet deve ser usado dentro de TransactionSheetProvider");
  return ctx;
}

const FREQ_LABEL = { WEEKLY: "Semanal", MONTHLY: "Mensal", QUARTERLY: "Trimestral", YEARLY: "Anual" } as const;

/**
 * Drawer global de criação/edição de lançamentos.
 * Qualquer componente da área logada abre com `useTransactionSheet().openCreate()`.
 */
export function TransactionSheetProvider({ options, children }: { options: FormOptions; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionDTO | null>(null);
  const [initial, setInitial] = useState<TransactionFormValues | null>(null);
  const [toDelete, setToDelete] = useState<TransactionDTO | null>(null);

  const activeAccounts = useMemo(() => options.accounts.filter((a) => !a.archived), [options.accounts]);
  const defaultAccount = activeAccounts.find((a) => a.type === "CHECKING")?.id ?? activeAccounts[0]?.id ?? "";

  const openCreate = useCallback(
    (d: CreateDefaults = {}) => {
      setEditing(null);
      setInitial({
        type: d.type ?? "EXPENSE",
        description: d.description ?? "",
        amount: d.amount as number,
        dueDate: todayKey(),
        competenceDate: "",
        bankAccountId: d.bankAccountId ?? defaultAccount,
        destinationAccountId: d.destinationAccountId ?? "",
        categoryId: d.categoryId ?? "",
        costCenterId: "",
        contactId: "",
        paid: false,
        notes: "",
        repeat: "NONE",
        installments: 2,
        frequency: "MONTHLY",
        occurrences: 12,
      });
      setOpen(true);
    },
    [defaultAccount],
  );

  const openEdit = useCallback((tx: TransactionDTO) => {
    setEditing(tx);
    setInitial({
      type: tx.type,
      description: tx.description,
      amount: tx.amount,
      dueDate: tx.dueDate,
      competenceDate: tx.competenceDate !== tx.dueDate ? tx.competenceDate : "",
      bankAccountId: tx.bankAccountId,
      destinationAccountId: tx.destinationAccountId ?? "",
      categoryId: tx.categoryId ?? "",
      costCenterId: tx.costCenterId ?? "",
      contactId: tx.contactId ?? "",
      paid: tx.rawStatus === "PAID",
      notes: tx.notes ?? "",
      repeat: "NONE",
      installments: 2,
      frequency: "MONTHLY",
      occurrences: 12,
    });
    setOpen(true);
  }, []);

  const api = useMemo<SheetApi>(() => ({ openCreate, openEdit, requestDelete: setToDelete, options }), [openCreate, openEdit, options]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <SheetContent aria-describedby={undefined}>
          {initial && (
            <TransactionForm
              key={editing?.id ?? "new-" + String(open)}
              initial={initial}
              editing={editing}
              options={options}
              onDone={() => setOpen(false)}
              onDelete={() => {
                setOpen(false);
                if (editing) setToDelete(editing);
              }}
            />
          )}
        </SheetContent>
      </Dialog>
      <DeleteTransactionDialog tx={toDelete} onClose={() => setToDelete(null)} />
    </Ctx.Provider>
  );
}

function DeleteTransactionDialog({ tx, onClose }: { tx: TransactionDTO | null; onClose: () => void }) {
  const grouped = !!tx?.groupId;
  const noun = tx?.groupKind === "INSTALLMENT" ? "parcela" : "ocorrência";
  return (
    <ConfirmDialog
      open={!!tx}
      onOpenChange={(v) => !v && onClose()}
      options={
        tx && {
          title: "Excluir lançamento?",
          description: (
            <>
              <strong className="font-medium text-foreground">{tx.description}</strong> será removido e o saldo das contas recalculado. Essa ação não
              pode ser desfeita.
            </>
          ),
          confirmLabel: "Excluir",
          destructive: true,
          choices: grouped
            ? [
                { value: "single", label: `Somente esta ${noun}` },
                { value: "future", label: `Esta e as próximas`, description: `Remove as ${noun}s a partir desta data` },
                { value: "all", label: `Todas as ${noun}s` },
              ]
            : undefined,
        }
      }
      onConfirm={async (choice) => {
        if (!tx) return;
        const res = await deleteTransactionAction(tx.id, (choice as "single" | "future" | "all") ?? "single");
        if (res.ok) {
          toast.success(res.data && res.data.count > 1 ? `${res.data.count} lançamentos excluídos` : "Lançamento excluído");
          onClose();
        } else toast.error(res.error);
      }}
    />
  );
}

const TYPE_OPTIONS: { value: TransactionType; label: string; icon: React.ReactNode }[] = [
  { value: "EXPENSE", label: "Despesa", icon: <ArrowUpRight /> },
  { value: "INCOME", label: "Receita", icon: <ArrowDownLeft /> },
  { value: "TRANSFER", label: "Transferência", icon: <ArrowLeftRight /> },
];

function TransactionForm({
  initial,
  editing,
  options,
  onDone,
  onDelete,
}: {
  initial: TransactionFormValues;
  editing: TransactionDTO | null;
  options: FormOptions;
  onDone: () => void;
  onDelete: () => void;
}) {
  const [showMore, setShowMore] = useState(!!(initial.competenceDate || initial.notes || initial.costCenterId));
  const form = useForm<TransactionFormValues>({ resolver: zodResolver(transactionFormSchema), defaultValues: initial });
  const { register, control, watch, setValue, setError, handleSubmit, formState } = form;
  const { errors, isSubmitting } = formState;

  const type = watch("type");
  const repeat = watch("repeat");
  const bankAccountId = watch("bankAccountId");
  const amount = watch("amount");
  const installments = watch("installments");
  const categoryId = watch("categoryId");

  const accounts = options.accounts.filter((a) => !a.archived || a.id === initial.bankAccountId || a.id === initial.destinationAccountId);
  const categories = options.categories.filter((c) => c.type === type && (!c.archived || c.id === initial.categoryId));
  const contacts = options.contacts.filter((c) => c.type === "BOTH" || (type === "INCOME" ? c.type === "CUSTOMER" : c.type === "SUPPLIER"));
  const costCenters = options.costCenters.filter((c) => !c.archived || c.id === initial.costCenterId);

  // trocar o tipo limpa a categoria se ela não servir mais
  useEffect(() => {
    if (categoryId && !categories.some((c) => c.id === categoryId)) setValue("categoryId", "");
  }, [type]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveTransactionAction(editing?.id ?? null, values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, msg]) => setError(k as keyof TransactionFormValues, { message: msg }));
      toast.error(res.error);
      return;
    }
    const n = res.data?.count ?? 1;
    toast.success(editing ? "Lançamento atualizado" : n > 1 ? `${n} lançamentos criados` : "Lançamento criado", {
      description: values.description,
    });
    onDone();
  });

  const paidLabel = type === "INCOME" ? "Já foi recebido" : type === "TRANSFER" ? "Já foi transferido" : "Já foi pago";
  const err = (k: keyof TransactionFormValues) => errors[k]?.message as string | undefined;
  const aria = (k: keyof TransactionFormValues) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-error` : undefined });

  return (
    <form onSubmit={onSubmit} className="flex h-full flex-col" noValidate>
      <DialogHeader>
        <DialogTitle>{editing ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
        <DialogDescription>{editing ? "Altere os dados e salve." : "Registre uma receita, despesa ou transferência entre contas."}</DialogDescription>
      </DialogHeader>

      <DialogBody className="space-y-5">
        <Controller
          control={control}
          name="type"
          render={({ field }) => <Segmented ariaLabel="Tipo de lançamento" value={field.value} onChange={field.onChange} options={TYPE_OPTIONS} />}
        />

        {editing?.groupId && (
          <p className="flex gap-2 rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {editing.groupKind === "INSTALLMENT" ? `Parcela ${editing.installment}.` : "Lançamento recorrente."} As alterações valem só para esta
            ocorrência.
          </p>
        )}

        <Field label="Descrição" htmlFor="description" error={err("description")}>
          <Input id="description" placeholder="Ex.: Aluguel do escritório" autoFocus={!editing} {...register("description")} {...aria("description")} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={repeat === "INSTALLMENTS" ? "Valor total" : "Valor"} htmlFor="amount" error={err("amount")}>
            <Controller
              control={control}
              name="amount"
              render={({ field }) => <MoneyInput id="amount" value={field.value} onValueChange={field.onChange} onBlur={field.onBlur} {...aria("amount")} />}
            />
          </Field>
          <Field label="Vencimento" htmlFor="dueDate" error={err("dueDate")}>
            <Input id="dueDate" type="date" {...register("dueDate")} {...aria("dueDate")} />
          </Field>
        </div>

        <div className={cn("grid gap-4", type === "TRANSFER" && "sm:grid-cols-2")}>
          <Field label={type === "TRANSFER" ? "De (origem)" : "Conta"} htmlFor="bankAccountId" error={err("bankAccountId")}>
            <Select id="bankAccountId" {...register("bankAccountId")} {...aria("bankAccountId")}>
              <option value="">Selecione…</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          {type === "TRANSFER" && (
            <Field label="Para (destino)" htmlFor="destinationAccountId" error={err("destinationAccountId")}>
              <Select id="destinationAccountId" {...register("destinationAccountId")} {...aria("destinationAccountId")}>
                <option value="">Selecione…</option>
                {accounts
                  .filter((a) => a.id !== bankAccountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
        </div>

        {type !== "TRANSFER" && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Categoria" htmlFor="categoryId" error={err("categoryId")}>
              <Select id="categoryId" {...register("categoryId")} {...aria("categoryId")}>
                <option value="">Selecione…</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={type === "INCOME" ? "Cliente" : "Fornecedor"} htmlFor="contactId">
              <Select id="contactId" {...register("contactId")}>
                <option value="">Nenhum</option>
                {contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        {!editing && (
          <div className="space-y-3 rounded-lg border p-4">
            <Controller
              control={control}
              name="repeat"
              render={({ field }) => (
                <Segmented
                  ariaLabel="Repetição"
                  value={field.value}
                  onChange={field.onChange}
                  options={[
                    { value: "NONE", label: "Único" },
                    { value: "INSTALLMENTS", label: "Parcelado", disabled: type === "TRANSFER" },
                    { value: "RECURRING", label: "Recorrente" },
                  ]}
                />
              )}
            />
            {repeat === "INSTALLMENTS" && (
              <Field
                label="Número de parcelas"
                htmlFor="installments"
                error={err("installments")}
                hint={amount && installments ? `${installments}x de ${(amount / installments).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · mensal` : undefined}
              >
                <Input id="installments" type="number" min={2} max={60} {...register("installments", { valueAsNumber: true })} {...aria("installments")} />
              </Field>
            )}
            {repeat === "RECURRING" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Frequência" htmlFor="frequency" error={err("frequency")}>
                  <Select id="frequency" {...register("frequency")}>
                    {Object.entries(FREQ_LABEL).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Repetir por" htmlFor="occurrences" error={err("occurrences")} hint="Número de ocorrências">
                  <Input id="occurrences" type="number" min={2} max={60} {...register("occurrences", { valueAsNumber: true })} {...aria("occurrences")} />
                </Field>
              </div>
            )}
            {repeat === "NONE" && <p className="text-xs text-muted-foreground">Use “Parcelado” para compras em parcelas e “Recorrente” para mensalidades e assinaturas.</p>}
          </div>
        )}

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div>
            <p className="text-sm font-medium" id="paid-label">
              {paidLabel}
            </p>
            <p className="text-xs text-muted-foreground">
              {repeat !== "NONE" && !editing ? "Vale para a primeira ocorrência." : "Atualiza o saldo da conta imediatamente."}
            </p>
          </div>
          <Controller
            control={control}
            name="paid"
            render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} aria-label={paidLabel} />}
          />
        </div>

        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
          aria-expanded={showMore}
        >
          <ChevronDown className={cn("h-4 w-4 transition-transform", showMore && "rotate-180")} />
          Mais opções
        </button>
        {showMore && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Competência" htmlFor="competenceDate" error={err("competenceDate")} hint="Mês do DRE. Padrão: vencimento.">
                <Input id="competenceDate" type="date" {...register("competenceDate")} {...aria("competenceDate")} />
              </Field>
              <Field label="Centro de custo" htmlFor="costCenterId">
                <Select id="costCenterId" {...register("costCenterId")}>
                  <option value="">Nenhum</option>
                  {costCenters.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code ? `${c.code} · ` : ""}
                      {c.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <Field label="Observações" htmlFor="notes" error={err("notes")}>
              <Textarea id="notes" rows={3} placeholder="Nº da nota fiscal, detalhes do boleto…" {...register("notes")} />
            </Field>
          </div>
        )}
      </DialogBody>

      <DialogFooter className="sm:justify-between">
        {editing ? (
          <Button type="button" variant="ghost" className="text-expense hover:text-expense" onClick={onDelete}>
            <Trash2 /> Excluir
          </Button>
        ) : (
          <span />
        )}
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <Button type="button" variant="outline" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />}
            {editing ? "Salvar alterações" : "Salvar lançamento"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  );
}

/** Botão "Nova transação" usável em qualquer página */
export function NewTransactionButton({ defaults, children, ...props }: { defaults?: CreateDefaults } & React.ComponentProps<typeof Button>) {
  const { openCreate } = useTransactionSheet();
  return (
    <Button {...props} onClick={() => openCreate(defaults)}>
      {children}
    </Button>
  );
}

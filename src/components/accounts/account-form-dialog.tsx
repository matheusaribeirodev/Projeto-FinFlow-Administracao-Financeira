"use client";

import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input, MoneyInput, Select, Switch } from "@/components/ui/form-controls";
import { accountFormSchema, type AccountFormValues } from "@/lib/validation";
import { saveAccountAction } from "@/server/actions/registry";
import type { BankAccount, BankAccountType } from "@/types/finance";

export const ACCOUNT_TYPE_LABEL: Record<BankAccountType, string> = {
  CHECKING: "Conta corrente",
  SAVINGS: "Poupança",
  CASH: "Caixa físico",
  INVESTMENT: "Investimento",
  CREDIT_CARD: "Cartão de crédito",
};

const toInt = (v: unknown) => (v === "" || v == null || Number.isNaN(Number(v)) ? undefined : Number(v));

export function AccountFormDialog({
  open,
  onOpenChange,
  account,
  defaultType = "CHECKING",
  paymentAccounts,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  account: BankAccount | null;
  defaultType?: BankAccountType;
  paymentAccounts: { id: string; name: string }[];
}) {
  const defaults: AccountFormValues = account
    ? {
        name: account.name,
        type: account.type,
        institution: account.institution ?? "",
        color: account.color,
        initialBalance: account.initialBalance,
        includeInTotal: account.includeInTotal,
        creditLimit: account.creditLimit,
        closingDay: account.closingDay,
        dueDay: account.dueDay,
        paymentAccountId: account.paymentAccountId ?? "",
      }
    : {
        name: "",
        type: defaultType,
        institution: "",
        color: defaultType === "CREDIT_CARD" ? "#6a4ce2" : "#257de0",
        initialBalance: 0,
        includeInTotal: true,
        creditLimit: undefined,
        closingDay: undefined,
        dueDay: undefined,
        paymentAccountId: paymentAccounts[0]?.id ?? "",
      };

  const form = useForm<AccountFormValues>({ resolver: zodResolver(accountFormSchema), defaultValues: defaults });
  const { register, control, watch, handleSubmit, formState, setError, reset } = form;
  const type = watch("type");
  const isCard = type === "CREDIT_CARD";

  useEffect(() => {
    if (open) reset(defaults);
  }, [open, account?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveAccountAction(account?.id ?? null, values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof AccountFormValues, { message: m }));
      return toast.error(res.error);
    }
    toast.success(account ? "Conta atualizada" : isCard ? "Cartão cadastrado" : "Conta cadastrada", { description: values.name });
    onOpenChange(false);
  });

  const e = formState.errors;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{account ? "Editar conta" : "Nova conta ou cartão"}</DialogTitle>
            <DialogDescription>O saldo é calculado automaticamente a partir dos lançamentos pagos.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipo" htmlFor="acc-type">
                <Select id="acc-type" {...register("type")} disabled={!!account}>
                  {Object.entries(ACCOUNT_TYPE_LABEL).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Nome" htmlFor="acc-name" error={e.name?.message}>
                <Input id="acc-name" placeholder={isCard ? "Ex.: Nubank Empresas" : "Ex.: Itaú PJ"} {...register("name")} aria-invalid={!!e.name} />
              </Field>
            </div>
            <Field label="Instituição (opcional)" htmlFor="acc-inst">
              <Input id="acc-inst" placeholder="Ex.: Banco Inter" {...register("institution")} />
            </Field>

            {isCard ? (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Limite" htmlFor="acc-limit" error={e.creditLimit?.message}>
                    <Controller
                      control={control}
                      name="creditLimit"
                      render={({ field }) => <MoneyInput id="acc-limit" value={field.value} onValueChange={field.onChange} aria-invalid={!!e.creditLimit} />}
                    />
                  </Field>
                  <Field label="Dia do fechamento" htmlFor="acc-closing" error={e.closingDay?.message}>
                    <Input id="acc-closing" type="number" min={1} max={28} {...register("closingDay", { setValueAs: toInt })} aria-invalid={!!e.closingDay} />
                  </Field>
                  <Field label="Dia do vencimento" htmlFor="acc-due" error={e.dueDay?.message}>
                    <Input id="acc-due" type="number" min={1} max={28} {...register("dueDay", { setValueAs: toInt })} aria-invalid={!!e.dueDay} />
                  </Field>
                </div>
                <Field label="Conta que paga a fatura" htmlFor="acc-pay" hint="Usada no atalho “Pagar fatura”.">
                  <Select id="acc-pay" {...register("paymentAccountId")}>
                    <option value="">Nenhuma</option>
                    {paymentAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </>
            ) : (
              <div className="grid items-end gap-4 sm:grid-cols-2">
                <Field label="Saldo inicial" htmlFor="acc-initial" error={e.initialBalance?.message} hint="Saldo no dia em que começou a usar o FinFlow.">
                  <Controller
                    control={control}
                    name="initialBalance"
                    render={({ field }) => <MoneyInput id="acc-initial" allowNegative value={field.value} onValueChange={(v) => field.onChange(v ?? 0)} />}
                  />
                </Field>
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:mb-5">
                  <label htmlFor="acc-total" className="text-sm">
                    Somar no saldo consolidado
                  </label>
                  <Controller
                    control={control}
                    name="includeInTotal"
                    render={({ field }) => <Switch id="acc-total" checked={field.value} onCheckedChange={field.onChange} />}
                  />
                </div>
              </div>
            )}

            <Field label="Cor" htmlFor="acc-color">
              <Controller control={control} name="color" render={({ field }) => <ColorPicker id="acc-color" value={field.value} onChange={field.onChange} />} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {account ? "Salvar" : "Cadastrar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

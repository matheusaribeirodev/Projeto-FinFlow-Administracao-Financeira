"use client";

import { useState } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, FolderKanban, List, Loader2, MoreHorizontal, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ColorPicker } from "@/components/ui/color-picker";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, Input, MoneyInput } from "@/components/ui/form-controls";
import { cn, formatCurrency } from "@/lib/utils";
import { costCenterFormSchema, type CostCenterFormValues } from "@/lib/validation";
import { archiveCostCenterAction, saveCostCenterAction } from "@/server/actions/registry";
import type { CostCenterRow } from "@/server/services/reports.service";

interface Props {
  rows: (CostCenterRow & { monthlyBudget?: number })[];
  unassigned: { income: number; expense: number; count: number };
  periodLabel: string;
  months: number;
}

export function CostCentersView({ rows, unassigned, periodLabel, months }: Props) {
  const [dialog, setDialog] = useState<{ row: Props["rows"][number] | null } | null>(null);
  const [toRemove, setToRemove] = useState<Props["rows"][number] | null>(null);
  const totals = rows.reduce((a, r) => ({ income: a.income + r.income, expense: a.expense + r.expense }), { income: 0, expense: 0 });

  return (
    <>
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Valores realizados em <span className="font-medium text-foreground">{periodLabel.toLowerCase()}</span>
          {months > 1 && ` · orçamento mensal × ${months} meses`}
        </p>
        <Button size="sm" onClick={() => setDialog({ row: null })}>
          <Plus /> Novo centro de custo
        </Button>
      </div>

      {rows.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 py-14 text-center">
          <FolderKanban className="h-6 w-6 text-muted-foreground" />
          <div>
            <p className="font-medium">Nenhum centro de custo</p>
            <p className="text-sm text-muted-foreground">Crie centros para analisar a rentabilidade por projeto ou departamento.</p>
          </div>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-5 py-2.5 font-medium">Centro de custo</th>
                  <th className="px-3 py-2.5 text-right font-medium">Receitas</th>
                  <th className="px-3 py-2.5 text-right font-medium">Despesas</th>
                  <th className="px-3 py-2.5 text-right font-medium">Resultado</th>
                  <th className="hidden min-w-[200px] px-3 py-2.5 font-medium md:table-cell">Orçamento</th>
                  <th className="w-12 px-3 py-2.5">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => {
                  const over = r.usage != null && r.usage > 1;
                  return (
                    <tr key={r.id}>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: r.color }} aria-hidden />
                          <div className="min-w-0">
                            <p className="truncate font-medium">{r.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {r.code || "Sem código"} · {r.count} lanç.
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="tabular px-3 py-3 text-right text-income">{formatCurrency(r.income)}</td>
                      <td className="tabular px-3 py-3 text-right">{formatCurrency(r.expense)}</td>
                      <td className={cn("tabular px-3 py-3 text-right font-medium", r.result < 0 && "text-expense")}>{formatCurrency(r.result)}</td>
                      <td className="hidden px-3 py-3 md:table-cell">
                        {r.budget ? (
                          <div>
                            <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="meter" aria-label="Uso do orçamento" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((r.usage ?? 0) * 100)}>
                              <div className={cn("h-full rounded-full", over ? "bg-[hsl(var(--expense))]" : "bg-foreground/70")} style={{ width: `${Math.min(1, r.usage ?? 0) * 100}%` }} />
                            </div>
                            <p className={cn("tabular mt-1 flex items-center gap-1 text-xs", over ? "font-medium text-expense" : "text-muted-foreground")}>
                              {over && <AlertTriangle className="h-3 w-3" />}
                              {Math.round((r.usage ?? 0) * 100)}% de {formatCurrency(r.budget)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sem orçamento</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Ações: ${r.name}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onSelect={() => setDialog({ row: r })}>
                              <Pencil className="text-muted-foreground" /> Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/transacoes?costCenter=${r.id}`}>
                                <List className="text-muted-foreground" /> Ver lançamentos
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-expense focus:text-expense" onSelect={() => setToRemove(r)}>
                              <Trash2 /> Remover
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  );
                })}
                {unassigned.count > 0 && (
                  <tr className="text-muted-foreground">
                    <td className="px-5 py-3 italic">Sem centro de custo · {unassigned.count} lanç.</td>
                    <td className="tabular px-3 py-3 text-right">{formatCurrency(unassigned.income)}</td>
                    <td className="tabular px-3 py-3 text-right">{formatCurrency(unassigned.expense)}</td>
                    <td className="tabular px-3 py-3 text-right">{formatCurrency(unassigned.income - unassigned.expense)}</td>
                    <td className="hidden md:table-cell" />
                    <td />
                  </tr>
                )}
              </tbody>
              <tfoot className="border-t bg-muted/30 font-medium">
                <tr>
                  <td className="px-5 py-3">Total</td>
                  <td className="tabular px-3 py-3 text-right">{formatCurrency(totals.income + unassigned.income)}</td>
                  <td className="tabular px-3 py-3 text-right">{formatCurrency(totals.expense + unassigned.expense)}</td>
                  <td className="tabular px-3 py-3 text-right">{formatCurrency(totals.income + unassigned.income - totals.expense - unassigned.expense)}</td>
                  <td className="hidden md:table-cell" />
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </Card>
      )}

      <CostCenterDialog
        key={dialog ? dialog.row?.id ?? "new" : "closed"}
        open={!!dialog}
        onOpenChange={(v) => !v && setDialog(null)}
        row={dialog?.row ?? null}
      />

      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(v) => !v && setToRemove(null)}
        options={
          toRemove && {
            title: `Remover ${toRemove.name}?`,
            description: "O centro deixa de aparecer nos formulários. Lançamentos já vinculados continuam no histórico.",
            confirmLabel: "Remover",
            destructive: true,
          }
        }
        onConfirm={async () => {
          if (!toRemove) return;
          const res = await archiveCostCenterAction(toRemove.id);
          if (res.ok) {
            toast.success("Centro de custo removido", { description: toRemove.name });
            setToRemove(null);
          } else toast.error(res.error);
        }}
      />
    </>
  );
}

function CostCenterDialog({ open, onOpenChange, row }: { open: boolean; onOpenChange: (v: boolean) => void; row: Props["rows"][number] | null }) {
  const form = useForm<CostCenterFormValues>({
    resolver: zodResolver(costCenterFormSchema),
    defaultValues: row ? { name: row.name, code: row.code, color: row.color, budget: row.monthlyBudget } : { name: "", code: "", color: "#257de0", budget: undefined },
  });
  const { register, control, handleSubmit, setError, formState } = form;

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveCostCenterAction(row?.id ?? null, values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof CostCenterFormValues, { message: m }));
      return toast.error(res.error);
    }
    toast.success(row ? "Centro de custo atualizado" : "Centro de custo criado", { description: values.name });
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{row ? "Editar centro de custo" : "Novo centro de custo"}</DialogTitle>
            <DialogDescription>Use para projetos, departamentos ou unidades de negócio.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
              <Field label="Nome" htmlFor="cc-name" error={formState.errors.name?.message}>
                <Input id="cc-name" placeholder="Ex.: Projeto Alfa" {...register("name")} aria-invalid={!!formState.errors.name} />
              </Field>
              <Field label="Código" htmlFor="cc-code" error={formState.errors.code?.message}>
                <Input id="cc-code" placeholder="CC-400" {...register("code")} />
              </Field>
            </div>
            <Field label="Orçamento mensal de despesas (opcional)" htmlFor="cc-budget" error={formState.errors.budget?.message}>
              <Controller control={control} name="budget" render={({ field }) => <MoneyInput id="cc-budget" value={field.value} onValueChange={field.onChange} />} />
            </Field>
            <Field label="Cor" htmlFor="cc-color">
              <Controller control={control} name="color" render={({ field }) => <ColorPicker id="cc-color" value={field.value} onChange={field.onChange} />} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {row ? "Salvar" : "Criar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

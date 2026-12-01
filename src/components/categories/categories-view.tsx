"use client";

import { useState } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { List, Loader2, MoreHorizontal, Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CATEGORY_ICONS, CategoryIcon } from "@/components/dashboard/category-icon";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ColorPicker } from "@/components/ui/color-picker";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Field, Input, Segmented, Select } from "@/components/ui/form-controls";
import { cn, formatCurrency } from "@/lib/utils";
import { categoryFormSchema, type CategoryFormValues } from "@/lib/validation";
import { archiveCategoryAction, saveCategoryAction } from "@/server/actions/registry";
import type { CategoryType, DreGroup } from "@/types/finance";

export interface CategoryRow {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  dreGroup: DreGroup;
  total: number;
  count: number;
}

export const DRE_LABEL: Record<DreGroup, string> = {
  GROSS_REVENUE: "Receita bruta",
  DEDUCTIONS: "Deduções / impostos",
  COST_OF_SERVICES: "Custo dos serviços",
  OPERATING_EXPENSES: "Despesa operacional",
  FINANCIAL_RESULT: "Resultado financeiro",
  NON_OPERATING: "Não operacional",
  INCOME_TAX: "IRPJ / CSLL",
};

const DRE_BY_TYPE: Record<CategoryType, DreGroup[]> = {
  INCOME: ["GROSS_REVENUE", "FINANCIAL_RESULT", "NON_OPERATING"],
  EXPENSE: ["OPERATING_EXPENSES", "COST_OF_SERVICES", "DEDUCTIONS", "FINANCIAL_RESULT", "INCOME_TAX", "NON_OPERATING"],
};

export function CategoriesView({ categories, periodLabel }: { categories: CategoryRow[]; periodLabel: string }) {
  const [tab, setTab] = useState<CategoryType>("EXPENSE");
  const [dialog, setDialog] = useState<{ category: CategoryRow | null } | null>(null);
  const [toRemove, setToRemove] = useState<CategoryRow | null>(null);

  const list = categories.filter((c) => c.type === tab).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "pt-BR"));
  const max = Math.max(1, ...list.map((c) => c.total));
  const sum = list.reduce((s, c) => s + c.total, 0);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          className="sm:w-80"
          ariaLabel="Tipo de categoria"
          value={tab}
          onChange={setTab}
          options={[
            { value: "EXPENSE", label: `Despesas (${categories.filter((c) => c.type === "EXPENSE").length})` },
            { value: "INCOME", label: `Receitas (${categories.filter((c) => c.type === "INCOME").length})` },
          ]}
        />
        <Button size="sm" onClick={() => setDialog({ category: null })}>
          <Plus /> Nova categoria
        </Button>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b bg-muted/40 px-5 py-2.5 text-xs text-muted-foreground">
          <span>Categoria</span>
          <span>
            {tab === "EXPENSE" ? "Gasto" : "Recebido"} · {periodLabel}
          </span>
        </div>
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-sm text-muted-foreground">
            <Tags className="h-5 w-5" /> Nenhuma categoria de {tab === "EXPENSE" ? "despesa" : "receita"}.
          </div>
        ) : (
          <ul className="divide-y">
            {list.map((c) => (
              <li key={c.id} className="flex items-center gap-4 px-5 py-3">
                <CategoryIcon icon={c.icon} color={c.color} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate text-sm font-medium">{c.name}</p>
                    <p className="tabular shrink-0 text-sm font-medium">{formatCurrency(c.total)}</p>
                  </div>
                  <div className="mt-1.5 flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <div className="h-full rounded-full" style={{ width: `${(c.total / max) * 100}%`, backgroundColor: c.color }} />
                    </div>
                    <span className="tabular w-28 shrink-0 text-right text-xs text-muted-foreground">
                      {sum ? `${((c.total / sum) * 100).toFixed(1).replace(".", ",")}%` : "—"} · {c.count} lanç.
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">DRE: {DRE_LABEL[c.dreGroup]}</p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={`Ações: ${c.name}`}>
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-48">
                    <DropdownMenuItem onSelect={() => setDialog({ category: c })}>
                      <Pencil className="text-muted-foreground" /> Editar
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href={`/transacoes?category=${c.id}`}>
                        <List className="text-muted-foreground" /> Ver lançamentos
                      </Link>
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-expense focus:text-expense" onSelect={() => setToRemove(c)}>
                      <Trash2 /> Remover
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CategoryFormDialog
        key={dialog ? dialog.category?.id ?? `new-${tab}` : "closed"}
        open={!!dialog}
        onOpenChange={(v) => !v && setDialog(null)}
        category={dialog?.category ?? null}
        defaultType={tab}
      />

      <ConfirmDialog
        open={!!toRemove}
        onOpenChange={(v) => !v && setToRemove(null)}
        options={
          toRemove && {
            title: `Remover a categoria ${toRemove.name}?`,
            description:
              toRemove.count > 0
                ? "Ela deixa de aparecer nos formulários. Os lançamentos já classificados continuam com essa categoria no histórico e no DRE."
                : "Ela deixa de aparecer nos formulários e filtros.",
            confirmLabel: "Remover",
            destructive: true,
          }
        }
        onConfirm={async () => {
          if (!toRemove) return;
          const res = await archiveCategoryAction(toRemove.id);
          if (res.ok) {
            toast.success("Categoria removida", { description: toRemove.name });
            setToRemove(null);
          } else toast.error(res.error);
        }}
      />
    </>
  );
}

function CategoryFormDialog({
  open,
  onOpenChange,
  category,
  defaultType,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  category: CategoryRow | null;
  defaultType: CategoryType;
}) {
  const form = useForm<CategoryFormValues>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: category
      ? { name: category.name, type: category.type, color: category.color, icon: category.icon, dreGroup: category.dreGroup }
      : { name: "", type: defaultType, color: "#257de0", icon: defaultType === "INCOME" ? "briefcase" : "receipt", dreGroup: DRE_BY_TYPE[defaultType][0] },
  });
  const { register, control, handleSubmit, watch, setValue, setError, formState } = form;
  const type = watch("type");
  const color = watch("color");
  const icon = watch("icon");

  const onSubmit = handleSubmit(async (values) => {
    const res = await saveCategoryAction(category?.id ?? null, values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof CategoryFormValues, { message: m }));
      return toast.error(res.error);
    }
    toast.success(category ? "Categoria atualizada" : "Categoria criada", { description: values.name });
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{category ? "Editar categoria" : "Nova categoria"}</DialogTitle>
            <DialogDescription>Categorias organizam seus lançamentos e alimentam o DRE.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {!category && (
              <Controller
                control={control}
                name="type"
                render={({ field }) => (
                  <Segmented
                    ariaLabel="Tipo"
                    value={field.value}
                    onChange={(v) => {
                      field.onChange(v);
                      setValue("dreGroup", DRE_BY_TYPE[v][0]);
                    }}
                    options={[
                      { value: "EXPENSE", label: "Despesa" },
                      { value: "INCOME", label: "Receita" },
                    ]}
                  />
                )}
              />
            )}

            <div className="flex items-end gap-3">
              <CategoryIcon icon={icon} color={color} className="h-9 w-9" />
              <Field label="Nome" htmlFor="cat-name" error={formState.errors.name?.message} className="flex-1">
                <Input id="cat-name" placeholder="Ex.: Fretes e entregas" {...register("name")} aria-invalid={!!formState.errors.name} />
              </Field>
            </div>

            <Field label="Grupo no DRE" htmlFor="cat-dre">
              <Select id="cat-dre" {...register("dreGroup")}>
                {DRE_BY_TYPE[type].map((g) => (
                  <option key={g} value={g}>
                    {DRE_LABEL[g]}
                  </option>
                ))}
              </Select>
            </Field>

            <Field label="Cor" htmlFor="cat-color">
              <Controller control={control} name="color" render={({ field }) => <ColorPicker id="cat-color" value={field.value} onChange={field.onChange} />} />
            </Field>

            <div className="space-y-1.5">
              <p className="text-sm font-medium">Ícone</p>
              <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-10" role="radiogroup" aria-label="Ícone">
                {Object.entries(CATEGORY_ICONS).map(([key, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={icon === key}
                    aria-label={key}
                    onClick={() => setValue("icon", key)}
                    className={cn(
                      "grid aspect-square place-items-center rounded-md border text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                      icon === key && "border-foreground/50 bg-accent text-foreground",
                    )}
                    style={icon === key ? { color } : undefined}
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {category ? "Salvar" : "Criar categoria"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

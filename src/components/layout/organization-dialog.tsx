"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/form-controls";
import { organizationFormSchema, type OrganizationFormValues } from "@/lib/validation";
import { createOrganizationAction } from "@/server/actions/settings";

export function maskCnpj(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

export function CreateOrganizationDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const form = useForm<OrganizationFormValues>({ resolver: zodResolver(organizationFormSchema), defaultValues: { name: "", document: "" } });
  const { register, handleSubmit, formState, setError, reset, setValue } = form;

  const onSubmit = handleSubmit(async (values) => {
    const res = await createOrganizationAction(values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof OrganizationFormValues, { message: m }));
      return toast.error(res.error);
    }
    toast.success("Organização criada", { description: `${values.name} já está ativa.` });
    reset();
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Nova organização</DialogTitle>
            <DialogDescription>Cada empresa tem contas, categorias e lançamentos separados.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <Field label="Nome da empresa" htmlFor="org-name" error={formState.errors.name?.message}>
              <Input id="org-name" autoFocus placeholder="Ex.: Café Aurora Ltda" {...register("name")} aria-invalid={!!formState.errors.name} />
            </Field>
            <Field label="CNPJ (opcional)" htmlFor="org-doc" error={formState.errors.document?.message}>
              <Input
                id="org-doc"
                inputMode="numeric"
                placeholder="00.000.000/0000-00"
                {...register("document", { onChange: (e) => setValue("document", maskCnpj(e.target.value)) })}
                aria-invalid={!!formState.errors.document}
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              Criar organização
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

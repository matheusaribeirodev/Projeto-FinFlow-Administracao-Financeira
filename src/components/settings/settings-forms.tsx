"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, LogOut, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { maskCnpj } from "@/components/layout/organization-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Field, Input } from "@/components/ui/form-controls";
import {
  organizationFormSchema,
  profileFormSchema,
  type OrganizationFormValues,
  type ProfileFormValues,
} from "@/lib/validation";
import { logout } from "@/server/actions/auth";
import { resetDemoDataAction, updateOrganizationAction, updateProfileAction } from "@/server/actions/settings";

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-4 border-b py-8 first:pt-0 last:border-0 lg:grid-cols-[280px_1fr] lg:gap-10">
      <div>
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div>{children}</div>
    </div>
  );
}

export function SettingsForms({
  organization,
  user,
  demoMode,
}: {
  organization: { name: string; document?: string };
  user: { name: string; email: string; isDemo: boolean };
  demoMode: boolean;
}) {
  return (
    <div>
      <Section title="Empresa" description="Dados da organização ativa. Aparecem nos relatórios exportados.">
        <OrganizationForm organization={organization} />
      </Section>
      <Section title="Seu perfil" description="Nome e e-mail exibidos no menu do usuário.">
        <ProfileForm user={user} />
      </Section>
      {demoMode && (
        <Section title="Dados de demonstração" description="Você está usando dados fictícios guardados só para a sua sessão.">
          <ResetDemo />
        </Section>
      )}
      <Section title="Sessão" description="Encerre o acesso neste navegador.">
        <form action={logout}>
          <Button variant="outline" type="submit">
            <LogOut /> Sair da conta
          </Button>
        </form>
      </Section>
    </div>
  );
}

function OrganizationForm({ organization }: { organization: { name: string; document?: string } }) {
  const form = useForm<OrganizationFormValues>({
    resolver: zodResolver(organizationFormSchema),
    defaultValues: { name: organization.name, document: organization.document ?? "" },
  });
  const { register, handleSubmit, formState, setValue, setError, reset } = form;
  const onSubmit = handleSubmit(async (values) => {
    const res = await updateOrganizationAction(values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof OrganizationFormValues, { message: m }));
      return toast.error(res.error);
    }
    reset(values);
    toast.success("Dados da empresa salvos");
  });
  return (
    <Card className="p-5">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Razão social / nome" htmlFor="set-org" error={formState.errors.name?.message}>
            <Input id="set-org" {...register("name")} aria-invalid={!!formState.errors.name} />
          </Field>
          <Field label="CNPJ" htmlFor="set-doc" error={formState.errors.document?.message}>
            <Input
              id="set-doc"
              inputMode="numeric"
              placeholder="00.000.000/0000-00"
              {...register("document", { onChange: (e) => setValue("document", maskCnpj(e.target.value)) })}
              aria-invalid={!!formState.errors.document}
            />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            Salvar
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ProfileForm({ user }: { user: { name: string; email: string } }) {
  const form = useForm<ProfileFormValues>({ resolver: zodResolver(profileFormSchema), defaultValues: { name: user.name, email: user.email } });
  const { register, handleSubmit, formState, setError, reset } = form;
  const onSubmit = handleSubmit(async (values) => {
    const res = await updateProfileAction(values);
    if (!res.ok) {
      Object.entries(res.fieldErrors ?? {}).forEach(([k, m]) => setError(k as keyof ProfileFormValues, { message: m }));
      return toast.error(res.error);
    }
    reset(values);
    toast.success("Perfil atualizado");
  });
  return (
    <Card className="p-5">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome" htmlFor="set-name" error={formState.errors.name?.message}>
            <Input id="set-name" autoComplete="name" {...register("name")} aria-invalid={!!formState.errors.name} />
          </Field>
          <Field label="E-mail" htmlFor="set-email" error={formState.errors.email?.message}>
            <Input id="set-email" type="email" autoComplete="email" {...register("email")} aria-invalid={!!formState.errors.email} />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={formState.isSubmitting || !formState.isDirty}>
            {formState.isSubmitting && <Loader2 className="animate-spin" />}
            Salvar
          </Button>
        </div>
      </form>
    </Card>
  );
}

function ResetDemo() {
  const [open, setOpen] = useState(false);
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-sm text-muted-foreground">
        Desfaz tudo o que você criou, editou ou excluiu e volta aos 6 meses de dados da Nimbus Tecnologia.
      </p>
      <Button variant="outline" onClick={() => setOpen(true)} className="shrink-0">
        <RotateCcw /> Restaurar dados
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        options={{
          title: "Restaurar os dados de demonstração?",
          description: "Todas as alterações desta sessão serão perdidas, inclusive organizações criadas.",
          confirmLabel: "Restaurar",
          destructive: true,
        }}
        onConfirm={async () => {
          const res = await resetDemoDataAction();
          if (res.ok) {
            toast.success("Dados de demonstração restaurados");
            setOpen(false);
          } else toast.error(res.error);
        }}
      />
    </Card>
  );
}

"use client";

import { useFormState, useFormStatus } from "react-dom";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/form-controls";
import { enterDemoMode, loginWithEmail, type LoginState } from "@/server/actions/auth";

function Submit({ children, variant }: { children: React.ReactNode; variant?: "default" | "outline" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" variant={variant} className="w-full" disabled={pending}>
      {pending && <Loader2 className="animate-spin" />}
      {children}
    </Button>
  );
}

export function LoginForms({ next }: { next?: string }) {
  const [state, action] = useFormState<LoginState, FormData>(loginWithEmail, undefined);

  return (
    <>
      <form action={enterDemoMode}>
        <input type="hidden" name="next" value={next ?? ""} />
        <Submit>
          <Sparkles /> Entrar como visitante (demo)
        </Submit>
        <p className="mt-2 text-center text-xs text-muted-foreground">Sem cadastro · dados fictícios de 6 meses</p>
      </form>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> ou com e-mail <span className="h-px flex-1 bg-border" />
      </div>

      <form action={action} className="space-y-3" aria-label="Login com e-mail" noValidate>
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="E-mail" htmlFor="login-email" error={state?.fieldErrors?.email}>
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="voce@empresa.com.br"
            className="h-10"
            aria-invalid={!!state?.fieldErrors?.email}
          />
        </Field>
        <Submit variant="outline">
          Entrar <ArrowRight />
        </Submit>
        <p className="text-center text-xs text-muted-foreground">Versão de demonstração: qualquer e-mail entra com dados fictícios.</p>
      </form>
    </>
  );
}

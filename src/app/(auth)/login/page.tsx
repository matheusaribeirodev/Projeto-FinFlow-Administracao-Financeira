import type { Metadata } from "next";
import { LoginForms } from "@/components/auth/login-forms";
import { Logo } from "@/components/layout/logo";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage({ searchParams }: { searchParams: { next?: string } }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 py-12">
          <div className="space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight">Entre na sua conta</h1>
            <p className="text-sm text-muted-foreground">Gestão financeira da sua empresa em um só lugar.</p>
          </div>

          <LoginForms next={searchParams.next} />
        </div>
        <p className="text-xs text-muted-foreground">© {new Date().getFullYear()} FinFlow</p>
      </div>

      <div className="relative hidden overflow-hidden border-l bg-muted/40 lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(var(--brand)/0.18),transparent_60%)]" />
        <div className="relative flex h-full flex-col justify-end gap-4 p-12">
          <blockquote className="max-w-md text-lg font-medium leading-relaxed tracking-tight">
            Fluxo de caixa, contas a pagar e receber, DRE e conciliação — com a clareza que o seu financeiro merece.
          </blockquote>
          <p className="text-sm text-muted-foreground">Multiempresa · Dark mode · Exportação CSV e PDF</p>
        </div>
      </div>
    </div>
  );
}

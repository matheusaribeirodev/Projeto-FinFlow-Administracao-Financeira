import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-muted">
        <Compass className="h-5 w-5 text-muted-foreground" />
      </span>
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">Página não encontrada</h1>
        <p className="text-sm text-muted-foreground">O endereço pode ter mudado ou não existe.</p>
      </div>
      <Button asChild variant="outline">
        <Link href="/dashboard">Ir para a visão geral</Link>
      </Button>
    </div>
  );
}

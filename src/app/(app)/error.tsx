"use client";

import { useEffect } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-6 py-24 text-center">
      <span className="grid h-11 w-11 place-items-center rounded-full bg-[hsl(var(--expense)/0.1)] text-expense">
        <AlertTriangle className="h-5 w-5" />
      </span>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold">Não foi possível carregar os dados</h2>
        <p className="text-sm text-muted-foreground">Tente novamente em instantes. Se o problema continuar, fale com o suporte.</p>
        {error.digest && <p className="font-mono text-xs text-muted-foreground">ref: {error.digest}</p>}
      </div>
      <Button onClick={reset} variant="outline">
        <RotateCcw /> Tentar novamente
      </Button>
    </div>
  );
}

"use client";

import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "./dialog";

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  /** Opções extras (ex.: "Só esta" / "Esta e as próximas") */
  choices?: { value: string; label: string; description?: string }[];
}

/**
 * Diálogo de confirmação reutilizável.
 * `onConfirm` recebe a escolha selecionada (quando há `choices`).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  options,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  options: ConfirmOptions | null;
  onConfirm: (choice?: string) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [choice, setChoice] = useState<string | undefined>(undefined);
  // mantém o último conteúdo durante a animação de fechamento
  const last = useRef<ConfirmOptions | null>(null);
  if (options) last.current = options;
  options = options ?? last.current;
  const selected = choice ?? options?.choices?.[0]?.value;

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!busy) {
          onOpenChange(v);
          if (!v) setChoice(undefined);
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader className="border-b-0 pb-0">
          <DialogTitle>{options?.title}</DialogTitle>
          {options?.description && <DialogDescription>{options.description}</DialogDescription>}
        </DialogHeader>
        {options?.choices && (
          <div role="radiogroup" className="space-y-2 px-6 pt-4">
            {options.choices.map((c) => (
              <label
                key={c.value}
                className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors has-[:checked]:border-foreground/40 has-[:checked]:bg-muted/60"
              >
                <input
                  type="radio"
                  name="confirm-choice"
                  className="mt-0.5 accent-current"
                  checked={selected === c.value}
                  onChange={() => setChoice(c.value)}
                />
                <span>
                  <span className="font-medium">{c.label}</span>
                  {c.description && <span className="block text-xs text-muted-foreground">{c.description}</span>}
                </span>
              </label>
            ))}
          </div>
        )}
        <DialogFooter className="mt-5">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancelar
          </Button>
          <Button
            variant={options?.destructive ? "destructive" : "default"}
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(selected);
              } finally {
                setBusy(false);
                setChoice(undefined);
              }
            }}
          >
            {busy && <Loader2 className="animate-spin" />}
            {options?.confirmLabel ?? "Confirmar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

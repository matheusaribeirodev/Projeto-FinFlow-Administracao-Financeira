"use client";

import { Download, FileSpreadsheet, FileText, Sheet } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/**
 * Exporta respeitando os filtros atuais da URL.
 * `endpoint` = rota da API; `extra` = parâmetros fixos (ex.: período do dashboard).
 */
export function ExportMenu({
  endpoint,
  extra,
  label = "Exportar",
  size = "sm",
}: {
  endpoint: string;
  extra?: Record<string, string>;
  label?: string;
  size?: "sm" | "default";
}) {
  const params = useSearchParams();
  const href = (format: string) => {
    const qs = new URLSearchParams(params.toString());
    qs.delete("page");
    qs.delete("size");
    for (const [k, v] of Object.entries(extra ?? {})) qs.set(k, v);
    qs.set("format", format);
    return `${endpoint}?${qs.toString()}`;
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size={size}>
          <Download /> {label}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Baixar como</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <a href={href("xlsx")} download>
            <FileSpreadsheet className="text-muted-foreground" /> Excel (.xlsx)
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={href("csv")} download>
            <Sheet className="text-muted-foreground" /> CSV
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={href("pdf")} download>
            <FileText className="text-muted-foreground" /> PDF
          </a>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

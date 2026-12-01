import { AlertTriangle, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DisplayStatus, TransactionType } from "@/types/finance";

export function StatusBadge({ status, type }: { status: DisplayStatus; type?: TransactionType }) {
  switch (status) {
    case "PAID":
      return (
        <Badge variant="success">
          <CheckCircle2 /> {type === "INCOME" ? "Recebido" : "Pago"}
        </Badge>
      );
    case "OVERDUE":
      return (
        <Badge variant="danger">
          <AlertTriangle /> Atrasado
        </Badge>
      );
    case "CANCELED":
      return (
        <Badge>
          <XCircle /> Cancelado
        </Badge>
      );
    default:
      return (
        <Badge variant="warning">
          <Clock /> Pendente
        </Badge>
      );
  }
}

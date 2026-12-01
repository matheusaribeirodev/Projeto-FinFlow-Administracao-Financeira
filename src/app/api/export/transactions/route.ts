import { NextResponse, type NextRequest } from "next/server";
import { formatDateKey, toDateKey } from "@/lib/dates";
import { parseTransactionQuery } from "@/lib/transaction-query";
import { EXPORT_FORMATS, exportTransactions, type ExportFormat } from "@/server/services/export.service";
import { listTransactions } from "@/server/services/transactions.service";
import { getAppContext } from "@/server/session";

export const dynamic = "force-dynamic";

/** Exporta as transações com os MESMOS filtros da tabela (sem paginação) */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const format = (params.get("format") ?? "csv") as ExportFormat;
  if (!EXPORT_FORMATS.includes(format)) return NextResponse.json({ error: "Formato inválido" }, { status: 400 });

  const { repo, organizationId, organizations } = await getAppContext();
  const query = parseTransactionQuery(params, { pageSize: 10_000 });
  const { rows } = await listTransactions(repo, organizationId, { ...query, page: 1 });
  const org = organizations.find((o) => o.id === organizationId);

  const range =
    query.from || query.to
      ? `Vencimento ${query.from ? formatDateKey(toDateKey(query.from), { dateStyle: "short" }) : "…"} a ${query.to ? formatDateKey(toDateKey(query.to), { dateStyle: "short" }) : "…"}`
      : "Todos os vencimentos";
  const file = await exportTransactions(format, rows, {
    organization: org?.name ?? "",
    title: "Transações",
    subtitle: `${range} · ${rows.length} lançamentos`,
    filename: `finflow-transacoes-${toDateKey(new Date())}`,
  });

  return new NextResponse(new Uint8Array(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { toDateKey } from "@/lib/dates";
import { parsePeriod, resolvePeriod } from "@/lib/period";
import { EXPORT_FORMATS, exportDre, type ExportFormat } from "@/server/services/export.service";
import { buildDre } from "@/server/services/reports.service";
import { getAppContext } from "@/server/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const format = (params.get("format") ?? "pdf") as ExportFormat;
  if (!EXPORT_FORMATS.includes(format)) return NextResponse.json({ error: "Formato inválido" }, { status: 400 });

  const { repo, organizationId, organizations } = await getAppContext();
  const { current, label } = resolvePeriod(parsePeriod(params.get("period"), "6m"));
  const report = await buildDre(repo, organizationId, current);
  const org = organizations.find((o) => o.id === organizationId);

  const file = await exportDre(format, report, {
    organization: org?.name ?? "",
    title: "DRE — Demonstrativo do Resultado",
    subtitle: `${label} · regime de competência`,
    filename: `finflow-dre-${toDateKey(new Date())}`,
  });

  return new NextResponse(new Uint8Array(file.body), {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "no-store",
    },
  });
}

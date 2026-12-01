import "server-only";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { fromDateKey, type DateKey } from "@/lib/dates";
import type { TransactionDTO } from "@/types/dto";
import type { DreReport } from "./reports.service";

export type ExportFormat = "csv" | "xlsx" | "pdf";
export const EXPORT_FORMATS: ExportFormat[] = ["csv", "xlsx", "pdf"];

export interface ExportFile {
  body: Buffer;
  contentType: string;
  filename: string;
}

interface Meta {
  organization: string;
  title: string;
  subtitle?: string;
  filename: string;
}

const TYPE_LABEL = { INCOME: "Receita", EXPENSE: "Despesa", TRANSFER: "Transferência" } as const;
const STATUS_LABEL = { PAID: "Pago", PENDING: "Pendente", OVERDUE: "Atrasado", CANCELED: "Cancelado" } as const;

const brDate = (k: DateKey | null) => (k ? k.split("-").reverse().join("/") : "");
/** Data "de calendário" para o Excel, sem deslocamento de fuso */
const excelDate = (k: DateKey) => {
  const d = fromDateKey(k);
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
};
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
/** Helvetica (PDF) usa WinAnsi: troca caracteres fora dele */
const pdfText = (s: string) => s.replace(/−/g, "-").replace(/→/g, ">").replace(/[^\x00-\xFF–—‘’“”•…€]/g, "");
const pdfMoney = (v: number) => pdfText(money.format(v));

const signed = (t: TransactionDTO) => (t.type === "EXPENSE" ? -t.amount : t.amount);

// ─── CSV ────────────────────────────────────────────────────────────────────
/** CSV no padrão do Excel brasileiro: separador ";", vírgula decimal, BOM UTF-8 */
function toCsv(headers: string[], rows: (string | number)[][]): Buffer {
  const cell = (v: string | number) => {
    const s = typeof v === "number" ? v.toFixed(2).replace(".", ",") : v;
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers, ...rows].map((r) => r.map(cell).join(";"));
  return Buffer.from("﻿" + lines.join("\r\n"), "utf8");
}

// ─── Transações ─────────────────────────────────────────────────────────────
export async function exportTransactions(format: ExportFormat, rows: TransactionDTO[], meta: Meta): Promise<ExportFile> {
  const headers = ["Vencimento", "Pagamento", "Competência", "Descrição", "Tipo", "Status", "Categoria", "Conta", "Conta destino", "Centro de custo", "Cliente/Fornecedor", "Parcela", "Valor"];

  if (format === "csv") {
    const data = rows.map((t) => [
      brDate(t.dueDate),
      brDate(t.paidAt),
      brDate(t.competenceDate),
      t.description,
      TYPE_LABEL[t.type],
      STATUS_LABEL[t.status],
      t.category?.name ?? "",
      t.accountName,
      t.destinationAccountName ?? "",
      t.costCenterName ?? "",
      t.contactName ?? "",
      t.installment ?? "",
      signed(t),
    ]);
    return { body: toCsv(headers, data), contentType: "text/csv; charset=utf-8", filename: `${meta.filename}.csv` };
  }

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    wb.creator = "FinFlow";
    wb.created = new Date();
    const ws = wb.addWorksheet("Transações", { views: [{ state: "frozen", ySplit: 4 }] });
    ws.columns = [
      { key: "due", width: 12 },
      { key: "paid", width: 12 },
      { key: "comp", width: 12 },
      { key: "desc", width: 44 },
      { key: "type", width: 14 },
      { key: "status", width: 11 },
      { key: "cat", width: 22 },
      { key: "acc", width: 20 },
      { key: "dest", width: 20 },
      { key: "cc", width: 22 },
      { key: "contact", width: 24 },
      { key: "inst", width: 9 },
      { key: "amount", width: 16 },
    ];
    ws.addRow([`${meta.organization} — ${meta.title}`]).font = { bold: true, size: 14 };
    ws.addRow([meta.subtitle ?? ""]).font = { color: { argb: "FF6B7280" } };
    ws.addRow([]);
    const head = ws.addRow(headers);
    head.font = { bold: true };
    head.eachCell((c) => {
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };
      c.border = { bottom: { style: "thin", color: { argb: "FFD4D4D8" } } };
    });
    for (const t of rows) {
      ws.addRow([
        excelDate(t.dueDate),
        t.paidAt ? excelDate(t.paidAt) : null,
        excelDate(t.competenceDate),
        t.description,
        TYPE_LABEL[t.type],
        STATUS_LABEL[t.status],
        t.category?.name ?? "",
        t.accountName,
        t.destinationAccountName ?? "",
        t.costCenterName ?? "",
        t.contactName ?? "",
        t.installment ?? "",
        signed(t),
      ]);
    }
    const first = 5;
    const last = ws.rowCount;
    ws.addRow([]);
    const totalRow = ws.addRow(["", "", "", "Resultado (receitas − despesas)", "", "", "", "", "", "", "", "", rows.length ? { formula: `SUMIF(E${first}:E${last},"<>Transferência",M${first}:M${last})` } : 0]);
    totalRow.font = { bold: true };
    ["A", "B", "C"].forEach((col) => (ws.getColumn(col).numFmt = "dd/mm/yyyy"));
    ws.getColumn("M").numFmt = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
    if (rows.length) ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: last, column: headers.length } };
    const buf = await wb.xlsx.writeBuffer();
    return {
      body: Buffer.from(buf as ArrayBuffer),
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: `${meta.filename}.xlsx`,
    };
  }

  // PDF
  const cols = [
    { label: "Vencimento", width: 62, get: (t: TransactionDTO) => brDate(t.dueDate) },
    { label: "Descrição", width: 230, get: (t: TransactionDTO) => t.description },
    { label: "Categoria", width: 120, get: (t: TransactionDTO) => (t.type === "TRANSFER" ? `> ${t.destinationAccountName ?? ""}` : t.category?.name ?? "") },
    { label: "Conta", width: 110, get: (t: TransactionDTO) => t.accountName },
    { label: "Status", width: 62, get: (t: TransactionDTO) => STATUS_LABEL[t.status] },
    { label: "Valor", width: 90, align: "right" as const, get: (t: TransactionDTO) => pdfMoney(signed(t)) },
  ];
  const income = rows.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amount, 0);
  const expense = rows.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0);
  const body = await renderPdf(meta, "landscape", (doc, table) => {
    table(
      cols.map((c) => ({ label: c.label, width: c.width, align: c.align })),
      rows.map((t) => cols.map((c) => c.get(t))),
    );
    doc.moveDown(0.8);
    doc.font("Helvetica-Bold").fontSize(9);
    doc.text(`Receitas: ${pdfMoney(income)}    Despesas: ${pdfMoney(expense)}    Resultado: ${pdfMoney(income - expense)}    (${rows.length} lançamentos)`, {
      align: "right",
    });
  });
  return { body, contentType: "application/pdf", filename: `${meta.filename}.pdf` };
}

// ─── DRE ────────────────────────────────────────────────────────────────────
export async function exportDre(format: ExportFormat, report: DreReport, meta: Meta): Promise<ExportFile> {
  const flat: { label: string; values: number[]; total: number; bold: boolean; indent: boolean }[] = [];
  for (const l of report.lines) {
    flat.push({ label: l.label, values: l.values, total: l.total, bold: true, indent: false });
    for (const c of l.children ?? []) flat.push({ label: c.label, values: c.values, total: c.total, bold: false, indent: true });
  }
  const headers = ["Conta", ...report.months.map((m) => m.label), "Total"];

  if (format === "csv") {
    const rows = flat.map((r) => [(r.indent ? "    " : "") + r.label, ...r.values, r.total]);
    return { body: toCsv(headers, rows), contentType: "text/csv; charset=utf-8", filename: `${meta.filename}.csv` };
  }

  if (format === "xlsx") {
    const wb = new ExcelJS.Workbook();
    wb.creator = "FinFlow";
    const ws = wb.addWorksheet("DRE", { views: [{ state: "frozen", xSplit: 1, ySplit: 4 }] });
    ws.getColumn(1).width = 44;
    for (let i = 2; i <= headers.length; i++) ws.getColumn(i).width = 16;
    ws.addRow([`${meta.organization} — ${meta.title}`]).font = { bold: true, size: 14 };
    ws.addRow([meta.subtitle ?? ""]).font = { color: { argb: "FF6B7280" } };
    ws.addRow([]);
    const head = ws.addRow(headers);
    head.font = { bold: true };
    head.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } }));
    for (const r of flat) {
      const row = ws.addRow([r.label, ...r.values, r.total]);
      if (r.indent) {
        row.getCell(1).alignment = { indent: 2 };
        row.font = { color: { argb: "FF52525B" } };
      } else row.font = { bold: true };
      if (r.label.startsWith("=")) row.eachCell((c) => (c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFAFAFA" } }));
    }
    for (let i = 2; i <= headers.length; i++) ws.getColumn(i).numFmt = '"R$" #,##0.00;[Red]-"R$" #,##0.00';
    const buf = await wb.xlsx.writeBuffer();
    return {
      body: Buffer.from(buf as ArrayBuffer),
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: `${meta.filename}.xlsx`,
    };
  }

  const monthWidth = Math.min(80, Math.floor(560 / (report.months.length + 1)));
  const columns = [
    { label: "Conta", width: 760 - monthWidth * (report.months.length + 1) },
    ...report.months.map((m) => ({ label: m.label, width: monthWidth, align: "right" as const })),
    { label: "Total", width: monthWidth, align: "right" as const },
  ];
  const body = await renderPdf(meta, "landscape", (_doc, table) => {
    table(
      columns,
      flat.map((r) => [(r.indent ? "    " : "") + r.label, ...r.values.map(pdfMoney), pdfMoney(r.total)]),
      flat.map((r) => !r.indent),
    );
  });
  return { body, contentType: "application/pdf", filename: `${meta.filename}.pdf` };
}

// ─── Motor de tabela PDF simples (com quebra de página e cabeçalho repetido) ─
type Column = { label: string; width: number; align?: "left" | "right" };
type TableFn = (columns: Column[], rows: string[][], boldRows?: boolean[]) => void;

function renderPdf(meta: Meta, layout: "portrait" | "landscape", draw: (doc: PDFKit.PDFDocument, table: TableFn) => void): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", layout, margins: { top: 40, bottom: 40, left: 40, right: 40 }, bufferPages: true, info: { Title: meta.title, Producer: "FinFlow" } });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const bottom = () => doc.page.height - doc.page.margins.bottom - 20;

    doc.font("Helvetica-Bold").fontSize(15).fillColor("#18181b").text(pdfText(meta.title), left, 40);
    doc.font("Helvetica").fontSize(9).fillColor("#71717a").text(pdfText(`${meta.organization}${meta.subtitle ? " · " + meta.subtitle : ""}`));
    doc.moveDown(1);

    const table: TableFn = (columns, rows, boldRows) => {
      const rowH = 18;
      const width = columns.reduce((s, c) => s + c.width, 0);
      const header = () => {
        const y = doc.y;
        doc.rect(left, y, width, rowH).fill("#f4f4f5");
        let x = left;
        doc.font("Helvetica-Bold").fontSize(8).fillColor("#52525b");
        for (const c of columns) {
          doc.text(pdfText(c.label), x + 4, y + 5, { width: c.width - 8, align: c.align ?? "left", lineBreak: false });
          x += c.width;
        }
        doc.y = y + rowH;
      };
      header();
      rows.forEach((r, i) => {
        if (doc.y + rowH > bottom()) {
          doc.addPage();
          doc.y = doc.page.margins.top;
          header();
        }
        const y = doc.y;
        if (i % 2 === 1) doc.rect(left, y, width, rowH).fill("#fafafa");
        let x = left;
        doc.font(boldRows?.[i] ? "Helvetica-Bold" : "Helvetica").fontSize(8).fillColor("#18181b");
        r.forEach((cell, j) => {
          const c = columns[j];
          doc.text(pdfText(cell), x + 4, y + 5, { width: c.width - 8, align: c.align ?? "left", lineBreak: false, ellipsis: true });
          x += c.width;
        });
        doc.moveTo(left, y + rowH).lineTo(left + width, y + rowH).lineWidth(0.5).strokeColor("#e4e4e7").stroke();
        doc.y = y + rowH;
      });
      doc.x = left;
    };

    draw(doc, table);

    // rodapé com paginação
    const range = doc.bufferedPageRange();
    const generated = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date());
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      // zera a margem inferior para o rodapé não disparar uma página nova
      const marginBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const y = doc.page.height - marginBottom + 12;
      doc.font("Helvetica").fontSize(7).fillColor("#a1a1aa");
      doc.text(`FinFlow · gerado em ${generated}`, left, y, { lineBreak: false });
      doc.text(`Página ${i + 1} de ${range.count}`, left, y, { width: doc.page.width - left * 2, align: "right", lineBreak: false });
      doc.page.margins.bottom = marginBottom;
    }
    doc.end();
  });
}

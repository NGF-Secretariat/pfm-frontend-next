import * as XLSX from "xlsx";

export type ExtractedTable = {
  title: string;
  headers: string[];
  rows: string[][];
};

function cleanCellText(cell: string): string {
  return cell
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

function parsePipeRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cleanCellText(cell));
}

function isSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") || !trimmed.includes("-")) return false;
  const cells = trimmed
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|");
  return (
    cells.length > 0 &&
    cells.every((c) => /^:?-{2,}:?$/.test(c.trim()))
  );
}

/**
 * Extracts all GFM Markdown tables from a bot reply so they can be exported to Excel (.xlsx).
 */
export function extractMarkdownTables(markdown: string): ExtractedTable[] {
  if (!markdown || !markdown.includes("|")) return [];

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const tables: ExtractedTable[] = [];
  let lastHeading = "";

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();

    if (/^#{1,6}\s+/.test(line)) {
      lastHeading = cleanCellText(line.replace(/^#{1,6}\s+/, ""));
      continue;
    }

    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      isSeparatorRow(lines[i + 1])
    ) {
      const headers = parsePipeRow(line);
      const rows: string[][] = [];
      let j = i + 2;

      while (j < lines.length) {
        const rowLine = lines[j].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(parsePipeRow(rowLine));
        j++;
      }

      if (headers.length > 0 && rows.length > 0) {
        tables.push({
          title: lastHeading || `Table ${tables.length + 1}`,
          headers,
          rows,
        });
      }

      i = j - 1;
    }
  }

  return tables;
}

function sanitizeSheetName(name: string, index: number): string {
  const cleaned = name
    .replace(/[\\/?*[\]:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 28);
  return cleaned || `Sheet ${index + 1}`;
}

export function exportTablesToExcel(
  markdown: string,
  filenameBase = "ngf-pfm-data",
): boolean {
  const tables = extractMarkdownTables(markdown);
  if (tables.length === 0) return false;

  const workbook = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  tables.forEach((table, idx) => {
    const aoa = [table.headers, ...table.rows];
    const sheet = XLSX.utils.aoa_to_sheet(aoa);

    // Auto-size column widths for clean readability in Excel
    sheet["!cols"] = table.headers.map((header, colIdx) => {
      const maxLen = Math.max(
        header.length,
        ...table.rows.map((row) => String(row[colIdx] ?? "").length),
      );
      return { wch: Math.min(Math.max(maxLen + 3, 12), 42) };
    });

    let sheetName = sanitizeSheetName(table.title, idx);
    if (usedNames.has(sheetName)) {
      sheetName = `${sheetName.slice(0, 25)} ${idx + 1}`;
    }
    usedNames.add(sheetName);

    XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  });

  const safeSlug = (tables[0]?.title || filenameBase)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);

  XLSX.writeFile(workbook, `${safeSlug || filenameBase}.xlsx`);
  return true;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTableAsPlainText(headers: string[], rows: string[][]): string {
  const isRanked =
    headers.length >= 3 &&
    (headers[0] === "#" || headers[0].toLowerCase() === "rank");

  return rows
    .map((row) => {
      if (isRanked) {
        const rank = row[0] ?? "";
        const label = row[1] ?? "";
        const details = headers
          .slice(2)
          .map((h, i) => `${h}: ${row[i + 2] ?? "N/A"}`)
          .join(" · ");
        return `${rank}. ${label}${details ? ` — ${details}` : ""}`;
      }

      const label = row[0] ?? "";
      const details = headers
        .slice(1)
        .map((h, i) => `${h}: ${row[i + 1] ?? "N/A"}`)
        .join(" · ");
      return `• ${label}${details ? ` — ${details}` : ""}`;
    })
    .join("\n");
}

function formatTableAsHtml(headers: string[], rows: string[][]): string {
  const thStyle =
    "border:1px solid #d1d5db;background:#f3f4f6;padding:6px 10px;text-align:left;font-weight:600;";
  const tdStyle = "border:1px solid #d1d5db;padding:6px 10px;";

  const thead = `<thead><tr>${headers
    .map((h) => `<th style="${thStyle}">${escapeHtml(h)}</th>`)
    .join("")}</tr></thead>`;

  const tbody = `<tbody>${rows
    .map(
      (row) =>
        `<tr>${headers
          .map((_, idx) => `<td style="${tdStyle}">${escapeHtml(row[idx] ?? "")}</td>`)
          .join("")}</tr>`,
    )
    .join("")}</tbody>`;

  return `<table style="border-collapse:collapse;font-family:sans-serif;font-size:13px;margin:8px 0;">${thead}${tbody}</table>`;
}

export function toPlainReadableText(markdown: string): string {
  if (!markdown) return "";

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const output: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isSeparatorRow(lines[i + 1])
    ) {
      const headers = parsePipeRow(trimmed);
      const rows: string[][] = [];
      let j = i + 2;

      while (j < lines.length) {
        const rowLine = lines[j].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(parsePipeRow(rowLine));
        j++;
      }

      if (headers.length > 0 && rows.length > 0) {
        output.push(formatTableAsPlainText(headers, rows));
      }
      i = j - 1;
      continue;
    }

    const cleanedLine = lines[i]
      .replace(/^#{1,6}\s+/, "")
      .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/`([^`]+)`/g, "$1");

    output.push(cleanedLine);
  }

  return output.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function toRichHtml(markdown: string): string {
  if (!markdown) return "";

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: string[] = [];
  let listItems: string[] = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push(`<ul style="margin:6px 0;padding-left:20px;">${listItems.join("")}</ul>`);
      listItems = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      flushList();
      continue;
    }

    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      isSeparatorRow(lines[i + 1])
    ) {
      flushList();
      const headers = parsePipeRow(trimmed);
      const rows: string[][] = [];
      let j = i + 2;
      while (j < lines.length) {
        const rowLine = lines[j].trim();
        if (!rowLine || !rowLine.includes("|")) break;
        rows.push(parsePipeRow(rowLine));
        j++;
      }
      if (headers.length > 0 && rows.length > 0) {
        blocks.push(formatTableAsHtml(headers, rows));
      }
      i = j - 1;
      continue;
    }

    if (/^#{1,6}\s+/.test(trimmed)) {
      flushList();
      const heading = cleanCellText(trimmed.replace(/^#{1,6}\s+/, ""));
      blocks.push(`<p style="margin:8px 0 4px;font-weight:700;">${escapeHtml(heading)}</p>`);
      continue;
    }

    if (/^[-*•]\s+/.test(trimmed)) {
      const item = cleanCellText(trimmed.replace(/^[-*•]\s+/, ""));
      listItems.push(`<li>${escapeHtml(item)}</li>`);
      continue;
    }

    flushList();
    blocks.push(`<p style="margin:4px 0;">${escapeHtml(cleanCellText(trimmed))}</p>`);
  }

  flushList();
  return `<div style="font-family:sans-serif;font-size:14px;color:#1f2937;">${blocks.join("")}</div>`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  const readable = toPlainReadableText(text);
  const html = toRichHtml(text);

  if (
    typeof navigator !== "undefined" &&
    navigator.clipboard?.write &&
    typeof ClipboardItem !== "undefined"
  ) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([readable], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
      return true;
    } catch {
      // fall through to plain writeText
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(readable);
      return true;
    } catch {
      // fall through to textarea copy fallback
    }
  }

  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = readable;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

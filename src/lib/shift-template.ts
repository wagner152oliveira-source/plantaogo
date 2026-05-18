import * as XLSX from "xlsx";

export const TEMPLATE_HEADERS = [
  "cpf",
  "full_name",
  "category",
  "unit",
  "sector",
  "shift_date",
  "start_time",
  "end_time",
  "shift_type",
  "notes",
  "council",
  "council_number",
  "specialty",
  "phone",
  "email",
];

const HEADER_LABELS: Record<string, string> = {
  cpf: "CPF",
  full_name: "Nome completo",
  category: "Categoria",
  unit: "Unidade",
  sector: "Setor",
  shift_date: "Data (YYYY-MM-DD)",
  start_time: "Início (HH:MM)",
  end_time: "Término (HH:MM)",
  shift_type: "Tipo plantão",
  notes: "Observações",
  council: "Conselho",
  council_number: "Nº Conselho",
  specialty: "Especialidade",
  phone: "Telefone",
  email: "E-mail",
};

export function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    TEMPLATE_HEADERS.map((h) => HEADER_LABELS[h]),
    [
      "12345678901",
      "Maria Silva",
      "enfermeiro",
      "Unidade Central",
      "UTI",
      "2026-06-01",
      "07:00",
      "19:00",
      "diurno",
      "",
      "COREN",
      "123456",
      "",
      "(11) 99999-9999",
      "maria@email.com",
    ],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Escala");
  XLSX.writeFile(wb, "modelo-escala.xlsx");
}

const HEADER_ALIASES: Record<string, string> = {
  cpf: "cpf",
  "c.p.f.": "cpf",
  nome: "full_name",
  "nome completo": "full_name",
  full_name: "full_name",
  categoria: "category",
  category: "category",
  unidade: "unit",
  unit: "unit",
  setor: "sector",
  sector: "sector",
  data: "shift_date",
  "data do plantao": "shift_date",
  "data do plantão": "shift_date",
  shift_date: "shift_date",
  "hora inicio": "start_time",
  "hora de início": "start_time",
  início: "start_time",
  start_time: "start_time",
  inicio: "start_time",
  "hora termino": "end_time",
  "hora de término": "end_time",
  término: "end_time",
  end_time: "end_time",
  termino: "end_time",
  fim: "end_time",
  tipo: "shift_type",
  "tipo de plantao": "shift_type",
  "tipo de plantão": "shift_type",
  "tipo plantão": "shift_type",
  "tipo plantao": "shift_type",
  shift_type: "shift_type",
  observacoes: "notes",
  observações: "notes",
  notes: "notes",
  conselho: "council",
  council: "council",
  "numero conselho": "council_number",
  "n° conselho": "council_number",
  "nº conselho": "council_number",
  "numero do conselho": "council_number",
  council_number: "council_number",
  especialidade: "specialty",
  specialty: "specialty",
  telefone: "phone",
  phone: "phone",
  email: "email",
  "e-mail": "email",
};

const normalizeHeader = (h: string) =>
  String(h || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

export async function parseSpreadsheet(file: File): Promise<any[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<any>(ws, { defval: "", raw: false });
  return rows.map((row) => {
    const out: any = {};
    for (const [k, v] of Object.entries(row)) {
      const key = HEADER_ALIASES[normalizeHeader(k)];
      if (key) out[key] = typeof v === "string" ? v.trim() : v;
    }
    return out;
  });
}

// ============================================================
// MATRIX FORMAT (monthly grid: rows = collaborators, cols = days)
// ============================================================

export type ShiftSegment = { start: string; end: string; dayOffset?: 0 | 1 };

// Legenda dos códigos de plantão
export const SHIFT_CODE_SEGMENTS: Record<string, ShiftSegment[]> = {
  MT: [{ start: "07:00", end: "19:00" }],
  N: [
    { start: "19:00", end: "23:59" },
    { start: "00:00", end: "07:00", dayOffset: 1 },
  ],
  M: [{ start: "07:00", end: "13:00" }],
  T: [{ start: "13:00", end: "19:00" }],
  P: [{ start: "00:00", end: "23:59" }],
  C01: [
    { start: "08:00", end: "12:00" },
    { start: "13:00", end: "17:00" },
  ],
  C02: [
    { start: "13:00", end: "17:00" },
    { start: "18:00", end: "22:00" },
  ],
};

export const SHIFT_CODE_LABELS: Record<string, string> = {
  MT: "MT — 07:00 às 19:00",
  N: "N — 19:00 às 07:00 (atravessa madrugada)",
  M: "M — 07:00 às 13:00",
  T: "T — 13:00 às 19:00",
  P: "P — Plantão 24h",
  C01: "C01 — Comercial 08:00–12:00 / 13:00–17:00",
  C02: "C02 — Comercial 13:00–17:00 / 18:00–22:00",
  F: "F — Férias",
};

const IGNORED_CODES = new Set(["", "F", "FOLGA", "-"]);

const norm = (v: any) =>
  String(v ?? "")
    .trim()
    .toUpperCase();
const normLower = (v: any) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

function addDays(iso: string, n: number) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function downloadMatrixTemplate() {
  const header1 = ["NOME", "CPF", "COREN", "SETOR", ...Array.from({ length: 31 }, (_, i) => i + 1)];
  const sample = [
    "MARIA SILVA",
    "12345678901",
    "123456-ENF",
    "VERMELHA/REG",
    "MT",
    "",
    "MT",
    "",
    "N",
    "",
    "",
    "T",
    "",
    "",
    "M",
    "",
    "",
    "P",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
    "",
  ];
  const legend = [
    ["LEGENDA"],
    ["MT", "07:00h às 19:00h"],
    ["N", "19:00h às 07:00h"],
    ["M", "07:00h às 13:00h"],
    ["T", "13:00h às 19:00h"],
    ["P", "Plantão 24h"],
    ["C01", "Comercial 08:00–12:00 / 13:00–17:00"],
    ["C02", "Comercial 13:00–17:00 / 18:00–22:00"],
    ["F", "Férias"],
    ["Em branco", "Folga"],
  ];
  const ws = XLSX.utils.aoa_to_sheet([header1, sample, [], ...legend]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Escala Mensal");
  XLSX.writeFile(wb, "modelo-escala-mensal.xlsx");
}

const NAME_KEYS = ["nome", "nome completo", "colaborador", "profissional"];
const CPF_KEYS = ["cpf"];
const COUNCIL_KEYS = [
  "coren",
  "crm",
  "conselho",
  "registro",
  "n° conselho",
  "nº conselho",
  "numero conselho",
];
const SECTOR_KEYS = ["setor", "área", "area"];

type MatrixCols = {
  name: number;
  cpf?: number;
  council?: number;
  sector?: number;
  days: Map<number, number>;
};

function detectHeaderRow(rows: any[][]): { rowIndex: number; cols: MatrixCols } | null {
  for (let r = 0; r < Math.min(rows.length, 50); r++) {
    const row = rows[r] || [];
    const cols: MatrixCols = { name: -1, days: new Map() };
    for (let c = 0; c < row.length; c++) {
      const cell = normLower(row[c]);
      if (cell === "") continue;
      if (NAME_KEYS.includes(cell)) cols.name = c;
      else if (CPF_KEYS.includes(cell)) cols.cpf = c;
      else if (COUNCIL_KEYS.includes(cell)) cols.council = c;
      else if (SECTOR_KEYS.includes(cell)) cols.sector = c;
      else {
        const dayNum = parseInt(cell, 10);
        if (!isNaN(dayNum) && dayNum >= 1 && dayNum <= 31 && String(dayNum) === cell) {
          cols.days.set(c, dayNum);
        }
      }
    }
    if (cols.name >= 0 && cols.days.size >= 5) return { rowIndex: r, cols };
  }
  return null;
}

export type MatrixParseOptions = {
  year: number;
  month: number; // 1-12
  defaultCategory: string; // e.g. "enfermeiro"
  defaultSector?: string;
};

export type MatrixParseResult = {
  rows: any[];
  blocks: number;
  unknownCodes: string[];
  totalCollaborators: number;
};

export async function parseMatrixSpreadsheet(
  file: File,
  opts: MatrixParseOptions,
): Promise<MatrixParseResult> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const grid = XLSX.utils.sheet_to_json<any[]>(ws, { header: 1, defval: "", raw: false });

  const out: any[] = [];
  const unknown = new Set<string>();
  const collaborators = new Set<string>();
  let blocks = 0;

  const monthStr = pad(opts.month);
  const daysInMonth = new Date(opts.year, opts.month, 0).getDate();

  let cursor = 0;
  while (cursor < grid.length) {
    const slice = grid.slice(cursor);
    const detected = detectHeaderRow(slice);
    if (!detected) break;
    const headerAbs = cursor + detected.rowIndex;
    const { cols } = detected;
    blocks++;
    cursor = headerAbs + 1;

    // Read data rows until blank name or another header
    while (cursor < grid.length) {
      const row = grid[cursor] || [];
      const nameCell = String(row[cols.name] ?? "").trim();
      if (!nameCell) {
        cursor++;
        if (cursor < grid.length && String(grid[cursor]?.[cols.name] ?? "").trim() === "") break;
        else continue;
      }
      // Stop if this looks like another header
      if (NAME_KEYS.includes(normLower(nameCell))) break;

      const cpfRaw = cols.cpf !== undefined ? String(row[cols.cpf] ?? "") : "";
      const councilRaw = cols.council !== undefined ? String(row[cols.council] ?? "").trim() : "";
      const sectorRaw = cols.sector !== undefined ? String(row[cols.sector] ?? "").trim() : "";

      const cpf = cpfRaw.replace(/\D/g, "");
      const sector = sectorRaw || opts.defaultSector || "Geral";

      // Parse council into council/number
      let council = "",
        councilNumber = "";
      const cMatch = councilRaw.match(/^(\d+)\s*[-/]?\s*([A-Za-zÀ-ÿ]+)?/);
      if (cMatch) {
        councilNumber = cMatch[1];
        council = (cMatch[2] || "").toUpperCase();
        if (!council && /enf/i.test(councilRaw)) council = "COREN";
      } else if (councilRaw) {
        council = councilRaw.toUpperCase();
      }

      collaborators.add(cpf || nameCell);

      for (const [colIdx, day] of cols.days) {
        if (day > daysInMonth) continue;
        const code = norm(row[colIdx]);
        if (IGNORED_CODES.has(code)) continue;
        const segs = SHIFT_CODE_SEGMENTS[code];
        if (!segs) {
          if (code) unknown.add(code);
          continue;
        }
        const baseDate = `${opts.year}-${monthStr}-${pad(day)}`;
        for (const seg of segs) {
          const dateIso = seg.dayOffset ? addDays(baseDate, seg.dayOffset) : baseDate;
          out.push({
            cpf,
            full_name: nameCell.trim(),
            category: opts.defaultCategory,
            sector,
            shift_date: dateIso,
            start_time: seg.start,
            end_time: seg.end,
            shift_type: code,
            notes: `Importado da matriz mensal (código ${code})`,
            council,
            council_number: councilNumber,
            specialty: "",
            phone: "",
            email: "",
          });
        }
      }
      cursor++;
    }
  }

  return {
    rows: out,
    blocks,
    unknownCodes: Array.from(unknown),
    totalCollaborators: collaborators.size,
  };
}

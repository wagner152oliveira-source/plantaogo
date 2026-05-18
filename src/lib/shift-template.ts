import * as XLSX from "xlsx";

export const TEMPLATE_HEADERS = [
  "cpf", "full_name", "category", "unit", "sector",
  "shift_date", "start_time", "end_time", "shift_type", "notes",
  "council", "council_number", "specialty", "phone", "email",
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
    ["12345678901", "Maria Silva", "enfermeiro", "Unidade Central", "UTI",
     "2026-06-01", "07:00", "19:00", "diurno", "",
     "COREN", "123456", "", "(11) 99999-9999", "maria@email.com"],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Escala");
  XLSX.writeFile(wb, "modelo-escala.xlsx");
}

const HEADER_ALIASES: Record<string, string> = {
  cpf: "cpf", "c.p.f.": "cpf",
  "nome": "full_name", "nome completo": "full_name", full_name: "full_name",
  "categoria": "category", category: "category",
  "unidade": "unit", unit: "unit",
  "setor": "sector", sector: "sector",
  "data": "shift_date", "data do plantao": "shift_date", "data do plantão": "shift_date", shift_date: "shift_date",
  "hora inicio": "start_time", "hora de início": "start_time", "início": "start_time", start_time: "start_time", "inicio": "start_time",
  "hora termino": "end_time", "hora de término": "end_time", "término": "end_time", end_time: "end_time", "termino": "end_time", "fim": "end_time",
  "tipo": "shift_type", "tipo de plantao": "shift_type", "tipo de plantão": "shift_type", "tipo plantão": "shift_type", "tipo plantao": "shift_type", shift_type: "shift_type",
  "observacoes": "notes", "observações": "notes", notes: "notes",
  "conselho": "council", council: "council",
  "numero conselho": "council_number", "n° conselho": "council_number", "nº conselho": "council_number", "numero do conselho": "council_number", council_number: "council_number",
  "especialidade": "specialty", specialty: "specialty",
  "telefone": "phone", phone: "phone",
  "email": "email", "e-mail": "email",
};

const normalizeHeader = (h: string) =>
  String(h || "").trim().toLowerCase().replace(/\s+/g, " ");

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

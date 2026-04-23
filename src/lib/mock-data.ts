export interface User {
  id: string;
  name: string;
  cpf: string;
  category: "medico" | "enfermeiro" | "tecnico_enfermagem" | "fisioterapeuta";
  specialty: string;
  council: string;
  email: string;
  phone: string;
  unitIds: string[];
  status: "ativo" | "inativo";
  role: "admin" | "gestor" | "profissional";
}

export interface Unit {
  id: string;
  name: string;
  type: "UPA" | "hospital" | "clinica" | "PS";
  minRestHours: number;
  maxWeeklyHours: number;
  exchangeDeadlineHours: number;
  requiresManagerApproval: boolean;
}

export interface Shift {
  id: string;
  userId: string;
  unitId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: "escalado" | "troca_solicitada" | "pendente" | "aprovado" | "recusado";
}

export interface Exchange {
  id: string;
  requesterId: string;
  originalShiftId: string;
  candidateId: string | null;
  candidateShiftId: string | null;
  status: "solicitada" | "aceita" | "aprovada" | "recusada" | "cancelada";
  reason: string;
  createdAt: string;
  updatedAt: string;
}

export const CATEGORY_LABELS: Record<string, string> = {
  medico: "Médico(a)",
  enfermeiro: "Enfermeiro(a)",
  tecnico_enfermagem: "Téc. Enfermagem",
  fisioterapeuta: "Fisioterapeuta",
};

export const STATUS_LABELS: Record<string, string> = {
  escalado: "Escalado",
  troca_solicitada: "Troca Solicitada",
  pendente: "Pendente",
  aprovado: "Aprovado",
  recusado: "Recusado",
  solicitada: "Solicitada",
  aceita: "Aceita",
  aprovada: "Aprovada",
  recusada: "Recusada",
  cancelada: "Cancelada",
};

export const mockUnits: Unit[] = [
  { id: "u1", name: "UPA Centro", type: "UPA", minRestHours: 11, maxWeeklyHours: 44, exchangeDeadlineHours: 24, requiresManagerApproval: true },
  { id: "u2", name: "Hospital Municipal", type: "hospital", minRestHours: 11, maxWeeklyHours: 44, exchangeDeadlineHours: 48, requiresManagerApproval: true },
  { id: "u3", name: "PS Norte", type: "PS", minRestHours: 11, maxWeeklyHours: 44, exchangeDeadlineHours: 24, requiresManagerApproval: false },
];

export const mockUsers: User[] = [
  { id: "p1", name: "Dr. Carlos Mendes", cpf: "123.456.789-00", category: "medico", specialty: "Clínica Geral", council: "CRM-SP 123456", email: "carlos@email.com", phone: "(11) 99999-0001", unitIds: ["u1", "u2"], status: "ativo", role: "profissional" },
  { id: "p2", name: "Dra. Ana Souza", cpf: "234.567.890-11", category: "medico", specialty: "Pediatria", council: "CRM-SP 234567", email: "ana@email.com", phone: "(11) 99999-0002", unitIds: ["u1"], status: "ativo", role: "profissional" },
  { id: "p3", name: "Enf. Roberto Lima", cpf: "345.678.901-22", category: "enfermeiro", specialty: "UTI", council: "COREN-SP 345678", email: "roberto@email.com", phone: "(11) 99999-0003", unitIds: ["u2"], status: "ativo", role: "profissional" },
  { id: "p4", name: "Enf. Mariana Costa", cpf: "456.789.012-33", category: "enfermeiro", specialty: "Emergência", council: "COREN-SP 456789", email: "mariana@email.com", phone: "(11) 99999-0004", unitIds: ["u1", "u3"], status: "ativo", role: "gestor" },
  { id: "p5", name: "Téc. José Santos", cpf: "567.890.123-44", category: "tecnico_enfermagem", specialty: "Geral", council: "COREN-SP 567890", email: "jose@email.com", phone: "(11) 99999-0005", unitIds: ["u1"], status: "inativo", role: "profissional" },
  { id: "p6", name: "Dra. Fernanda Alves", cpf: "678.901.234-55", category: "medico", specialty: "Ortopedia", council: "CRM-SP 678901", email: "fernanda@email.com", phone: "(11) 99999-0006", unitIds: ["u2", "u3"], status: "ativo", role: "profissional" },
];

const today = new Date();
const formatDate = (d: Date) => d.toISOString().split("T")[0];

function addDays(d: Date, n: number) {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export const mockShifts: Shift[] = [
  { id: "s1", userId: "p1", unitId: "u1", date: formatDate(addDays(today, 1)), startTime: "07:00", endTime: "19:00", status: "escalado" },
  { id: "s2", userId: "p2", unitId: "u1", date: formatDate(addDays(today, 1)), startTime: "19:00", endTime: "07:00", status: "escalado" },
  { id: "s3", userId: "p3", unitId: "u2", date: formatDate(addDays(today, 2)), startTime: "07:00", endTime: "19:00", status: "troca_solicitada" },
  { id: "s4", userId: "p1", unitId: "u1", date: formatDate(addDays(today, 3)), startTime: "19:00", endTime: "07:00", status: "escalado" },
  { id: "s5", userId: "p4", unitId: "u1", date: formatDate(addDays(today, 2)), startTime: "07:00", endTime: "19:00", status: "aprovado" },
  { id: "s6", userId: "p6", unitId: "u2", date: formatDate(addDays(today, 4)), startTime: "07:00", endTime: "19:00", status: "pendente" },
  { id: "s7", userId: "p2", unitId: "u1", date: formatDate(addDays(today, 5)), startTime: "07:00", endTime: "19:00", status: "escalado" },
  { id: "s8", userId: "p3", unitId: "u2", date: formatDate(addDays(today, 5)), startTime: "19:00", endTime: "07:00", status: "escalado" },
];

export const mockExchanges: Exchange[] = [
  { id: "e1", requesterId: "p3", originalShiftId: "s3", candidateId: "p6", candidateShiftId: null, status: "solicitada", reason: "Consulta médica pessoal", createdAt: formatDate(addDays(today, -1)), updatedAt: formatDate(addDays(today, -1)) },
  { id: "e2", requesterId: "p1", originalShiftId: "s4", candidateId: "p2", candidateShiftId: "s7", status: "aceita", reason: "Compromisso familiar", createdAt: formatDate(addDays(today, -2)), updatedAt: formatDate(today) },
  { id: "e3", requesterId: "p4", originalShiftId: "s5", candidateId: "p1", candidateShiftId: "s1", status: "aprovada", reason: "Curso de atualização", createdAt: formatDate(addDays(today, -5)), updatedAt: formatDate(addDays(today, -3)) },
  { id: "e4", requesterId: "p6", originalShiftId: "s6", candidateId: null, candidateShiftId: null, status: "solicitada", reason: "Motivo pessoal", createdAt: formatDate(today), updatedAt: formatDate(today) },
];

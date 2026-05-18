// Tipos compartilhados e rótulos. Dados são carregados do banco — nada mock aqui.

export interface User {
  id: string;
  name: string;
  cpf: string;
  category: "medico" | "enfermeiro" | "tecnico_enfermagem" | "fisioterapeuta" | "outro";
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
  outro: "Outro",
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

export const mockUnits: Unit[] = [];
export const mockUsers: User[] = [];
export const mockShifts: Shift[] = [];
export const mockExchanges: Exchange[] = [];

export type MedicationGuide = {
  name: string;
  category: string;
  indication: string;
  adultDose: string;
  pediatricDose: string;
  route: string;
  safety: string;
  reference: string;
};

export type WeightDoseMedication = {
  key: string;
  name: string;
  context: string;
  doseMgKg: number;
  maxDoseMg: number;
  route: string;
  concentration?: string;
  frequency?: string;
  safety: string;
  reference: string;
};

export const WEIGHT_DOSE_MEDICATIONS: WeightDoseMedication[] = [
  {
    key: "epinephrine-pcr",
    name: "Epinefrina",
    context: "PCR pediátrica",
    doseMgKg: 0.01,
    maxDoseMg: 1,
    route: "IV/IO",
    concentration: "0,1 mg/mL (1:10.000)",
    frequency: "A cada 3-5 min durante RCP, conforme protocolo",
    safety: "Usar concentração de PCR. Não confundir com solução 1 mg/mL usada IM na anafilaxia.",
    reference: "AHA/AAP PALS Cardiac Arrest Algorithm 2025.",
  },
  {
    key: "epinephrine-anaphylaxis",
    name: "Epinefrina",
    context: "Anafilaxia",
    doseMgKg: 0.01,
    maxDoseMg: 0.5,
    route: "IM",
    concentration: "1 mg/mL",
    frequency: "Repetir a cada 5-15 min se necessário, conforme resposta",
    safety: "Aplicar na face anterolateral da coxa. Não atrasar epinefrina em anafilaxia.",
    reference: "CDC Best Practices: Preventing and Managing Adverse Reactions; DailyMed Adrenalin.",
  },
  {
    key: "adenosine-initial",
    name: "Adenosina",
    context: "TSV - primeira dose",
    doseMgKg: 0.1,
    maxDoseMg: 6,
    route: "IV rápido",
    concentration: "3 mg/mL",
    frequency: "Bolus rápido seguido de flush imediato",
    safety: "Monitorizar ritmo. Usar acesso próximo ao coração e flush rápido.",
    reference: "Merck Manual Professional: Medications Commonly Used for Resuscitation.",
  },
  {
    key: "adenosine-second",
    name: "Adenosina",
    context: "TSV - segunda dose",
    doseMgKg: 0.2,
    maxDoseMg: 12,
    route: "IV rápido",
    concentration: "3 mg/mL",
    frequency: "Bolus rápido seguido de flush imediato",
    safety: "Evitar em arritmia irregular de QRS largo sem orientação especializada.",
    reference: "Merck Manual Professional: Medications Commonly Used for Resuscitation.",
  },
  {
    key: "amiodarone-pcr",
    name: "Amiodarona",
    context: "FV/TV sem pulso pediátrica",
    doseMgKg: 5,
    maxDoseMg: 300,
    route: "IV/IO",
    frequency: "Dose em bolus durante PCR conforme algoritmo",
    safety: "Não substitui desfibrilação/RCP. Monitorar hipotensão, bradicardia e QT.",
    reference: "AHA/AAP PALS Cardiac Arrest Algorithm 2025.",
  },
  {
    key: "atropine",
    name: "Atropina",
    context: "Bradicardia pediátrica selecionada",
    doseMgKg: 0.02,
    maxDoseMg: 0.5,
    route: "IV/IO",
    concentration: "0,1 mg/mL ou 0,4 mg/mL conforme apresentação",
    frequency: "Pode repetir uma vez conforme protocolo",
    safety: "Dose mínima usual 0,1 mg. Não atrasar intervenções em instabilidade persistente.",
    reference: "Merck Manual Professional: Medications Commonly Used for Resuscitation.",
  },
  {
    key: "ketamine-iv-sedation",
    name: "Cetamina",
    context: "Sedação procedural IV",
    doseMgKg: 1,
    maxDoseMg: 100,
    route: "IV lento",
    concentration: "10 mg/mL ou 50 mg/mL conforme apresentação",
    frequency: "Titular conforme resposta e protocolo institucional",
    safety: "Exige monitorização, equipe treinada e material de via aérea disponível.",
    reference: "Merck Manual Professional: Procedural Sedation and Analgesia.",
  },
  {
    key: "ketamine-im-sedation",
    name: "Cetamina",
    context: "Sedação procedural IM",
    doseMgKg: 4,
    maxDoseMg: 500,
    route: "IM",
    concentration: "50 mg/mL ou 100 mg/mL conforme apresentação",
    frequency: "Dose única; reavaliar conforme protocolo",
    safety: "Exige monitorização, equipe treinada e material de via aérea disponível.",
    reference: "Merck Manual Professional: Procedural Sedation and Analgesia.",
  },
  {
    key: "midazolam-iv",
    name: "Midazolam",
    context: "Sedação/convulsão - IV",
    doseMgKg: 0.05,
    maxDoseMg: 5,
    route: "IV lento",
    concentration: "1 mg/mL ou 5 mg/mL conforme apresentação",
    frequency: "Titular em pequenas doses conforme resposta",
    safety:
      "Risco de depressão respiratória, especialmente com opioides. Monitorizar continuamente.",
    reference: "ACEP/Medscape Procedural Sedation dosing table.",
  },
  {
    key: "ceftriaxone",
    name: "Ceftriaxona",
    context: "Infecção bacteriana grave selecionada",
    doseMgKg: 50,
    maxDoseMg: 2000,
    route: "IV/IM",
    frequency: "Geralmente 1x/dia; ajustar ao foco e protocolo",
    safety: "Cautela em neonatos, hiperbilirrubinemia e uso concomitante de cálcio IV.",
    reference: "WHO AWaRe Antibiotic Book; protocolos institucionais.",
  },
];

export const MEDICATION_GUIDES: MedicationGuide[] = [
  {
    name: "Epinefrina",
    category: "PCR e choque",
    indication: "Parada cardiorrespiratória, anafilaxia e suporte vasopressor conforme contexto.",
    adultDose: "PCR: 1 mg IV/IO a cada 3-5 min. Anafilaxia: 0,3-0,5 mg IM de solução 1 mg/mL.",
    pediatricDose:
      "PCR: 0,01 mg/kg IV/IO, máximo 1 mg. Anafilaxia: 0,01 mg/kg IM, máximo 0,3-0,5 mg.",
    route: "IV/IO na PCR; IM na anafilaxia; infusão IV como vasopressor.",
    safety: "Conferir concentração. Não usar dose IV de PCR por via IM na anafilaxia.",
    reference: "AHA ACLS/PALS 2025; recomendações internacionais de anafilaxia.",
  },
  {
    name: "Amiodarona",
    category: "Arritmias",
    indication: "FV/TV sem pulso refratária e taquiarritmias selecionadas com supervisão adequada.",
    adultDose: "PCR FV/TV: 300 mg IV/IO; considerar 150 mg adicional.",
    pediatricDose: "PCR FV/TV: 5 mg/kg IV/IO, máximo conforme protocolo local.",
    route: "IV/IO.",
    safety: "Monitorar hipotensão, bradicardia, QT e interações. Não substitui desfibrilação.",
    reference: "AHA Adult and Pediatric Cardiac Arrest Algorithms 2025.",
  },
  {
    name: "Adenosina",
    category: "Arritmias",
    indication: "Taquicardia supraventricular regular de complexo estreito em paciente estável.",
    adultDose: "6 mg IV rápido; se necessário 12 mg IV rápido.",
    pediatricDose: "0,1 mg/kg IV rápido, máximo 6 mg; segunda dose 0,2 mg/kg, máximo 12 mg.",
    route: "IV em bolus rápido, seguida de flush.",
    safety:
      "Usar monitorização. Cautela em asma grave, bloqueios, transplante cardíaco e uso de dipiridamol.",
    reference: "AHA ACLS/PALS tachycardia guidance.",
  },
  {
    name: "Atropina",
    category: "Bradicardia",
    indication: "Bradicardia sintomática em adulto; indicações pediátricas específicas.",
    adultDose: "1 mg IV a cada 3-5 min, máximo 3 mg.",
    pediatricDose:
      "0,02 mg/kg IV/IO, dose mínima 0,1 mg; máximo 0,5 mg criança e 1 mg adolescente.",
    route: "IV/IO.",
    safety: "Não atrasar marca-passo, epinefrina ou dopamina em instabilidade persistente.",
    reference: "AHA ACLS/PALS bradycardia guidance.",
  },
  {
    name: "Cetamina",
    category: "Sedação e analgesia",
    indication: "Sedação procedural, analgesia dissociativa e situações selecionadas de via aérea.",
    adultDose: "Sedação: titular conforme protocolo, comumente 1-2 mg/kg IV ou 4-5 mg/kg IM.",
    pediatricDose: "Sedação: comumente 1-2 mg/kg IV ou 4-5 mg/kg IM, conforme protocolo local.",
    route: "IV ou IM.",
    safety:
      "Exige monitorização, equipe treinada e material de via aérea. Cautela em hipertensão grave e psicose.",
    reference: "ACEP Procedural Sedation in the Emergency Department.",
  },
  {
    name: "Midazolam",
    category: "Sedação e convulsão",
    indication: "Sedação ansiolítica e controle de crise convulsiva conforme protocolo.",
    adultDose: "Titular pequenas doses IV/IN/IM conforme objetivo, idade e risco respiratório.",
    pediatricDose: "Dose por peso conforme via e protocolo; titular com monitorização.",
    route: "IV, IM, intranasal, oral.",
    safety: "Risco de depressão respiratória, hipotensão e sinergia com opioides.",
    reference: "ACEP Procedural Sedation; protocolos de emergência locais.",
  },
  {
    name: "Morfina",
    category: "Dor e analgesia",
    indication: "Dor aguda intensa quando analgesia não opioide é insuficiente ou inadequada.",
    adultDose: "Titular IV em pequenas doses até analgesia e segurança clínica.",
    pediatricDose: "Dose por peso conforme protocolo local e monitorização.",
    route: "IV, SC ou oral conforme contexto.",
    safety:
      "Monitorar sedação, PA, FR e náuseas. Cautela em insuficiência renal, idosos e associação sedativa.",
    reference: "CDC Clinical Practice Guideline for Prescribing Opioids for Pain 2022.",
  },
  {
    name: "Ceftriaxona",
    category: "Antibióticos",
    indication:
      "Infecções bacterianas selecionadas, sepse, meningite, pneumonia ou IST conforme foco e protocolo.",
    adultDose:
      "Dose varia por foco; exemplos comuns ficam entre 1-2 g IV/IM ao dia conforme gravidade.",
    pediatricDose: "Dose por peso e foco; respeitar máximos e idade neonatal.",
    route: "IV ou IM.",
    safety:
      "Ajustar ao foco, culturas, alergia e stewardship. Cautela em neonatos e hiperbilirrubinemia.",
    reference: "WHO AWaRe Antibiotic Book; CDC STI Treatment Guidelines.",
  },
  {
    name: "Ácido tranexâmico",
    category: "Hemorragia",
    indication:
      "Trauma com sangramento suspeito/ativo precoce e hemorragia pós-parto conforme protocolo.",
    adultDose:
      "Trauma: 1 g IV em 10 min + 1 g em 8 h se até 3 h. HPP: 1 g IV até 3 h, repetir se indicado.",
    pediatricDose: "Dose pediátrica deve seguir protocolo local de trauma/hemorragia.",
    route: "IV.",
    safety: "Benefício é tempo-dependente; evitar uso tardio sem indicação específica.",
    reference: "NICE NG39 Major Trauma; WHO TXA for Postpartum Haemorrhage.",
  },
  {
    name: "Noradrenalina",
    category: "Vasopressores",
    indication:
      "Choque com hipotensão persistente após ressuscitação inicial ou necessidade imediata de vasopressor.",
    adultDose:
      "Infusão titulada para alvo hemodinâmico, frequentemente PAM de 65 mmHg em choque séptico.",
    pediatricDose: "Dose por peso e titulação em ambiente monitorizado conforme protocolo local.",
    route: "IV preferencialmente central; periférica temporária com cuidado institucional.",
    safety: "Monitorar extravasamento, arritmias, isquemia periférica e correção de hipovolemia.",
    reference: "Surviving Sepsis Campaign 2021.",
  },
];

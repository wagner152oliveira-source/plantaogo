import type { ProtocolStatus } from "@/routes/prescricoes-protocolos";

export const STARTER_PROTOCOL_CATEGORIES = [
  { slug: "emergencias-clinicas", name: "Emergências clínicas" },
  { slug: "emergencias-traumaticas", name: "Emergências traumáticas" },
  { slug: "pediatria", name: "Pediatria" },
  { slug: "obstetricia", name: "Obstetrícia" },
  { slug: "cardiologia", name: "Cardiologia" },
  { slug: "neurologia", name: "Neurologia" },
  { slug: "infectologia", name: "Infectologia" },
  { slug: "dor-analgesia", name: "Dor e analgesia" },
  { slug: "sedacao", name: "Sedação" },
  { slug: "antibioticos", name: "Antibióticos" },
  { slug: "medicamentos-emergencia", name: "Medicamentos de emergência" },
  { slug: "procedimentos", name: "Procedimentos" },
  { slug: "protocolos-institucionais", name: "Protocolos institucionais" },
];

export type StarterProtocol = {
  id: string;
  categorySlug: string;
  title: string;
  clinical_situation: string;
  indication: string;
  quick_summary: string;
  suggested_prescription: string;
  dose: string;
  administration_route: string;
  frequency: string;
  duration: string;
  adjustments: string;
  contraindications: string;
  safety_alerts: string;
  observations: string;
  references_text: string;
  cid_codes: string[];
  tags: string[];
  medication_terms: string[];
  status: ProtocolStatus;
};

export const STARTER_PROTOCOLS: StarterProtocol[] = [
  {
    id: "starter-sepse",
    categorySlug: "emergencias-clinicas",
    title: "Sepse e choque séptico - pacote inicial",
    clinical_situation:
      "Adulto com suspeita de infecção associada a disfunção orgânica, hipotensão, lactato elevado, oligúria, alteração mental ou hipoperfusão.",
    indication:
      "Reconhecimento precoce, coleta de culturas quando não atrasar tratamento, antimicrobiano precoce, ressuscitação volêmica reavaliada e vasopressor em choque.",
    quick_summary:
      "Sepse é emergência tempo-dependente: lactato, culturas se factível, antibiótico adequado, cristaloide se hipoperfusão e noradrenalina se choque.",
    suggested_prescription:
      "Oxigênio se hipoxemia, dois acessos venosos, lactato, culturas pertinentes, antimicrobiano empírico conforme foco/local, cristaloide balanceado em bolus reavaliados e noradrenalina se hipotensão persistente.",
    dose: "Cristaloide: considerar 30 mL/kg em choque/hipoperfusão. Noradrenalina: titular para PAM alvo de 65 mmHg. Antibiótico: dose de ataque conforme fármaco, foco e função renal.",
    administration_route: "Intravenosa.",
    frequency: "Reavaliar perfusão, PA, diurese, lactato e necessidade de UTI de forma seriada.",
    duration: "Primeiras horas do atendimento; antibiótico conforme foco, culturas e stewardship.",
    adjustments:
      "Ajustar antimicrobianos por função renal/hepática, peso, gestação, alergias e microbiologia local.",
    contraindications:
      "Não atrasar antibiótico em choque para exames não essenciais. Cautela com volume em insuficiência cardíaca, renal avançada ou congestão.",
    safety_alerts:
      "Monitorizar resposta hemodinâmica, sinais de congestão, extravasamento de vasopressor periférico e necessidade de controle de foco.",
    observations: "Adaptar ao protocolo local de antimicrobianos e critérios de UTI.",
    references_text: "Surviving Sepsis Campaign 2021; CDC, Caring for Patients with Sepsis.",
    cid_codes: ["A41.9", "R65.2"],
    tags: ["sepse", "choque", "lactato", "antibiótico", "vasopressor"],
    medication_terms: ["cristaloide", "noradrenalina", "antimicrobiano"],
    status: "publicado",
  },
  {
    id: "starter-trauma",
    categorySlug: "emergencias-traumaticas",
    title: "Trauma maior com hemorragia suspeita ou ativa",
    clinical_situation:
      "Trauma com sangramento ativo ou suspeito, choque, mecanismo de alta energia ou uso de anticoagulante.",
    indication:
      "Controle de hemorragia, reposição hemostática, ácido tranexâmico precoce quando indicado e reversão de anticoagulantes.",
    quick_summary:
      "Priorizar ABCDE, controle de sangramento, equipe de trauma, banco de sangue e tranexâmico dentro de 3 horas.",
    suggested_prescription:
      "ABCDE com controle de hemorragia catastrófica, compressão/torniquete se indicado, acesso calibroso ou intraósseo, protocolo de transfusão maciça e avaliação cirúrgica/intervencionista.",
    dose: "Ácido tranexâmico adulto: 1 g IV em 10 min seguido de 1 g IV em 8 h se dentro de 3 h do trauma e houver indicação local.",
    administration_route: "Intravenosa ou intraóssea.",
    frequency: "Reavaliação contínua do ABCDE e resposta hemodinâmica.",
    duration: "Fase inicial até controle definitivo da hemorragia.",
    adjustments:
      "Adaptar em crianças, gestantes, idosos, disfunção renal e conforme anticoagulante em uso.",
    contraindications:
      "Não usar tranexâmico após 3 horas do trauma salvo indicação especializada. Não atrasar controle definitivo.",
    safety_alerts:
      "Evitar hipotensão em TCE; monitorar hipotermia, acidose, coagulopatia e hipocalcemia.",
    observations: "Integrar SAMU, centro cirúrgico, radiologia intervencionista e hemoterapia.",
    references_text: "NICE NG39 Major trauma; WHO/ICRC Basic Emergency Care.",
    cid_codes: ["T14.1", "R57.1"],
    tags: ["trauma", "hemorragia", "tranexâmico", "transfusão", "ABCDE"],
    medication_terms: ["ácido tranexâmico", "hemocomponentes"],
    status: "publicado",
  },
  {
    id: "starter-pediatria-pcr",
    categorySlug: "pediatria",
    title: "Parada cardiorrespiratória pediátrica - suporte inicial",
    clinical_situation:
      "Criança sem resposta, sem respiração normal e sem pulso ou com bradicardia grave com má perfusão.",
    indication: "Padronizar suporte inicial em PCR pediátrica enquanto equipe avançada é acionada.",
    quick_summary:
      "RCP de alta qualidade, oxigenação/ventilação, desfibrilação se ritmo chocável, epinefrina e causas reversíveis.",
    suggested_prescription:
      "Acionar ajuda, iniciar RCP, monitor/desfibrilador, acesso IV/IO, epinefrina, desfibrilação em FV/TV sem pulso e tratar Hs e Ts.",
    dose: "Epinefrina 0,01 mg/kg IV/IO a cada 3-5 min. Choque inicial 2 J/kg, depois 4 J/kg. Considerar amiodarona 5 mg/kg em FV/TV refratária.",
    administration_route: "IV/IO; desfibrilação conforme equipamento.",
    frequency:
      "Ciclos de RCP de 2 minutos, checagem rápida de ritmo/pulso e epinefrina a cada 3-5 minutos.",
    duration: "Até ROSC, decisão de interrupção ou transferência para cuidado avançado.",
    adjustments:
      "Calcular por peso real/estimado e fita de ressuscitação pediátrica. Evitar atraso por cálculo manual demorado.",
    contraindications: "Não atrasar RCP ou desfibrilação indicada.",
    safety_alerts:
      "Garantir profundidade/frequência, retorno completo do tórax, mínima pausa e ventilação sem hiperventilar.",
    observations: "Registrar horários de choque, fármacos, ritmo e ROSC.",
    references_text: "American Heart Association Pediatric Cardiac Arrest Algorithm 2025.",
    cid_codes: ["I46.9"],
    tags: ["pediatria", "PCR", "PALS", "epinefrina", "desfibrilação"],
    medication_terms: ["epinefrina", "amiodarona"],
    status: "publicado",
  },
  {
    id: "starter-hpp",
    categorySlug: "obstetricia",
    title: "Hemorragia pós-parto - tratamento inicial",
    clinical_situation:
      "Sangramento pós-parto aumentado ou qualquer sangramento com instabilidade hemodinâmica.",
    indication:
      "Reduzir mortalidade por hemorragia com uterotônico, tranexâmico precoce, reposição e controle da causa.",
    quick_summary:
      "Chamar ajuda, massagem uterina se atonia, ocitocina, tranexâmico até 3 h, acesso venoso, exames e hemocomponentes se necessário.",
    suggested_prescription:
      "ABCDE, estimar perda sanguínea, massagem uterina, ocitocina, ácido tranexâmico, cristaloide/hemocomponentes, investigar 4 Ts e acionar obstetrícia/anestesia.",
    dose: "Ácido tranexâmico 1 g IV em 10 min até 3 h do parto; repetir 1 g se sangramento continuar após 30 min ou reiniciar em 24 h. Ocitocina conforme protocolo local.",
    administration_route: "Intravenosa; uterotônicos conforme protocolo.",
    frequency: "Monitorização contínua até controle do sangramento.",
    duration: "Fase aguda até controle e estabilização.",
    adjustments:
      "Ajustar em hipertensão, asma, cardiopatia, pré-eclâmpsia e contraindicações a uterotônicos específicos.",
    contraindications:
      "Não atrasar tratamento para aguardar exames; cautela com uterotônicos conforme comorbidades.",
    safety_alerts:
      "Risco de choque oculto, coagulopatia, necessidade cirúrgica e transfusão maciça.",
    observations: "Registrar perda estimada, hora do parto, hora do tranexâmico e resposta.",
    references_text:
      "WHO recommendations for prevention and treatment of postpartum haemorrhage; WHO TXA recommendation.",
    cid_codes: ["O72.1"],
    tags: ["hemorragia pós-parto", "ocitocina", "tranexâmico", "obstetrícia"],
    medication_terms: ["ocitocina", "ácido tranexâmico"],
    status: "publicado",
  },
  {
    id: "starter-sca",
    categorySlug: "cardiologia",
    title: "Síndrome coronariana aguda - abordagem inicial",
    clinical_situation: "Dor torácica ou equivalente anginoso com suspeita de isquemia miocárdica.",
    indication:
      "Identificar IAM com supra, estratificar risco, iniciar antiagregação/anticoagulação quando indicada e acionar reperfusão.",
    quick_summary:
      "ECG em até 10 minutos, monitorização, AAS se não contraindicado, troponina seriada e reperfusão imediata se IAM com supra.",
    suggested_prescription:
      "Monitor cardíaco, acesso IV, ECG seriado, troponina, AAS mastigável, analgesia/nitrato conforme PA e contraindicações, anticoagulação e P2Y12 conforme estratégia local.",
    dose: "AAS 160-325 mg mastigável inicial. Demais fármacos conforme protocolo de SCA, risco de sangramento e estratégia invasiva/fibrinolítica.",
    administration_route: "Oral, sublingual ou IV conforme fármaco.",
    frequency: "Reavaliar dor, ECG, PA, ritmo e marcadores seriados.",
    duration: "Fase aguda e transição para linha de cuidado cardiológica.",
    adjustments:
      "Ajustar anticoagulantes por função renal, peso, idade, sangramento e estratégia de reperfusão.",
    contraindications:
      "AAS se alergia grave/sangramento ativo. Nitrato se hipotensão, uso recente de inibidor PDE5 ou infarto de VD suspeito.",
    safety_alerts:
      "Não atrasar reperfusão em IAM com supra. Monitorar arritmias, choque e sangramento.",
    observations: "Documentar horário de início dos sintomas, ECG e decisão de reperfusão.",
    references_text: "2025 ACC/AHA/ACEP/NAEMSP/SCAI Guideline for Acute Coronary Syndromes.",
    cid_codes: ["I20.0", "I21.9"],
    tags: ["SCA", "IAM", "AAS", "troponina", "ECG"],
    medication_terms: ["ácido acetilsalicílico", "heparina", "nitrato"],
    status: "publicado",
  },
  {
    id: "starter-avc",
    categorySlug: "neurologia",
    title: "AVC isquêmico agudo - triagem para reperfusão",
    clinical_situation:
      "Déficit neurológico focal súbito, alteração de fala, face, força, campo visual ou coordenação.",
    indication:
      "Reconhecer AVC tempo-dependente, excluir hemorragia e acionar fluxo de trombólise/trombectomia.",
    quick_summary:
      "Definir último momento bem, glicemia, NIHSS, TC sem contraste urgente e equipe de AVC.",
    suggested_prescription:
      "ABCDE, glicemia capilar, escala neurológica, acesso IV, exames essenciais sem atrasar imagem, TC crânio urgente, controle de PA conforme elegibilidade e avaliação de reperfusão.",
    dose: "Trombólise e antitrombóticos somente conforme protocolo institucional, janela, imagem, contraindicações e neurologia/equipe de AVC.",
    administration_route: "Conforme intervenção indicada.",
    frequency: "Monitorar neurologia e sinais vitais de forma seriada.",
    duration: "Fase hiperaguda até decisão de reperfusão e destino.",
    adjustments:
      "Considerar anticoagulantes, plaquetas, INR, função renal para contraste e tempo de sintomas.",
    contraindications:
      "Não iniciar antiagregante/anticoagulante antes de excluir hemorragia quando suspeita de AVC agudo.",
    safety_alerts: "Hipoglicemia pode mimetizar AVC. Evitar atrasos por exames não essenciais.",
    observations: "Registrar hora de início/último bem e contatos familiares.",
    references_text: "AHA/ASA 2019 Guidelines for Early Management of Acute Ischemic Stroke.",
    cid_codes: ["I63.9"],
    tags: ["AVC", "trombólise", "trombectomia", "NIHSS", "TC"],
    medication_terms: ["alteplase", "tenecteplase", "antiagregante"],
    status: "publicado",
  },
  {
    id: "starter-dip",
    categorySlug: "infectologia",
    title: "Doença inflamatória pélvica - tratamento empírico inicial",
    clinical_situation:
      "Dor pélvica ou abdominal baixa em mulher sexualmente ativa, com dor à mobilização cervical, uterina ou anexial.",
    indication:
      "Iniciar tratamento empírico quando critérios clínicos mínimos forem atendidos e não houver diagnóstico alternativo mais provável.",
    quick_summary:
      "Tratamento precoce reduz sequelas. Cobrir gonococo, clamídia, anaeróbios e orientar abstinência até tratamento completo/parceiros.",
    suggested_prescription:
      "Avaliar gravidez, gravidade e necessidade de internação. Coletar testes quando possível, tratar empiricamente, analgesia e orientação de parceiros.",
    dose: "Regime ambulatorial comum: ceftriaxona IM dose única + doxiciclina 14 dias + metronidazol 14 dias, conforme diretriz/local.",
    administration_route: "Intramuscular e oral; IV se grave/internação.",
    frequency: "Reavaliar em 48-72 h ou antes se piora.",
    duration: "Geralmente 14 dias para doxiciclina/metronidazol em regime ambulatorial.",
    adjustments:
      "Gestação, alergias, abscesso tubo-ovariano, vômitos, imunossupressão ou gravidade exigem avaliação hospitalar.",
    contraindications: "Evitar atraso do tratamento quando suspeita clínica for compatível.",
    safety_alerts:
      "Excluir gravidez ectópica, apendicite, torção ovariana e sepse quando sinais sugerirem.",
    observations: "Notificar/tratar parceiros conforme protocolo de IST local.",
    references_text:
      "CDC Sexually Transmitted Infections Treatment Guidelines - Pelvic Inflammatory Disease.",
    cid_codes: ["N73.9"],
    tags: ["DIP", "IST", "ceftriaxona", "doxiciclina", "metronidazol"],
    medication_terms: ["ceftriaxona", "doxiciclina", "metronidazol"],
    status: "publicado",
  },
  {
    id: "starter-dor-aguda",
    categorySlug: "dor-analgesia",
    title: "Dor aguda no pronto atendimento - analgesia multimodal",
    clinical_situation: "Dor aguda leve, moderada ou intensa no atendimento de urgência.",
    indication: "Controlar dor com escolha proporcional, multimodal, segura e individualizada.",
    quick_summary:
      "Mensurar dor, tratar causa, preferir não opioides quando adequados e usar opioide na menor dose efetiva quando necessário.",
    suggested_prescription:
      "Escala de dor, analgesia não farmacológica, paracetamol/dipirona/AINE se apropriado, anestesia local/regional quando indicada e opioide curto se dor intensa.",
    dose: "Doses conforme fármaco, idade, peso, função renal/hepática e risco. Opioide: menor dose efetiva e menor duração possível.",
    administration_route: "Oral, IV, IM, tópica ou bloqueio regional conforme situação.",
    frequency: "Reavaliar dor e eventos adversos após intervenção.",
    duration: "Enquanto dor aguda persistir; prescrição de alta com duração limitada.",
    adjustments:
      "Ajustar em idosos, gestantes, doença renal/hepática, anticoagulação, úlcera, alergias e risco de dependência.",
    contraindications:
      "AINE em sangramento ativo, insuficiência renal grave ou alto risco GI sem proteção/avaliação. Opioide com cautela em depressão respiratória.",
    safety_alerts: "Monitorar sedação, queda, náuseas, hipotensão e depressão respiratória.",
    observations: "Documentar intensidade inicial, resposta e plano de segurança.",
    references_text: "CDC Clinical Practice Guideline for Prescribing Opioids for Pain 2022.",
    cid_codes: ["R52.0"],
    tags: ["dor", "analgesia", "opioide", "AINE", "multimodal"],
    medication_terms: ["paracetamol", "dipirona", "ibuprofeno", "morfina"],
    status: "publicado",
  },
  {
    id: "starter-sedacao",
    categorySlug: "sedacao",
    title: "Sedação procedural no pronto atendimento - checklist seguro",
    clinical_situation:
      "Procedimento doloroso/ansiógeno que requer sedação ou analgesia no pronto atendimento.",
    indication:
      "Executar sedação com avaliação prévia, consentimento, monitorização, equipe e plano de resgate.",
    quick_summary:
      "Sedação exige jejum contextualizado, via aérea avaliada, monitorização, equipamentos de resgate e observação até recuperação.",
    suggested_prescription:
      "Confirmar paciente/procedimento, avaliar via aérea e risco, monitorização, oxigênio, sucção, capnografia se disponível, acesso IV quando indicado e fármacos titulados.",
    dose: "Sedativos e analgésicos devem ser titulados em pequenas doses conforme peso, idade, comorbidades e objetivo de sedação.",
    administration_route: "IV, intranasal, oral ou inalatória conforme fármaco e contexto.",
    frequency: "Monitorar continuamente durante sedação e em intervalos definidos na recuperação.",
    duration: "Até recuperação clínica e critérios de alta pós-sedação.",
    adjustments:
      "Reduzir doses em idosos, fragilidade, insuficiência respiratória/hemodinâmica e associação de depressores do SNC.",
    contraindications:
      "Ausência de equipe/equipamento de resgate, instabilidade não controlada ou risco de via aérea sem suporte adequado.",
    safety_alerts: "Risco de apneia, broncoaspiração, hipotensão e laringoespasmo.",
    observations:
      "Registrar ASA, consentimento, fármacos, doses, sinais vitais e critérios de recuperação.",
    references_text: "ACEP Procedural Sedation in the Emergency Department.",
    cid_codes: ["Z51.4"],
    tags: ["sedação", "procedural", "checklist", "via aérea"],
    medication_terms: ["midazolam", "fentanil", "cetamina", "propofol"],
    status: "publicado",
  },
  {
    id: "starter-pac",
    categorySlug: "antibioticos",
    title: "Pneumonia adquirida na comunidade - antibiótico inicial em adulto",
    clinical_situation:
      "Adulto com síndrome respiratória infecciosa e suspeita clínica/radiológica de pneumonia adquirida na comunidade.",
    indication:
      "Orientar escolha antimicrobiana empírica inicial e necessidade de gravidade/internação.",
    quick_summary:
      "Estratificar gravidade, alergias e risco local; iniciar antibiótico apropriado e reavaliar com evolução/culturas.",
    suggested_prescription:
      "Avaliar sinais de gravidade, oximetria, imagem quando disponível, culturas se internado/grave e antibiótico conforme perfil ambulatorial ou hospitalar local.",
    dose: "Escolha e dose dependem de gravidade, resistência local, comorbidades e função renal. Preferir princípios AWaRe e stewardship.",
    administration_route: "Oral se estável; IV se grave, vômitos, sepse ou internação.",
    frequency: "Reavaliar em 48-72 h, antes se piora.",
    duration: "Geralmente curta quando boa resposta clínica, conforme diretriz/local.",
    adjustments:
      "Ajustar por função renal/hepática, peso, alergia, gestação, QT longo e interações.",
    contraindications: "Evitar antibiótico desnecessário em quadro viral sem evidência bacteriana.",
    safety_alerts: "Monitorar hipoxemia, sepse, falha terapêutica, alergia e C. difficile.",
    observations: "Adequar ao antibiograma institucional e disponibilidade local.",
    references_text: "WHO AWaRe Antibiotic Book; diretrizes locais de pneumonia e stewardship.",
    cid_codes: ["J18.9"],
    tags: ["pneumonia", "antibiótico", "AWaRe", "stewardship"],
    medication_terms: ["amoxicilina", "ceftriaxona", "azitromicina"],
    status: "publicado",
  },
  {
    id: "starter-pcr-adulto",
    categorySlug: "medicamentos-emergencia",
    title: "Parada cardiorrespiratória adulta - medicamentos essenciais",
    clinical_situation: "Adulto em parada cardiorrespiratória com ritmo chocável ou não chocável.",
    indication: "Padronizar medicamentos essenciais durante ACLS sem atrasar RCP/desfibrilação.",
    quick_summary:
      "RCP de alta qualidade, desfibrilação quando indicada, epinefrina a cada 3-5 min e antiarrítmico em FV/TV refratária.",
    suggested_prescription:
      "Iniciar RCP, monitor/desfibrilador, acesso IV/IO, epinefrina, desfibrilar ritmos chocáveis, considerar amiodarona/lidocaína em FV/TV refratária e tratar causas reversíveis.",
    dose: "Epinefrina 1 mg IV/IO a cada 3-5 min. Amiodarona 300 mg IV/IO, depois 150 mg; alternativa lidocaína conforme algoritmo.",
    administration_route: "IV/IO.",
    frequency: "Ciclos de 2 minutos com checagem de ritmo; epinefrina a cada 3-5 minutos.",
    duration: "Durante ressuscitação até ROSC ou decisão clínica.",
    adjustments:
      "Evitar interrupções por acesso; IO é alternativa rápida. Pós-ROSC exige outro protocolo.",
    contraindications: "Medicamentos não substituem compressões e desfibrilação precoce.",
    safety_alerts: "Evitar hiperventilação, pausas prolongadas e doses erradas.",
    observations: "Registrar horários de doses, choques, ritmos e ROSC.",
    references_text: "American Heart Association Adult Cardiac Arrest Algorithm 2025.",
    cid_codes: ["I46.9"],
    tags: ["PCR", "ACLS", "epinefrina", "amiodarona"],
    medication_terms: ["epinefrina", "amiodarona", "lidocaína"],
    status: "publicado",
  },
  {
    id: "starter-abcde",
    categorySlug: "procedimentos",
    title: "Avaliação inicial ABCDE do paciente agudo",
    clinical_situation:
      "Paciente criticamente enfermo ou vítima de trauma, com deterioração, dispneia, choque, dor torácica, sepse ou alteração de consciência.",
    indication: "Padronizar avaliação primária e intervenções imediatas.",
    quick_summary:
      "Segurança, pedido de ajuda, A-via aérea, B-respiração, C-circulação, D-neurológico/glicemia, E-exposição/ambiente.",
    suggested_prescription:
      "EPI e ajuda. A: via aérea/coluna se trauma. B: FR, SpO2, ausculta, oxigênio. C: pulso, PA, perfusão, acesso e sangramento. D: AVPU/GCS, pupilas, glicemia. E: exposição, temperatura e dor.",
    dose: "Não se aplica; medicamentos conforme achados.",
    administration_route: "Conforme intervenção indicada.",
    frequency: "Repetir ABCDE após cada intervenção e se deteriorar.",
    duration: "Até estabilização e transferência de cuidado.",
    adjustments: "Adaptar para criança, gestante, idoso, trauma e recursos disponíveis.",
    contraindications:
      "Não avançar ignorando ameaça imediata à via aérea, ventilação ou circulação.",
    safety_alerts: "Evitar ancoragem diagnóstica precoce; documentar achados críticos.",
    observations: "Protocolo transversal para acolhimento, sala vermelha e transporte.",
    references_text: "WHO/ICRC Basic Emergency Care.",
    cid_codes: ["R57.9", "R06.0"],
    tags: ["ABCDE", "triagem", "emergência", "sala vermelha"],
    medication_terms: ["oxigênio", "cristaloide", "glicose"],
    status: "publicado",
  },
  {
    id: "starter-governanca",
    categorySlug: "protocolos-institucionais",
    title: "Governança institucional de protocolos clínicos",
    clinical_situation:
      "Criação, revisão, publicação, inativação e auditoria de prescrições e protocolos internos.",
    indication:
      "Garantir conteúdo autoral, revisado, referenciado, versionado e adequado à unidade.",
    quick_summary:
      "Todo protocolo deve ter responsável técnico, data de revisão, referências, status, versões, motivo de alteração e regra de publicação.",
    suggested_prescription:
      "Fluxo: rascunho, revisão técnica, validação institucional, publicação por Super Administrador, revisão programada, auditoria e inativação quando substituído.",
    dose: "Não se aplica.",
    administration_route: "Não se aplica.",
    frequency:
      "Revisão pelo menos anual ou antes diante de nova evidência, alerta sanitário, evento adverso ou mudança local.",
    duration: "Enquanto o módulo estiver ativo.",
    adjustments: "Ajustar periodicidade por risco, volume de uso, criticidade e exigências locais.",
    contraindications:
      "Não publicar sem responsável técnico, referência, data e adequação ao estoque/processo local.",
    safety_alerts:
      "Conteúdo clínico desatualizado pode causar dano; mudanças devem ser comunicadas.",
    observations: "Personalizar pela direção técnica.",
    references_text:
      "WHO Basic Emergency Care; boas práticas de governança clínica e auditoria institucional.",
    cid_codes: [],
    tags: ["governança", "auditoria", "revisão", "publicação"],
    medication_terms: [],
    status: "publicado",
  },
];

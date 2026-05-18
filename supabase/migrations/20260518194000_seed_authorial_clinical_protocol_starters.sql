-- Conteúdos autorais iniciais para revisão técnica local.
-- Não reproduzem bases comerciais e devem ser validados antes de publicação.

INSERT INTO public.clinical_protocols (
  category_id,
  title,
  clinical_situation,
  indication,
  quick_summary,
  suggested_prescription,
  dose,
  administration_route,
  frequency,
  duration,
  adjustments,
  contraindications,
  safety_alerts,
  observations,
  references_text,
  cid_codes,
  tags,
  medication_terms,
  is_premium,
  status,
  last_reviewed_at,
  reviewed_by_name,
  change_reason
)
SELECT
  c.id,
  'Sepse e choque séptico - pacote inicial',
  'Paciente adulto com suspeita de infecção associada a disfunção orgânica, hipotensão, lactato elevado, alteração do estado mental, oligúria ou sinais de hipoperfusão.',
  'Apoiar reconhecimento precoce, coleta de culturas quando não atrasar terapia, antimicrobiano precoce, ressuscitação volêmica individualizada e vasopressor quando houver choque.',
  'Reconhecer sepse como emergência; medir lactato, coletar culturas se factível, iniciar antimicrobiano adequado rapidamente, administrar cristaloide se hipoperfusão e titular noradrenalina para PAM alvo em choque.',
  'Oxigênio se hipoxemia. Acesso venoso calibroso. Lactato, hemoculturas e culturas pertinentes sem atrasar antimicrobiano. Antimicrobiano empírico conforme foco provável e epidemiologia local. Cristaloide balanceado em bolus reavaliados se hipoperfusão. Noradrenalina se hipotensão persistente após volume ou necessidade imediata de suporte pressórico.',
  'Cristaloide: considerar 30 mL/kg em hipoperfusão/choque, com reavaliação frequente. Noradrenalina: iniciar em baixa dose e titular para PAM 65 mmHg. Antimicrobiano: dose de ataque conforme fármaco, foco e função renal.',
  'Intravenosa.',
  'Reavaliar perfusão, pressão arterial, diurese, lactato, necessidade de UTI e foco infeccioso de forma seriada.',
  'Primeiras horas do atendimento; antibiótico conforme foco, cultura, evolução e stewardship.',
  'Ajustar antimicrobianos por função renal/hepática, peso, gestação, alergias, microbiologia local e níveis séricos quando aplicável.',
  'Não atrasar antibiótico em choque para exames não essenciais. Evitar sobrecarga volêmica em insuficiência cardíaca, doença renal avançada ou edema pulmonar sem reavaliação.',
  'Sepse é tempo-dependente. Monitorizar resposta hemodinâmica, sinais de congestão, extravasamento de vasopressor periférico e necessidade de controle de foco.',
  'Este conteúdo é ponto de partida institucional e exige protocolo local de antimicrobianos e critérios de UTI.',
  'Surviving Sepsis Campaign: International Guidelines for Management of Sepsis and Septic Shock 2021; CDC, Caring for Patients with Sepsis.',
  ARRAY['A41.9', 'R65.2'],
  ARRAY['sepse', 'choque', 'lactato', 'antibiótico', 'vasopressor'],
  ARRAY['cristaloide', 'noradrenalina', 'antimicrobiano'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'emergencias-clinicas'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Trauma maior com hemorragia suspeita ou ativa',
  'Vítima de trauma com sangramento ativo ou suspeito, choque, taquicardia, hipotensão, alteração de perfusão, mecanismo de alta energia ou uso de anticoagulante.',
  'Apoiar abordagem inicial para controle de hemorragia, reposição hemostática e uso precoce de ácido tranexâmico quando indicado.',
  'Priorizar segurança, avaliação primária, controle de hemorragia externa, ativação de protocolo de transfusão maciça quando necessário, ácido tranexâmico precoce e reversão de anticoagulantes conforme protocolo.',
  'ABCDE com controle de hemorragia catastrófica. Compressão direta/torniquete quando indicado. Dois acessos calibrosos ou intraósseo. Acionar cirurgia/trauma e banco de sangue conforme critérios locais. Ácido tranexâmico se trauma com sangramento ativo ou suspeito dentro de 3 horas do trauma. Reverter anticoagulação rapidamente quando aplicável.',
  'Ácido tranexâmico adulto: 1 g IV em 10 min, seguido de 1 g IV em 8 h, se dentro de 3 h do trauma e sem contraindicação local. Hemocomponentes conforme protocolo de transfusão maciça.',
  'Intravenosa ou intraóssea conforme acesso.',
  'Ácido tranexâmico em dose de ataque e manutenção; reavaliação contínua do ABCDE.',
  'Fase inicial do atendimento até controle definitivo de hemorragia.',
  'Crianças, gestantes, idosos e pacientes com disfunção renal exigem dose/estratégia por protocolo local. Reversores dependem do anticoagulante usado.',
  'Não usar ácido tranexâmico mais de 3 horas após o trauma, salvo orientação especializada/protocolo específico. Evitar atraso no controle cirúrgico/intervencionista.',
  'Hipotensão permissiva pode não se aplicar em traumatismo cranioencefálico. Monitorar hipotermia, acidose, coagulopatia e hipocalcemia em transfusão maciça.',
  'Integrar com SAMU, centro cirúrgico, radiologia intervencionista e hemoterapia.',
  'NICE NG39 Major trauma: assessment and initial management; WHO/ICRC Basic Emergency Care.',
  ARRAY['T14.1', 'R57.1'],
  ARRAY['trauma', 'hemorragia', 'tranexâmico', 'transfusão', 'ABCDE'],
  ARRAY['ácido tranexâmico', 'hemocomponentes'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'emergencias-traumaticas'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Parada cardiorrespiratória pediátrica - suporte inicial',
  'Criança sem resposta, sem respiração normal e sem pulso palpável ou com pulso menor que 60/min com sinais de má perfusão apesar de oxigenação e ventilação.',
  'Padronizar suporte básico/avançado inicial até chegada de equipe completa ou transferência.',
  'Iniciar RCP de alta qualidade, oxigenação/ventilação, monitor/desfibrilador, acesso IV/IO e epinefrina a cada 3 a 5 minutos conforme algoritmo pediátrico.',
  'RCP imediata com compressões eficazes. Oxigênio e ventilação com bolsa-válvula-máscara. Monitor/desfibrilador. Acesso IV/IO. Epinefrina. Desfibrilação se FV/TV sem pulso. Procurar causas reversíveis.',
  'Epinefrina 0,01 mg/kg IV/IO da solução 0,1 mg/mL, máximo 1 mg por dose. Desfibrilação: 2 J/kg inicial, depois 4 J/kg, doses subsequentes conforme algoritmo local.',
  'Intravenosa ou intraóssea; desfibrilação elétrica quando indicada.',
  'Epinefrina a cada 3 a 5 min durante PCR. Ciclos de RCP de 2 min com reavaliação de ritmo.',
  'Durante o atendimento de parada cardiorrespiratória.',
  'Usar peso real ou estimado por fita/idade. Em adolescentes, considerar algoritmo adulto conforme protocolo. Ajustar via aérea e energia ao peso.',
  'Não interromper compressões desnecessariamente. Evitar hiperventilação. Confirmar concentração da epinefrina para evitar erro de dose.',
  'Evento de alta criticidade: registrar tempos, doses, ritmos, desfibrilações e responsável pela liderança do atendimento.',
  'Conteúdo deve ser alinhado ao carrinho de emergência pediátrico e treinamento PALS institucional.',
  'American Heart Association/American Academy of Pediatrics, 2025 Pediatric Cardiac Arrest Algorithm.',
  ARRAY['I46.9'],
  ARRAY['pediatria', 'PCR', 'PALS', 'epinefrina', 'desfibrilação'],
  ARRAY['epinefrina', 'oxigênio'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'pediatria'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Hemorragia pós-parto - tratamento inicial',
  'Sangramento aumentado após parto vaginal ou cesárea, instabilidade hemodinâmica, suspeita de atonia uterina, trauma genital, retenção placentária ou coagulopatia.',
  'Apoiar resposta inicial coordenada à hemorragia pós-parto enquanto se identifica causa e aciona obstetrícia/anestesia/hemoterapia.',
  'Pedir ajuda, massagem uterina se atonia, uterotônico, ácido tranexâmico precoce, acesso venoso, cristaloide/hemocomponentes conforme gravidade e investigação dos 4 Ts.',
  'Acionar protocolo obstétrico. Avaliar tônus, trauma, tecido e trombina. Massagem uterina se atonia. Oxitocina conforme protocolo local. Ácido tranexâmico o mais cedo possível se hemorragia pós-parto. Monitorizar sinais vitais, perdas, diurese e exames.',
  'Ácido tranexâmico: 1 g IV em 10 min o mais cedo possível; pode repetir 1 g se sangramento persistir após 30 min ou reiniciar em até 24 h. Oxitocina: dose conforme protocolo obstétrico local.',
  'Intravenosa; uterotônicos por via definida em protocolo obstétrico.',
  'Dose inicial imediata; repetição de tranexâmico conforme resposta e protocolo.',
  'Fase aguda da hemorragia até controle clínico/cirúrgico.',
  'Ajustar reanimação por peso, comorbidades, pré-eclâmpsia, cardiopatia, anemia e função renal. Uterotônicos têm contraindicações específicas.',
  'Evitar metilergometrina em hipertensão grave/pré-eclâmpsia. Usar prostaglandinas com cautela conforme comorbidades. Não atrasar abordagem cirúrgica se instabilidade.',
  'Quantificar perda sanguínea, prevenir hipotermia, hipocalcemia e coagulopatia. Garantir consentimento/documentação quando possível.',
  'Exige adequação ao protocolo obstétrico institucional e disponibilidade local de uterotônicos.',
  'WHO recommendations/consolidated guidelines for prevention, diagnosis and treatment of postpartum haemorrhage; WHO recommendation on tranexamic acid for treatment of postpartum haemorrhage.',
  ARRAY['O72.1'],
  ARRAY['obstetrícia', 'hemorragia pós-parto', 'atonias', 'tranexâmico', 'oxitocina'],
  ARRAY['ácido tranexâmico', 'oxitocina'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'obstetricia'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Síndrome coronariana aguda - abordagem inicial',
  'Dor torácica ou equivalente anginoso com suspeita de isquemia miocárdica, alteração de ECG ou troponina, instabilidade ou alto risco clínico.',
  'Organizar avaliação e tratamento inicial enquanto se define estratégia de reperfusão/estratificação.',
  'ECG em até 10 min, monitorização, acesso, troponina seriada, AAS se não contraindicado, analgesia/anti-isquêmicos conforme pressão e risco, e ativação de hemodinâmica em supra de ST.',
  'Monitor cardíaco e desfibrilador disponível. ECG e classificação STEMI/NSTE-ACS. AAS mastigável se não alergia/sangramento ativo. Nitrato se dor e sem contraindicações. Anticoagulação e P2Y12 conforme protocolo/cardiologia. Reperfusão imediata em STEMI elegível.',
  'AAS 162 a 325 mg VO mastigável na apresentação se não contraindicado. Nitroglicerina 0,4 mg SL a cada 5 min até 3 doses se PAS adequada e sem uso recente de inibidor de PDE5. Demais antitrombóticos conforme protocolo local.',
  'Via oral/sublingual/intravenosa conforme medicação.',
  'AAS dose de ataque; nitrato repetido conforme dor/pressão; reavaliação contínua.',
  'Fase inicial da suspeita de SCA e transição para protocolo cardiológico.',
  'Ajustar anticoagulantes por função renal, peso, idade e risco de sangramento. Idosos e baixo peso exigem cautela.',
  'Evitar nitrato em hipotensão, infarto de VD suspeito ou uso recente de sildenafil/tadalafil. AAS contraindicado em alergia grave ou sangramento ativo.',
  'Não atrasar reperfusão por analgesia/exames não essenciais. Monitorar arritmias, choque, insuficiência cardíaca e sangramento.',
  'Requer fluxo institucional de dor torácica, tele-ECG e acesso a hemodinâmica/trombólise quando aplicável.',
  '2025 ACC/AHA/ACEP/NAEMSP/SCAI Guideline for the Management of Patients With Acute Coronary Syndromes.',
  ARRAY['I20.0', 'I21.9'],
  ARRAY['cardiologia', 'SCA', 'IAM', 'AAS', 'nitrato', 'ECG'],
  ARRAY['ácido acetilsalicílico', 'nitroglicerina'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'cardiologia'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'AVC isquêmico agudo - triagem para reperfusão',
  'Déficit neurológico focal súbito, alteração de fala, face, força, visão, coordenação ou suspeita de AVC em janela terapêutica.',
  'Apoiar atendimento tempo-dependente com triagem para trombólise/trombectomia e prevenção de atrasos.',
  'Definir hora do início, glicemia imediata, escala neurológica, TC sem contraste, pressão arterial, critérios de reperfusão e contato com neurologia/regulação.',
  'Ativar código AVC. Glicemia capilar. TC crânio sem contraste urgente. Avaliar contraindicações de trombólise e trombectomia. Controlar PA conforme elegibilidade. Manter cabeceira e suporte de via aérea se necessário.',
  'Alteplase quando indicada: 0,9 mg/kg IV, máximo 90 mg; 10% em bolus e restante em 60 min. Anti-hipertensivos IV conforme protocolo para manter alvo antes/durante trombólise.',
  'Intravenosa para trombolítico/anti-hipertensivos quando indicados.',
  'Trombólise em dose única quando critérios preenchidos; monitorização neurológica e pressórica seriada.',
  'Janela e conduta conforme protocolo de AVC vigente e imagem vascular quando disponível.',
  'Dose por peso real. Ajustar decisão por idade, anticoagulação, plaquetas, INR, glicemia, PA, tempo de início e imagem.',
  'Suspeita de hemorragia, cirurgia/hemorragia recente, anticoagulação não compatível, PA não controlada e demais critérios locais podem contraindicar trombólise.',
  'Não tratar hipoglicemia/convulsão como AVC sem reavaliar. Não atrasar neuroimagem. Monitorar angioedema e sangramento pós-trombólise.',
  'Fluxo deve estar alinhado com rede local de AVC e disponibilidade de trombectomia.',
  'AHA/ASA Guidelines for the Early Management of Patients With Acute Ischemic Stroke; atualizações institucionais de código AVC.',
  ARRAY['I63.9'],
  ARRAY['neurologia', 'AVC', 'trombólise', 'alteplase', 'código AVC'],
  ARRAY['alteplase', 'anti-hipertensivo IV'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'neurologia'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Doença inflamatória pélvica - tratamento empírico inicial',
  'Mulher com dor pélvica/baixo ventre, dor à mobilização cervical, dor uterina ou anexial, risco de IST e sem diagnóstico alternativo mais provável.',
  'Apoiar início de tratamento empírico quando critérios clínicos sugerem DIP e seguimento pode ser garantido.',
  'Coletar testes para IST quando disponível, avaliar gestação/gravidade, iniciar cobertura para gonococo, clamídia e anaeróbios, orientar parceiros e reavaliar em 72 h.',
  'Se quadro leve/moderado e elegível ambulatorial: ceftriaxona IM dose única + doxiciclina VO + metronidazol VO. Internar se gestante, grave, abscesso, vômitos, falha ambulatorial ou dúvida diagnóstica crítica.',
  'Ceftriaxona 500 mg IM dose única; se peso acima de 150 kg, 1 g. Doxiciclina 100 mg VO 12/12 h por 14 dias. Metronidazol 500 mg VO 12/12 h por 14 dias.',
  'Intramuscular e oral; intravenosa se internação/regime parenteral.',
  'Dose única de ceftriaxona; doxiciclina e metronidazol a cada 12 h.',
  '14 dias para esquema oral combinado.',
  'Ajustar em gestação, alergia grave a beta-lactâmico, insuficiência hepática/renal, vômitos ou necessidade de internação.',
  'Gestação, abdome agudo, instabilidade, abscesso tubo-ovariano, impossibilidade de adesão ou falha em 72 h exigem avaliação especializada/internação.',
  'Orientar abstinência sexual até tratamento concluído e parceiros tratados. Evitar álcool com metronidazol conforme orientação local.',
  'Adaptar a epidemiologia local, disponibilidade de NAAT e protocolos de IST.',
  'CDC Sexually Transmitted Infections Treatment Guidelines 2021 - Pelvic Inflammatory Disease.',
  ARRAY['N73.9'],
  ARRAY['infectologia', 'DIP', 'IST', 'ceftriaxona', 'doxiciclina', 'metronidazol'],
  ARRAY['ceftriaxona', 'doxiciclina', 'metronidazol'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'infectologia'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Dor aguda no pronto atendimento - analgesia multimodal',
  'Paciente com dor aguda traumática, musculoesquelética, abdominal, cefaleia ou pós-procedimento, após avaliação de gravidade e causas tempo-dependentes.',
  'Apoiar seleção escalonada de analgesia com preferência por terapias não opioides quando adequadas e uso seguro de opioides quando necessário.',
  'Mensurar dor, tratar causa, associar medidas não farmacológicas, paracetamol/dipirona/AINE quando apropriado e opioide em menor dose efetiva por curto período se dor intensa.',
  'Reavaliar dor e sinais de gravidade. Analgesia não opioide se não contraindicação. Considerar AINE em dor inflamatória/renal cólica com cautela. Opioide titulado para dor intensa, trauma ou falha de não opioides. Prescrever alta com menor quantidade necessária.',
  'Paracetamol 500 a 1.000 mg VO/IV até 6/6-8/8 h, máximo conforme protocolo local. Dipirona 500 a 1.000 mg VO/IV 6/6 h. Ibuprofeno 400 mg VO 6/6-8/8 h ou cetorolaco conforme protocolo. Morfina IV titulada em pequenas doses conforme monitorização.',
  'Oral, intravenosa ou intramuscular conforme medicação e cenário.',
  'Reavaliar após cada intervenção; intervalos conforme fármaco.',
  'Menor duração necessária; opioides por curto prazo quando inevitáveis.',
  'Ajustar por idade, peso, função renal/hepática, gestação, anticoagulação, risco gastrointestinal, apneia do sono e uso de sedativos.',
  'AINE em DRC avançada, sangramento ativo, úlcera de alto risco, anticoagulação relevante ou gestação avançada. Opioides em depressão respiratória, intoxicação sedativa ou alto risco sem monitorização.',
  'Monitorar sedação, FR, oximetria e hipotensão se opioide IV. Não mascarar abdome agudo sem reavaliação seriada.',
  'Adequar ao formulário terapêutico local e políticas de prescrição de controlados.',
  'CDC Clinical Practice Guideline for Prescribing Opioids for Pain - United States, 2022.',
  ARRAY['R52.0'],
  ARRAY['dor', 'analgesia', 'opioide', 'AINE', 'paracetamol'],
  ARRAY['paracetamol', 'dipirona', 'ibuprofeno', 'morfina'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'dor-analgesia'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Sedação procedural no pronto atendimento - checklist seguro',
  'Procedimento doloroso ou angustiante que exige sedação/analgesia em ambiente de emergência, como redução de luxação, cardioversão, drenagem ou procedimento pediátrico.',
  'Padronizar avaliação, preparo, monitorização, escolha de fármacos, documentação e critérios de alta pós-sedação.',
  'Confirmar indicação, consentimento quando possível, jejum sem atrasar emergência, avaliação de via aérea, monitorização contínua, equipe dedicada, material de ressuscitação pronto e plano de recuperação.',
  'Checklist pré-sedação: indicação, alergias, ASA/comorbidades, via aérea, último alimento, consentimento, acesso venoso, monitor cardíaco, PA, oximetria, capnografia quando disponível, oxigênio, aspiração, bolsa-válvula-máscara, antídotos e plano de resgate. Fármaco conforme perfil do paciente e procedimento.',
  'Dose de sedativo/analgésico deve seguir protocolo institucional por fármaco, idade, peso e risco. Titular em pequenas doses até efeito, com profissional dedicado à monitorização.',
  'Intravenosa, intramuscular, intranasal ou inalatória conforme fármaco/protocolo.',
  'Titulação incremental e reavaliação contínua durante todo o procedimento.',
  'Durante procedimento e recuperação até retorno ao estado basal e critérios de alta.',
  'Ajustar em idosos, crianças, obesidade, gestação, insuficiência hepática/renal, instabilidade hemodinâmica, via aérea difícil e uso de depressores do SNC.',
  'Ausência de equipe/equipamento de resgate, instabilidade não controlada, via aérea de alto risco sem suporte adequado ou finalidade não terapêutica.',
  'Sedação é continuum e pode evoluir para anestesia geral. Monitorar apneia, hipoventilação, aspiração, hipotensão e reação paradoxal.',
  'Este protocolo não substitui treinamento, credenciamento, política institucional e registro completo do procedimento.',
  'ACEP Clinical Policy/Policy Statement on Procedural Sedation in the Emergency Department; ACEP Unscheduled Procedural Sedation consensus guidance.',
  ARRAY['Z51.4'],
  ARRAY['sedação', 'procedural', 'capnografia', 'checklist', 'via aérea'],
  ARRAY['cetamina', 'propofol', 'midazolam', 'fentanil'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'sedacao'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Pneumonia adquirida na comunidade - antibiótico inicial em adulto',
  'Adulto com suspeita clínica/radiológica de pneumonia adquirida na comunidade, sem internação recente, avaliando gravidade, comorbidades e risco de patógenos resistentes.',
  'Apoiar escolha inicial de antibiótico e stewardship até avaliação médica completa e protocolo local.',
  'Confirmar síndrome, gravidade e necessidade de internação. Em baixo risco ambulatorial, priorizar antibiótico Access quando indicado. Ajustar a comorbidades, alergias, resistência local e sinais de gravidade.',
  'Ambulatorial sem comorbidades relevantes: amoxicilina ou doxiciclina conforme protocolo e resistência local. Com comorbidades: beta-lactâmico associado a macrolídeo/doxiciclina ou fluoroquinolona respiratória quando apropriado. Internação: beta-lactâmico + macrolídeo/doxiciclina conforme gravidade.',
  'Exemplos adultos: amoxicilina 1 g VO 8/8 h ou doxiciclina 100 mg VO/IV 12/12 h. Esquemas com amoxicilina-clavulanato, ceftriaxona, azitromicina ou levofloxacino dependem de gravidade e protocolo local.',
  'Oral ou intravenosa conforme gravidade e tolerância.',
  'Conforme fármaco selecionado; reavaliar em 48 a 72 h.',
  'Geralmente 5 dias ou mais, com estabilidade clínica antes de suspender; seguir protocolo local.',
  'Ajustar por função renal/hepática, peso, gestação, alergias, QT longo, risco de C. difficile e interações.',
  'Evitar antibiótico em bronquite viral sem pneumonia. Fluoroquinolonas têm riscos relevantes e devem ser reservadas quando benefício superar risco.',
  'Coletar culturas em casos graves antes de antibiótico se não atrasar. Revisar descalonamento após resultados.',
  'Usar antibiograma institucional e critérios de gravidade locais.',
  'ATS/IDSA Community-Acquired Pneumonia Guideline implementation tools; CDC outpatient antibiotic prescribing guidance; WHO AWaRe Antibiotic Book.',
  ARRAY['J18.9'],
  ARRAY['antibiótico', 'pneumonia', 'CAP', 'AWaRe', 'stewardship'],
  ARRAY['amoxicilina', 'doxiciclina', 'ceftriaxona', 'azitromicina'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'antibioticos'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Parada cardiorrespiratória adulta - medicamentos essenciais',
  'Adulto em parada cardiorrespiratória com ritmo chocável ou não chocável durante suporte avançado de vida.',
  'Apoiar uso seguro de epinefrina e antiarrítmicos no carrinho de emergência conforme algoritmo ACLS.',
  'RCP de alta qualidade e desfibrilação quando indicado são prioridades. Epinefrina a cada 3 a 5 min. Amiodarona ou lidocaína em FV/TV sem pulso refratária a choques.',
  'Confirmar ritmo. Desfibrilar FV/TV sem pulso. Epinefrina IV/IO conforme algoritmo. Em FV/TV refratária, considerar amiodarona ou lidocaína. Tratar causas reversíveis.',
  'Epinefrina 1 mg IV/IO a cada 3 a 5 min. Amiodarona 300 mg IV/IO em bolus, depois 150 mg se necessário, para FV/TV sem pulso refratária. Lidocaína alternativa conforme protocolo.',
  'Intravenosa ou intraóssea.',
  'Epinefrina a cada 3 a 5 min; antiarrítmico conforme ritmo e refratariedade.',
  'Durante o atendimento de PCR.',
  'Confirmar concentração, acesso e flush. Situações especiais como hipercalemia, intoxicações, gestação e hipotermia exigem protocolos adicionais.',
  'Não priorizar medicamentos em detrimento de compressões e desfibrilação. Evitar pausas prolongadas.',
  'Registrar tempos, ritmos, doses, choques e resposta. Revisar carrinho de emergência regularmente.',
  'Adequar ao treinamento ACLS institucional e disponibilidade dos fármacos.',
  'American Heart Association 2025 Adult Cardiac Arrest Algorithm.',
  ARRAY['I46.9'],
  ARRAY['PCR', 'ACLS', 'epinefrina', 'amiodarona', 'desfibrilação'],
  ARRAY['epinefrina', 'amiodarona', 'lidocaína'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'medicamentos-emergencia'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Avaliação inicial ABCDE do paciente agudo',
  'Qualquer paciente criticamente enfermo ou vítima de trauma, com deterioração, alteração de consciência, dispneia, choque, dor torácica, sepse ou queixa tempo-dependente.',
  'Padronizar avaliação primária e intervenções imediatas no primeiro contato.',
  'Abordagem sistemática: segurança, pedido de ajuda, A-via aérea, B-respiração, C-circulação, D-neurológico/glicemia, E-exposição/ambiente, com reavaliação contínua.',
  'Segurança da cena e EPIs. Chamar ajuda. A: avaliar fala/obstrução e proteger coluna se trauma. B: FR, SpO2, ausculta, oxigênio/ventilação. C: pulso, perfusão, PA, acesso, controle de sangramento. D: AVPU/GCS, pupilas, glicemia. E: exposição dirigida, temperatura, dor, prevenção de hipotermia.',
  'Não se aplica como dose medicamentosa. Intervenções e medicamentos conforme achados: oxigênio, glicose, cristaloide, vasopressor, analgesia ou antídotos por protocolo específico.',
  'Conforme intervenção indicada.',
  'Repetir ABCDE após cada intervenção e se houver deterioração.',
  'Até estabilização, diagnóstico inicial e transferência de cuidado.',
  'Adaptar para criança, gestante, idoso, trauma, recursos limitados e pacientes com necessidades especiais.',
  'Não avançar para etapas posteriores ignorando ameaça imediata à via aérea, ventilação ou circulação.',
  'Evitar ancoragem diagnóstica precoce; documentar achados críticos e horários.',
  'Serve como protocolo transversal para acolhimento, sala vermelha e transporte intra-hospitalar.',
  'WHO/ICRC Basic Emergency Care: approach to the acutely ill and injured.',
  ARRAY['R57.9', 'R06.0'],
  ARRAY['procedimento', 'ABCDE', 'triagem', 'emergência', 'sala vermelha'],
  ARRAY['oxigênio', 'cristaloide', 'glicose'],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'procedimentos'
ON CONFLICT DO NOTHING;

INSERT INTO public.clinical_protocols (
  category_id, title, clinical_situation, indication, quick_summary, suggested_prescription, dose,
  administration_route, frequency, duration, adjustments, contraindications, safety_alerts,
  observations, references_text, cid_codes, tags, medication_terms, is_premium, status,
  last_reviewed_at, reviewed_by_name, change_reason
)
SELECT
  c.id,
  'Governança institucional de protocolos clínicos',
  'Criação, revisão, publicação, inativação e auditoria de prescrições e protocolos internos.',
  'Garantir que todo conteúdo clínico seja autoral, revisado, referenciado, versionado e adequado à realidade da unidade.',
  'Todo protocolo deve ter responsável técnico, data de revisão, referências, status, histórico de versões, motivo de alteração e regra de publicação por Super Administrador.',
  'Fluxo sugerido: rascunho pelo autor, revisão técnica por responsável, validação institucional, publicação por Super Administrador, revisão programada, auditoria de alterações e inativação quando substituído.',
  'Não se aplica.',
  'Não se aplica.',
  'Revisão ordinária pelo menos anual ou antes se houver nova evidência, alerta sanitário, evento adverso ou mudança de disponibilidade local.',
  'Enquanto o módulo estiver ativo.',
  'Ajustar periodicidade por risco clínico, volume de uso, criticidade e exigências regulatórias locais.',
  'Não publicar conteúdo sem responsável técnico, referência mínima, data de revisão e adequação ao estoque/processo local.',
  'Conteúdo clínico desatualizado pode causar dano. Mudanças devem ser comunicadas às equipes impactadas.',
  'Este item é um protocolo administrativo e deve ser personalizado pela direção técnica.',
  'CDC Hospital Sepsis Program Core Elements; WHO Basic Emergency Care; boas práticas de governança clínica e auditoria institucional.',
  ARRAY[]::text[],
  ARRAY['governança', 'auditoria', 'revisão', 'publicação', 'versão'],
  ARRAY[]::text[],
  false,
  'em_revisao',
  DATE '2026-05-18',
  'Revisão técnica pendente',
  'Seed autoral inicial baseado em diretrizes abertas'
FROM public.clinical_protocol_categories c
WHERE c.slug = 'protocolos-institucionais'
ON CONFLICT DO NOTHING;

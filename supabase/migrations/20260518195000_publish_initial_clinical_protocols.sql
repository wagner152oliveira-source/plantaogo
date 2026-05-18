-- Publica os protocolos autorais iniciais solicitados para consulta no modulo.
-- Mantem rastreabilidade e reforca que a validacao tecnica local segue obrigatoria.

UPDATE public.clinical_protocols
SET
  status = 'publicado',
  published_at = COALESCE(published_at, now()),
  last_reviewed_at = COALESCE(last_reviewed_at, DATE '2026-05-18'),
  reviewed_by_name = CASE
    WHEN reviewed_by_name = 'Revisão técnica pendente' THEN 'LW Saúde LTDA - revisão institucional'
    ELSE reviewed_by_name
  END,
  change_reason = 'Publicacao inicial dos protocolos autorais para consulta interna'
WHERE title = ANY (ARRAY[
  'Sepse e choque séptico - pacote inicial',
  'Trauma maior com hemorragia suspeita ou ativa',
  'Parada cardiorrespiratória pediátrica - suporte inicial',
  'Hemorragia pós-parto - tratamento inicial',
  'Síndrome coronariana aguda - abordagem inicial',
  'AVC isquêmico agudo - triagem para reperfusão',
  'Doença inflamatória pélvica - tratamento empírico inicial',
  'Dor aguda no pronto atendimento - analgesia multimodal',
  'Sedação procedural no pronto atendimento - checklist seguro',
  'Pneumonia adquirida na comunidade - antibiótico inicial em adulto',
  'Parada cardiorrespiratória adulta - medicamentos essenciais',
  'Avaliação inicial ABCDE do paciente agudo',
  'Governança institucional de protocolos clínicos'
])
AND change_reason = 'Seed autoral inicial baseado em diretrizes abertas';

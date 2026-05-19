-- Limpeza solicitada para todos os usuarios se cadastrarem novamente
-- escolhendo suas proprias senhas pelo formulario de solicitacao de acesso.
--
-- Mantem unidades, profissionais/collaborators, escalas e protocolos.
-- Remove contas de login, papeis, vinculos com unidades e solicitacoes antigas.
BEGIN;

UPDATE public.collaborators
SET user_id = NULL,
    status = 'sem_login';

DELETE FROM public.access_requests;
DELETE FROM public.user_units;
DELETE FROM public.user_roles;
DELETE FROM auth.users;

COMMIT;

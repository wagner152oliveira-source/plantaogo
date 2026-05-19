-- Mantem o cadastro publico seguro apos limpeza total de usuarios:
-- o primeiro usuario vira admin ativo; os demais seguem o status informado
-- no metadata (pendente no formulario de solicitacao de acesso).
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_count INT;
  v_cpf TEXT;
  v_status TEXT;
BEGIN
  v_cpf := public.normalize_cpf(NEW.raw_user_meta_data->>'cpf');

  SELECT COUNT(*) INTO user_count FROM public.user_roles;
  v_status := CASE
    WHEN user_count = 0 THEN 'ativo'
    ELSE COALESCE(NULLIF(NEW.raw_user_meta_data->>'status', ''), 'ativo')
  END;

  INSERT INTO public.profiles (id, full_name, cpf, category, specialty, council, phone, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NULLIF(v_cpf, ''),
    NULLIF(NEW.raw_user_meta_data->>'category', '')::public.user_category,
    NEW.raw_user_meta_data->>'specialty',
    NEW.raw_user_meta_data->>'council',
    NEW.raw_user_meta_data->>'phone',
    v_status
  );

  IF user_count = 0 THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role)
    VALUES (NEW.id, COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', '')::public.app_role, 'profissional'));
  END IF;

  IF v_cpf IS NOT NULL AND length(v_cpf) = 11 THEN
    UPDATE public.collaborators
    SET user_id = NEW.id,
        status = 'ativo',
        email = COALESCE(email, NEW.email)
    WHERE cpf = v_cpf AND user_id IS NULL;
  END IF;

  RETURN NEW;
END;
$$;

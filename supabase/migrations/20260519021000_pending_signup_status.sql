-- Usuarios que solicitam acesso pelo formulario publico entram como pendentes
-- quando o metadata status = 'pendente'. Contas criadas por administradores
-- continuam ativas por padrao.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, cpf, category, specialty, council, phone, status)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    NEW.raw_user_meta_data->>'cpf',
    (NEW.raw_user_meta_data->>'category')::public.user_category,
    NEW.raw_user_meta_data->>'specialty',
    NEW.raw_user_meta_data->>'council',
    NEW.raw_user_meta_data->>'phone',
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'status', ''), 'ativo')
  );
  RETURN NEW;
END;
$$;

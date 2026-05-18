
CREATE OR REPLACE FUNCTION public.normalize_cpf(_cpf text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT regexp_replace(coalesce(_cpf,''), '[^0-9]', '', 'g');
$$;

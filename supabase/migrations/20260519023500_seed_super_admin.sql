-- Cria o Super Administrador inicial apos a limpeza de usuarios.
-- A senha foi armazenada como hash bcrypt para nao expor texto puro no repositorio.
DO $$
DECLARE
  v_user_id UUID := '00000000-0000-4000-8000-000000000152';
  v_email TEXT := 'wagneroliveira152@gmail.com';
  v_password_hash TEXT := '$2b$10$joi9.0Qvzt18JzjeMr1./.Hyh9cS0XEvBxygUnmUJB76lE4QcUn3m';
BEGIN
  DELETE FROM auth.identities
  WHERE user_id = v_user_id
     OR (provider = 'email' AND provider_id = v_email);

  DELETE FROM auth.users
  WHERE id = v_user_id
     OR email = v_email;

  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    confirmation_token,
    recovery_token,
    email_change,
    email_change_token_new,
    created_at,
    updated_at
  )
  VALUES (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated',
    'authenticated',
    v_email,
    v_password_hash,
    now(),
    '{"provider":"email","providers":["email"]}'::jsonb,
    jsonb_build_object('full_name', 'Wagner Oliveira', 'role', 'admin', 'status', 'ativo'),
    false,
    '',
    '',
    '',
    '',
    now(),
    now()
  );

  INSERT INTO auth.identities (
    provider_id,
    user_id,
    identity_data,
    provider,
    last_sign_in_at,
    created_at,
    updated_at
  )
  VALUES (
    v_email,
    v_user_id,
    jsonb_build_object(
      'sub', v_user_id::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    'email',
    now(),
    now(),
    now()
  );

  INSERT INTO public.profiles (id, full_name, cpf, category, specialty, council, phone, status)
  VALUES (v_user_id, 'Wagner Oliveira', NULL, NULL, NULL, NULL, NULL, 'ativo')
  ON CONFLICT (id) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      status = 'ativo',
      updated_at = now();

  DELETE FROM public.user_roles WHERE user_id = v_user_id;
  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, 'admin')
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

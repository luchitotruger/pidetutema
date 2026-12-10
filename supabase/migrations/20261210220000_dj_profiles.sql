CREATE TABLE IF NOT EXISTS public.dj_profiles (
  user_id uuid PRIMARY KEY
    REFERENCES auth.users(id) ON DELETE CASCADE,

  full_name text NOT NULL DEFAULT '',
  business_name text NOT NULL DEFAULT '',
  phone text,

  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.dj_profiles ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.dj_profiles FROM anon, authenticated;

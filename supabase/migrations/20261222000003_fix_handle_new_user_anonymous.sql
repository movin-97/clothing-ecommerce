-- Fix on_auth_user_created trigger for Supabase Anonymous Sign-Ins.
-- Anonymous auth.users rows have NEW.email = NULL, causing split_part(NULL, '@', 1)
-- to evaluate to NULL and violate public.profiles.display_name NOT NULL.
-- Registered user behavior is completely unchanged.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, display_name, email, phone_number, account_status)
    VALUES (
        NEW.id,
        COALESCE(
            NULLIF(BTRIM(NEW.raw_user_meta_data->>'displayName'), ''),
            NULLIF(BTRIM(NEW.raw_user_meta_data->>'full_name'), ''),
            NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
            'Guest'
        ),
        NEW.email,
        COALESCE(NEW.phone, ''),
        'ACTIVE'
    )
    ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        updated_at = timezone('utc'::text, now());
    RETURN NEW;
END;
$$;

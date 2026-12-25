-- ============================================================
-- Team invitations: invitee-facing helpers + store member directory
--
-- An invitee is not a store member yet, so RLS keeps team_invites and
-- user_roles out of reach. These security-definer functions scope every
-- read and write to the caller's verified JWT e-mail or store membership.
-- ============================================================

CREATE OR REPLACE FUNCTION public.my_pending_invites()
RETURNS TABLE (
  id uuid,
  store_id uuid,
  store_name text,
  role text,
  email text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ti.id, ti.store_id, s.name, ti.role, ti.email, ti.created_at
  FROM public.team_invites ti
  JOIN public.stores s ON s.id = ti.store_id
  WHERE ti.status = 'pending'
    AND lower(ti.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  ORDER BY ti.created_at DESC;
$$;

CREATE OR REPLACE FUNCTION public.accept_team_invite(p_invite_id uuid)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
  v_invite public.team_invites%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_invite
  FROM public.team_invites
  WHERE id = p_invite_id
  FOR UPDATE;

  -- Owners must never be granted through an invitation; ownership comes from stores.owner_id.
  IF NOT FOUND
    OR v_invite.status <> 'pending'
    OR lower(v_invite.email) <> v_email
    OR v_invite.role NOT IN ('manager', 'agent', 'stock_keeper')
  THEN
    RAISE EXCEPTION 'Invite not found' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.user_roles (user_id, store_id, role)
  VALUES (v_uid, v_invite.store_id, v_invite.role)
  ON CONFLICT (user_id, store_id) DO NOTHING;

  UPDATE public.team_invites
  SET status = 'accepted'
  WHERE id = v_invite.id;

  RETURN v_invite.store_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_team_invite(p_invite_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public, private
AS $$
DECLARE
  v_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
BEGIN
  IF auth.uid() IS NULL OR v_email = '' THEN
    RAISE EXCEPTION 'Not authenticated' USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.team_invites
  WHERE id = p_invite_id
    AND status = 'pending'
    AND lower(email) = v_email;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.store_members(p_store_id uuid)
RETURNS TABLE (
  user_id uuid,
  role text,
  display_name text,
  email text,
  joined_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, private
AS $$
  SELECT user_id, role, display_name, email, joined_at
  FROM (
    SELECT
      s.owner_id AS user_id,
      'owner'::text AS role,
      coalesce(
        nullif(p.display_name, ''),
        nullif(lower(split_part(coalesce(u.email, ''), '@', 1)), '')
      ) AS display_name,
      u.email AS email,
      s.created_at AS joined_at,
      0 AS sort_rank
    FROM public.stores s
    LEFT JOIN public.profiles p ON p.id = s.owner_id
    LEFT JOIN auth.users u ON u.id = s.owner_id
    WHERE s.id = p_store_id
      AND private.is_store_member(p_store_id)

    UNION ALL

    SELECT
      ur.user_id,
      ur.role,
      coalesce(
        nullif(p.display_name, ''),
        nullif(lower(split_part(coalesce(u.email, ''), '@', 1)), '')
      ),
      u.email,
      ur.created_at,
      1 AS sort_rank
    FROM public.user_roles ur
    JOIN public.stores s ON s.id = ur.store_id
    LEFT JOIN public.profiles p ON p.id = ur.user_id
    LEFT JOIN auth.users u ON u.id = ur.user_id
    WHERE ur.store_id = p_store_id
      AND ur.user_id <> s.owner_id
      AND private.is_store_member(p_store_id)
  ) members
  ORDER BY sort_rank ASC, joined_at ASC;
$$;

REVOKE ALL ON FUNCTION public.my_pending_invites() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.accept_team_invite(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.decline_team_invite(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.store_members(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.my_pending_invites() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.accept_team_invite(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.decline_team_invite(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.store_members(uuid) TO authenticated, service_role;

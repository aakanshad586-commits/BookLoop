-- BookLoop – Row Level Security (RLS) Policies & Secure Workflow RPCs

-- Helper function to check admin role securely
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.borrow_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trust_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- PROFILES POLICIES
-- ==========================================
-- Public/authenticated users can view non-sensitive profile info; email is restricted to authenticated users
CREATE POLICY "Profiles are readable by everyone"
  ON public.profiles FOR SELECT
  USING (true);

REVOKE SELECT ON public.profiles FROM anon;
GRANT SELECT (id, name, college, branch, semester, bio, role, trust_score, avatar_url, created_at, updated_at)
  ON public.profiles TO anon;

-- Users can update ONLY their own profile, and CANNOT escalate role or edit trust_score
CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
    AND trust_score = (SELECT p.trust_score FROM public.profiles p WHERE p.id = auth.uid())
  );

-- ==========================================
-- RESOURCES POLICIES
-- ==========================================
CREATE POLICY "Resources are viewable by everyone"
  ON public.resources FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can insert own resources"
  ON public.resources FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = owner_id);

CREATE POLICY "Owners or admins can update resources"
  ON public.resources FOR UPDATE
  TO authenticated
  USING (auth.uid() = owner_id OR public.is_admin())
  WITH CHECK (auth.uid() = owner_id OR public.is_admin());

CREATE POLICY "Owners or admins can delete resources"
  ON public.resources FOR DELETE
  TO authenticated
  USING (auth.uid() = owner_id OR public.is_admin());

-- ==========================================
-- BORROW REQUESTS POLICIES
-- ==========================================
-- Only participants (borrower/owner) or admins can view borrow requests
CREATE POLICY "Participants and admins can view borrow requests"
  ON public.borrow_requests FOR SELECT
  TO authenticated
  USING (auth.uid() = borrower_id OR auth.uid() = owner_id OR public.is_admin());

-- Borrowers can request available resources they do not own
CREATE POLICY "Students can create borrow requests for other users available resources"
  ON public.borrow_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = borrower_id
    AND borrower_id <> owner_id
    AND status = 'Pending'
    AND EXISTS (
      SELECT 1 FROM public.resources r
      WHERE r.id = resource_id
        AND r.owner_id = owner_id
        AND r.availability = 'Available'
    )
  );

-- All borrow_requests state transitions are enforced exclusively through the SECURITY DEFINER RPC functions below.
-- Direct client UPDATEs are intentionally disallowed to prevent status tampering.

-- ==========================================
-- TRANSACTIONS POLICIES
-- ==========================================
CREATE POLICY "Participants and admins can view transactions"
  ON public.transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = borrower_id OR auth.uid() = owner_id OR public.is_admin());

-- ==========================================
-- TRUST LOGS POLICIES
-- ==========================================
CREATE POLICY "Users can view own trust logs or admins can view all"
  ON public.trust_logs FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- ==========================================
-- NOTIFICATIONS POLICIES
-- ==========================================
CREATE POLICY "Users can view own notifications"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can mark own notifications read"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ==========================================
-- REPORTS POLICIES
-- ==========================================
CREATE POLICY "Reporters and admins can view reports"
  ON public.reports FOR SELECT
  TO authenticated
  USING (auth.uid() = reporter_id OR public.is_admin());

CREATE POLICY "Authenticated users can submit reports"
  ON public.reports FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = reporter_id);

CREATE POLICY "Only admins can update report status"
  ON public.reports FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ==========================================
-- STORAGE POLICIES (resource-images)
-- ==========================================
CREATE POLICY "Public read access for resource images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'resource-images');

CREATE POLICY "Authenticated users can upload resource images"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'resource-images');

-- ==========================================
-- SECURE WORKFLOW RPC FUNCTIONS (SECURITY DEFINER)
-- Ensures atomic availability, status transitions, notifications, and trust awards
-- ==========================================

CREATE OR REPLACE FUNCTION public.approve_borrow_request(p_request_id uuid, p_owner_note text DEFAULT '')
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.borrow_requests;
  v_res public.resources;
BEGIN
  SELECT * INTO v_req FROM public.borrow_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found';
  END IF;

  IF v_req.owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the resource owner can approve this request';
  END IF;

  IF v_req.status <> 'Pending' THEN
    RAISE EXCEPTION 'Only Pending requests can be approved';
  END IF;

  SELECT * INTO v_res FROM public.resources WHERE id = v_req.resource_id FOR UPDATE;
  IF v_res.availability <> 'Available' THEN
    RAISE EXCEPTION 'Resource is no longer available';
  END IF;

  UPDATE public.borrow_requests
  SET status = 'Active',
      owner_note = COALESCE(p_owner_note, ''),
      approved_at = now()
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  UPDATE public.resources
  SET availability = 'Borrowed'
  WHERE id = v_req.resource_id;

  -- Reject other competing pending requests for the same resource
  UPDATE public.borrow_requests
  SET status = 'Rejected',
      owner_note = 'Resource was approved for another student.'
  WHERE resource_id = v_req.resource_id
    AND id <> p_request_id
    AND status = 'Pending';

  INSERT INTO public.transactions (
    request_id, resource_id, borrower_id, owner_id,
    sharing_type, rental_price, status, due_date
  ) VALUES (
    v_req.id, v_req.resource_id, v_req.borrower_id, v_req.owner_id,
    v_res.sharing_type, v_res.rental_price, 'Active', v_req.requested_due_date
  );

  INSERT INTO public.notifications (user_id, title, message, type, related_request_id)
  VALUES (
    v_req.borrower_id,
    'Borrow Request Approved',
    'Your request for "' || v_res.title || '" has been approved and is now Active.',
    'approval',
    v_req.id
  );

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_borrow_request(p_request_id uuid, p_owner_note text DEFAULT '')
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.borrow_requests;
  v_res_title text;
BEGIN
  SELECT * INTO v_req FROM public.borrow_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found';
  END IF;

  IF v_req.owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the resource owner can reject this request';
  END IF;

  IF v_req.status <> 'Pending' THEN
    RAISE EXCEPTION 'Only Pending requests can be rejected';
  END IF;

  SELECT title INTO v_res_title FROM public.resources WHERE id = v_req.resource_id;

  UPDATE public.borrow_requests
  SET status = 'Rejected',
      owner_note = COALESCE(p_owner_note, '')
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  INSERT INTO public.notifications (user_id, title, message, type, related_request_id)
  VALUES (
    v_req.borrower_id,
    'Borrow Request Rejected',
    'Your request for "' || v_res_title || '" was declined by the owner.',
    'info',
    v_req.id
  );

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_borrow_request(p_request_id uuid)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.borrow_requests;
BEGIN
  SELECT * INTO v_req FROM public.borrow_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found';
  END IF;

  IF v_req.owner_id <> auth.uid() AND v_req.borrower_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only transaction participants can activate this borrowing';
  END IF;

  IF v_req.status <> 'Approved' THEN
    RAISE EXCEPTION 'Only Approved requests can be marked Active';
  END IF;

  UPDATE public.borrow_requests
  SET status = 'Active'
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  UPDATE public.resources
  SET availability = 'Borrowed'
  WHERE id = v_req.resource_id;

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_borrow_request(p_request_id uuid)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.borrow_requests;
BEGIN
  SELECT * INTO v_req FROM public.borrow_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found';
  END IF;

  IF v_req.borrower_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the borrower can cancel this request';
  END IF;

  IF v_req.status NOT IN ('Pending', 'Approved') THEN
    RAISE EXCEPTION 'Only Pending or Approved requests can be cancelled';
  END IF;

  UPDATE public.borrow_requests
  SET status = 'Cancelled'
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION public.request_resource_return(p_request_id uuid)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.borrow_requests;
  v_res_title text;
BEGIN
  SELECT * INTO v_req FROM public.borrow_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found';
  END IF;

  IF v_req.borrower_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the borrower can request a return';
  END IF;

  IF v_req.status <> 'Active' THEN
    RAISE EXCEPTION 'Only Active borrowings can request a return';
  END IF;

  SELECT title INTO v_res_title FROM public.resources WHERE id = v_req.resource_id;

  UPDATE public.borrow_requests
  SET status = 'Return Requested',
      return_requested_at = now()
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  UPDATE public.transactions
  SET status = 'Return Requested'
  WHERE request_id = p_request_id;

  INSERT INTO public.notifications (user_id, title, message, type, related_request_id)
  VALUES (
    v_req.owner_id,
    'Return Requested',
    'The borrower has requested to return "' || v_res_title || '". Please confirm once received.',
    'return',
    v_req.id
  );

  RETURN v_req;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_resource_return(p_request_id uuid)
RETURNS public.borrow_requests
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req public.borrow_requests;
  v_tx public.transactions;
  v_res public.resources;
  v_on_time boolean;
BEGIN
  SELECT * INTO v_req FROM public.borrow_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Borrow request not found';
  END IF;

  IF v_req.owner_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the resource owner can confirm the return';
  END IF;

  IF v_req.status <> 'Return Requested' THEN
    RAISE EXCEPTION 'Return has not been requested for this borrowing';
  END IF;

  SELECT * INTO v_res FROM public.resources WHERE id = v_req.resource_id FOR UPDATE;
  SELECT * INTO v_tx FROM public.transactions WHERE request_id = p_request_id FOR UPDATE;

  v_on_time := (v_tx.due_date IS NULL OR current_date <= v_tx.due_date);

  UPDATE public.borrow_requests
  SET status = 'Returned',
      returned_at = now()
  WHERE id = p_request_id
  RETURNING * INTO v_req;

  UPDATE public.transactions
  SET status = 'Completed',
      completed_at = now(),
      on_time_return = v_on_time
  WHERE id = v_tx.id;

  UPDATE public.resources
  SET availability = CASE WHEN v_res.sharing_type = 'Donation' THEN 'Unavailable' ELSE 'Available' END
  WHERE id = v_req.resource_id;

  -- Award +10 points to owner for completed lending (deduplicated via UNIQUE constraint)
  INSERT INTO public.trust_logs (user_id, transaction_id, reason_code, points, description)
  VALUES (
    v_req.owner_id,
    v_tx.id,
    'COMPLETED_LENDING',
    10,
    'Completed lending transaction for "' || v_res.title || '"'
  )
  ON CONFLICT (user_id, transaction_id, reason_code) DO NOTHING;

  IF FOUND THEN
    UPDATE public.profiles SET trust_score = trust_score + 10 WHERE id = v_req.owner_id;
    INSERT INTO public.notifications (user_id, title, message, type, related_request_id)
    VALUES (v_req.owner_id, 'Trust Score +10', 'Earned +10 trust points for completing lending "' || v_res.title || '".', 'trust', v_req.id);
  END IF;

  -- Award +5 points to borrower for confirmed on-time return
  IF v_on_time THEN
    INSERT INTO public.trust_logs (user_id, transaction_id, reason_code, points, description)
    VALUES (
      v_req.borrower_id,
      v_tx.id,
      'ON_TIME_RETURN',
      5,
      'Confirmed on-time return for "' || v_res.title || '"'
    )
    ON CONFLICT (user_id, transaction_id, reason_code) DO NOTHING;

    IF FOUND THEN
      UPDATE public.profiles SET trust_score = trust_score + 5 WHERE id = v_req.borrower_id;
      INSERT INTO public.notifications (user_id, title, message, type, related_request_id)
      VALUES (v_req.borrower_id, 'Trust Score +5', 'Earned +5 trust points for on-time return of "' || v_res.title || '".', 'trust', v_req.id);
    END IF;
  END IF;

  RETURN v_req;
END;
$$;

-- Anonymized public impact statistics (no PII exposed)
CREATE OR REPLACE FUNCTION public.get_public_impact_stats()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'completedTransactionsCount', (SELECT count(*) FROM public.transactions WHERE status = 'Completed'),
    'activeBorrowingsCount', (SELECT count(*) FROM public.transactions WHERE status IN ('Active', 'Return Requested')),
    'totalRequestsCount', (SELECT count(*) FROM public.borrow_requests),
    'registeredUsersCount', (SELECT count(*) FROM public.profiles),
    'completedTransactions', COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'id', t.id,
            'sharing_type', t.sharing_type,
            'rental_price', t.rental_price,
            'resource_category', r.category,
            'status', t.status
          )
        )
        FROM public.transactions t
        JOIN public.resources r ON r.id = t.resource_id
        WHERE t.status = 'Completed'
      ),
      '[]'::jsonb
    )
  );
$$;

GRANT EXECUTE ON FUNCTION public.get_public_impact_stats() TO anon, authenticated;

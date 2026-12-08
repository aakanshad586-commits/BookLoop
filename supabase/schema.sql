-- BookLoop – Smart Campus Resource Sharing Platform
-- PostgreSQL Schema for Supabase

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function for automatic updated_at timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. PROFILES
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) >= 2),
  email text NOT NULL UNIQUE,
  college text NOT NULL DEFAULT '',
  branch text NOT NULL DEFAULT '',
  semester integer NOT NULL DEFAULT 1 CHECK (semester BETWEEN 1 AND 8),
  bio text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  trust_score integer NOT NULL DEFAULT 50 CHECK (trust_score >= 0),
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile when a new Supabase Auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, college, branch, semester, role)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'name'), ''), split_part(NEW.email, '@', 1)),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'college', ''),
    COALESCE(NEW.raw_user_meta_data->>'branch', ''),
    COALESCE((NEW.raw_user_meta_data->>'semester')::integer, 1),
    'student'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. RESOURCES
CREATE TABLE IF NOT EXISTS public.resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(trim(title)) >= 3),
  description text NOT NULL CHECK (char_length(trim(description)) >= 10),
  category text NOT NULL CHECK (
    category IN (
      'Textbooks',
      'Notes and study materials',
      'Calculators',
      'Engineering instruments',
      'Lab equipment',
      'Project components',
      'Other academic resources'
    )
  ),
  subject text NOT NULL CHECK (char_length(trim(subject)) >= 2),
  branch text NOT NULL CHECK (char_length(trim(branch)) >= 2),
  semester integer NOT NULL CHECK (semester BETWEEN 1 AND 8),
  condition text NOT NULL CHECK (condition IN ('Like New', 'Good', 'Fair')),
  sharing_type text NOT NULL CHECK (sharing_type IN ('Free lending', 'Paid rental', 'Donation')),
  rental_price numeric(10, 2) NOT NULL DEFAULT 0 CHECK (rental_price >= 0),
  availability text NOT NULL DEFAULT 'Available' CHECK (
    availability IN ('Available', 'Borrowed', 'Reserved', 'Unavailable')
  ),
  image_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_resources_owner ON public.resources(owner_id);
CREATE INDEX IF NOT EXISTS idx_resources_category ON public.resources(category);
CREATE INDEX IF NOT EXISTS idx_resources_branch_sem ON public.resources(branch, semester);
CREATE INDEX IF NOT EXISTS idx_resources_availability ON public.resources(availability);

CREATE TRIGGER trg_resources_updated_at
  BEFORE UPDATE ON public.resources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 3. BORROW REQUESTS
CREATE TABLE IF NOT EXISTS public.borrow_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  borrower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'Pending' CHECK (
    status IN (
      'Pending',
      'Approved',
      'Rejected',
      'Active',
      'Return Requested',
      'Returned',
      'Cancelled'
    )
  ),
  message text NOT NULL DEFAULT '',
  requested_due_date date,
  owner_note text NOT NULL DEFAULT '',
  approved_at timestamptz,
  return_requested_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_no_self_borrow CHECK (borrower_id <> owner_id)
);

CREATE INDEX IF NOT EXISTS idx_requests_resource ON public.borrow_requests(resource_id);
CREATE INDEX IF NOT EXISTS idx_requests_borrower ON public.borrow_requests(borrower_id);
CREATE INDEX IF NOT EXISTS idx_requests_owner ON public.borrow_requests(owner_id);
CREATE INDEX IF NOT EXISTS idx_requests_status ON public.borrow_requests(status);
CREATE INDEX IF NOT EXISTS idx_requests_created_at ON public.borrow_requests(created_at DESC);

-- Prevent duplicate active/pending requests by the same borrower for the same resource
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_borrow_request
  ON public.borrow_requests(resource_id, borrower_id)
  WHERE status IN ('Pending', 'Approved', 'Active', 'Return Requested');

CREATE TRIGGER trg_borrow_requests_updated_at
  BEFORE UPDATE ON public.borrow_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-notify resource owner when a new borrow request is created
CREATE OR REPLACE FUNCTION public.notify_owner_on_borrow_request()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_borrower_name text;
  v_resource_title text;
BEGIN
  SELECT name INTO v_borrower_name FROM public.profiles WHERE id = NEW.borrower_id;
  SELECT title INTO v_resource_title FROM public.resources WHERE id = NEW.resource_id;

  INSERT INTO public.notifications (user_id, title, message, type, related_request_id)
  VALUES (
    NEW.owner_id,
    'New Borrow Request',
    COALESCE(v_borrower_name, 'A student') || ' requested to borrow "' || COALESCE(v_resource_title, 'your resource') || '".',
    'request',
    NEW.id
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_borrow_request_created ON public.borrow_requests;
CREATE TRIGGER on_borrow_request_created
  AFTER INSERT ON public.borrow_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_owner_on_borrow_request();

-- 4. TRANSACTIONS
CREATE TABLE IF NOT EXISTS public.transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE REFERENCES public.borrow_requests(id) ON DELETE CASCADE,
  resource_id uuid NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  borrower_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sharing_type text NOT NULL,
  rental_price numeric(10, 2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'Active' CHECK (
    status IN ('Active', 'Return Requested', 'Completed', 'Cancelled')
  ),
  due_date date,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  on_time_return boolean,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_borrower ON public.transactions(borrower_id);
CREATE INDEX IF NOT EXISTS idx_transactions_owner ON public.transactions(owner_id);
CREATE INDEX IF NOT EXISTS idx_transactions_status ON public.transactions(status);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON public.transactions(created_at DESC);

CREATE TRIGGER trg_transactions_updated_at
  BEFORE UPDATE ON public.transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 5. TRUST LOGS (Audit trail preventing duplicate trust score awards)
CREATE TABLE IF NOT EXISTS public.trust_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  transaction_id uuid NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  reason_code text NOT NULL CHECK (reason_code IN ('COMPLETED_LENDING', 'ON_TIME_RETURN')),
  points integer NOT NULL CHECK (points > 0),
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, transaction_id, reason_code)
);

CREATE INDEX IF NOT EXISTS idx_trust_logs_user ON public.trust_logs(user_id);

-- 6. NOTIFICATIONS
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'request', 'approval', 'return', 'trust')),
  related_request_id uuid REFERENCES public.borrow_requests(id) ON DELETE SET NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);

-- 7. REPORTS
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id uuid NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (char_length(trim(reason)) >= 3),
  details text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Reviewed', 'Resolved', 'Dismissed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_resource ON public.reports(resource_id);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Supabase Storage bucket for resource images
INSERT INTO storage.buckets (id, name, public)
VALUES ('resource-images', 'resource-images', true)
ON CONFLICT (id) DO NOTHING;

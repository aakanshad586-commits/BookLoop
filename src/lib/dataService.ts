import { CATEGORY_DEFAULT_IMAGES } from '../constants/options';
import type {
  AppNotification,
  BorrowRequest,
  Profile,
  Resource,
  ResourceInput,
  ResourceReport,
  Transaction,
  TrustLog,
} from '../types';
import { isSupabaseConfigured, supabase } from './supabaseClient';
import { validateRegistrationInput, validateResourceInput } from './validation';

const AUTH_TOKEN_KEY = 'bookloop_auth_token';

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token =
    typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

function enrichResources(resources: Resource[], profiles: Profile[]): Resource[] {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  return resources.map((r) => {
    const owner = profileMap.get(r.owner_id);
    return {
      ...r,
      owner_name: owner?.name ?? r.owner_name ?? 'Campus Student',
      owner_trust_score: owner?.trust_score ?? r.owner_trust_score ?? 50,
      owner_branch: owner?.branch ?? r.owner_branch ?? r.branch,
    };
  });
}

function enrichRequests(
  requests: BorrowRequest[],
  resources: Resource[],
  profiles: Profile[],
): BorrowRequest[] {
  const resMap = new Map(resources.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((p) => [p.id, p]));
  return requests.map((req) => {
    const res = resMap.get(req.resource_id);
    const borrower = profMap.get(req.borrower_id);
    const owner = profMap.get(req.owner_id);
    return {
      ...req,
      resource_title: res?.title ?? req.resource_title ?? 'Academic Resource',
      resource_category: res?.category ?? req.resource_category,
      resource_image: res?.image_url ?? req.resource_image,
      resource_sharing_type: res?.sharing_type ?? req.resource_sharing_type,
      resource_rental_price: res?.rental_price ?? req.resource_rental_price ?? 0,
      borrower_name: borrower?.name ?? req.borrower_name ?? 'Student',
      borrower_branch: borrower?.branch ?? req.borrower_branch ?? '',
      borrower_trust_score: borrower?.trust_score ?? req.borrower_trust_score ?? 50,
      owner_name: owner?.name ?? req.owner_name ?? 'Owner',
      owner_trust_score: owner?.trust_score ?? req.owner_trust_score ?? 50,
    };
  });
}

function enrichTransactions(
  txs: Transaction[],
  resources: Resource[],
  profiles: Profile[],
): Transaction[] {
  const resMap = new Map(resources.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((p) => [p.id, p]));
  return txs.map((tx) => {
    const res = resMap.get(tx.resource_id);
    const borrower = profMap.get(tx.borrower_id);
    const owner = profMap.get(tx.owner_id);
    return {
      ...tx,
      resource_title: res?.title ?? tx.resource_title ?? 'Academic Resource',
      resource_category: res?.category ?? tx.resource_category,
      borrower_name: borrower?.name ?? tx.borrower_name ?? 'Borrower',
      owner_name: owner?.name ?? tx.owner_name ?? 'Owner',
    };
  });
}

export const dataService = {
  isConfigured(): boolean {
    return true;
  },

  // ==========================
  // AUTH & PROFILES
  // ==========================
  async getCurrentSessionProfile(): Promise<Profile | null> {
    if (isSupabaseConfigured && supabase) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) return null;

      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', session.user.id)
        .single();
      if (error) return null;
      return data as Profile;
    }

    const token =
      typeof localStorage !== 'undefined' ? localStorage.getItem(AUTH_TOKEN_KEY) : null;
    if (!token) return null;
    try {
      const { profile } = await apiRequest<{ profile: Profile | null }>('/api/auth/me');
      if (!profile) localStorage.removeItem(AUTH_TOKEN_KEY);
      return profile;
    } catch {
      return null;
    }
  },

  async login(email: string, password: string): Promise<Profile> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Email and password are required.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error || !data.user) {
        throw new Error(error?.message || 'Invalid email or password.');
      }

      const { data: profile, error: profError } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      if (profError || !profile) {
        throw new Error('Signed in, but profile could not be loaded.');
      }
      return profile as Profile;
    }

    const { profile, token } = await apiRequest<{ profile: Profile; token: string }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email: cleanEmail, password }),
      },
    );
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    return profile;
  },

  async register(input: {
    name: string;
    email: string;
    password: string;
    college: string;
    branch: string;
    semester: number;
    bio?: string;
  }): Promise<{ profile: Profile | null; confirmationRequired: boolean }> {
    const errors = validateRegistrationInput(input);
    const firstError = Object.values(errors)[0];
    if (firstError) throw new Error(firstError);

    const cleanEmail = input.email.trim().toLowerCase();

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: input.password,
        options: {
          data: {
            name: input.name.trim(),
            college: input.college.trim(),
            branch: input.branch,
            semester: input.semester,
          },
        },
      });
      if (error) throw new Error(error.message);
      if (!data.session || !data.user) {
        return { profile: null, confirmationRequired: true };
      }

      if (input.bio?.trim()) {
        await supabase
          .from('profiles')
          .update({ bio: input.bio.trim() })
          .eq('id', data.user.id);
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      return { profile: (profile as Profile) ?? null, confirmationRequired: false };
    }

    const { profile, token } = await apiRequest<{ profile: Profile; token: string }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({
          name: input.name.trim(),
          email: cleanEmail,
          password: input.password,
          college: input.college.trim(),
          branch: input.branch,
          semester: input.semester,
          bio: input.bio?.trim() ?? '',
        }),
      },
    );
    localStorage.setItem(AUTH_TOKEN_KEY, token);
    return { profile, confirmationRequired: false };
  },

  async logout(): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
      return;
    }
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } finally {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  },

  async updateProfile(
    userId: string,
    updates: Pick<Profile, 'name' | 'college' | 'branch' | 'semester' | 'bio'>,
  ): Promise<Profile> {
    if (!updates.name.trim() || updates.name.trim().length < 2) {
      throw new Error('Name must be at least 2 characters.');
    }
    if (updates.semester < 1 || updates.semester > 8) {
      throw new Error('Semester must be between 1 and 8.');
    }

    const safeUpdates = {
      name: updates.name.trim(),
      college: updates.college.trim(),
      branch: updates.branch,
      semester: updates.semester,
      bio: updates.bio.trim(),
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('profiles')
        .update(safeUpdates)
        .eq('id', userId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to update profile.');
      return data as Profile;
    }

    const { profile } = await apiRequest<{ profile: Profile }>('/api/profiles/me', {
      method: 'PATCH',
      body: JSON.stringify(safeUpdates),
    });
    return profile;
  },

  // ==========================
  // RESOURCES & MARKETPLACE
  // ==========================
  async listResources(): Promise<Resource[]> {
    if (isSupabaseConfigured && supabase) {
      const [{ data: resources, error }, { data: profiles }] = await Promise.all([
        supabase.from('resources').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('id, name, trust_score, branch'),
      ]);
      if (error) throw new Error(error.message);
      return enrichResources((resources ?? []) as Resource[], (profiles ?? []) as Profile[]);
    }

    const { resources } = await apiRequest<{ resources: Resource[] }>('/api/resources');
    return resources;
  },

  async getResourceById(id: string): Promise<Resource | null> {
    if (isSupabaseConfigured && supabase) {
      const { data: resource, error } = await supabase
        .from('resources')
        .select('*')
        .eq('id', id)
        .single();
      if (error || !resource) return null;

      const { data: owner } = await supabase
        .from('profiles')
        .select('id, name, trust_score, branch')
        .eq('id', resource.owner_id)
        .single();

      return enrichResources([resource as Resource], owner ? [owner as Profile] : [])[0];
    }

    try {
      const { resource } = await apiRequest<{ resource: Resource }>(`/api/resources/${id}`);
      return resource;
    } catch {
      return null;
    }
  },

  async uploadResourceImage(file: File, userId: string): Promise<string> {
    if (!file.type.startsWith('image/')) {
      throw new Error('Please upload a valid image file (PNG, JPG, WebP, or SVG).');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('Image size must be under 2 MB.');
    }

    if (isSupabaseConfigured && supabase) {
      const ext = file.name.split('.').pop() || 'png';
      const path = `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from('resource-images').upload(path, file, {
        upsert: false,
      });
      if (error) throw new Error(`Image upload failed: ${error.message}`);
      const { data } = supabase.storage.from('resource-images').getPublicUrl(path);
      return data.publicUrl;
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file.'));
      reader.readAsDataURL(file);
    });
    const { url } = await apiRequest<{ url: string }>('/api/uploads', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
    return url;
  },

  async createResource(ownerId: string, input: ResourceInput): Promise<Resource> {
    const errors = validateResourceInput(input);
    const firstError = Object.values(errors)[0];
    if (firstError) throw new Error(firstError);

    const payload = {
      owner_id: ownerId,
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      subject: input.subject.trim(),
      branch: input.branch,
      semester: Number(input.semester),
      condition: input.condition,
      sharing_type: input.sharing_type,
      rental_price: input.sharing_type === 'Paid rental' ? Number(input.rental_price) : 0,
      availability: input.availability,
      image_url: input.image_url.trim() || CATEGORY_DEFAULT_IMAGES[input.category],
    };

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('resources')
        .insert(payload)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Could not save resource.');
      return (await this.getResourceById(data.id)) ?? (data as Resource);
    }

    const { resource } = await apiRequest<{ resource: Resource }>('/api/resources', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return resource;
  },

  async updateResource(
    resourceId: string,
    actor: Profile,
    input: ResourceInput,
  ): Promise<Resource> {
    const errors = validateResourceInput(input);
    const firstError = Object.values(errors)[0];
    if (firstError) throw new Error(firstError);

    const updates = {
      title: input.title.trim(),
      description: input.description.trim(),
      category: input.category,
      subject: input.subject.trim(),
      branch: input.branch,
      semester: Number(input.semester),
      condition: input.condition,
      sharing_type: input.sharing_type,
      rental_price: input.sharing_type === 'Paid rental' ? Number(input.rental_price) : 0,
      availability: input.availability,
      image_url: input.image_url.trim() || CATEGORY_DEFAULT_IMAGES[input.category],
    };

    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase
        .from('resources')
        .select('owner_id')
        .eq('id', resourceId)
        .single();
      if (!existing) throw new Error('Resource not found.');
      if (existing.owner_id !== actor.id && actor.role !== 'admin') {
        throw new Error('Unauthorized: Only the resource owner can edit this listing.');
      }

      const { data, error } = await supabase
        .from('resources')
        .update(updates)
        .eq('id', resourceId)
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Could not update resource.');
      return (await this.getResourceById(data.id)) ?? (data as Resource);
    }

    const { resource } = await apiRequest<{ resource: Resource }>(`/api/resources/${resourceId}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return resource;
  },

  async deleteResource(resourceId: string, actor: Profile): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      const { data: existing } = await supabase
        .from('resources')
        .select('owner_id')
        .eq('id', resourceId)
        .single();
      if (!existing) throw new Error('Resource not found.');
      if (existing.owner_id !== actor.id && actor.role !== 'admin') {
        throw new Error('Unauthorized: Only the resource owner can delete this listing.');
      }

      const { data: activeReqs } = await supabase
        .from('borrow_requests')
        .select('id')
        .eq('resource_id', resourceId)
        .in('status', ['Approved', 'Active', 'Return Requested']);
      if (activeReqs && activeReqs.length > 0) {
        throw new Error('Cannot delete a resource while a borrowing is active or awaiting return.');
      }

      const { error } = await supabase.from('resources').delete().eq('id', resourceId);
      if (error) throw new Error(error.message);
      return;
    }

    await apiRequest(`/api/resources/${resourceId}`, { method: 'DELETE' });
  },

  // ==========================
  // BORROWING WORKFLOW
  // ==========================
  async getRequestsForUser(actor: Profile): Promise<BorrowRequest[]> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase
        .from('borrow_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (actor.role !== 'admin') {
        query = query.or(`borrower_id.eq.${actor.id},owner_id.eq.${actor.id}`);
      }

      const [{ data: requests, error }, { data: resources }, { data: profiles }] = await Promise.all([
        query,
        supabase.from('resources').select('*'),
        supabase.from('profiles').select('id, name, branch, trust_score'),
      ]);
      if (error) throw new Error(error.message);
      return enrichRequests(
        (requests ?? []) as BorrowRequest[],
        (resources ?? []) as Resource[],
        (profiles ?? []) as Profile[],
      );
    }

    const { requests } = await apiRequest<{ requests: BorrowRequest[] }>('/api/requests');
    return requests;
  },

  async getTransactionsForUser(actor: Profile): Promise<Transaction[]> {
    if (isSupabaseConfigured && supabase) {
      let query = supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false });
      if (actor.role !== 'admin') {
        query = query.or(`borrower_id.eq.${actor.id},owner_id.eq.${actor.id}`);
      }

      const [{ data: txs, error }, { data: resources }, { data: profiles }] = await Promise.all([
        query,
        supabase.from('resources').select('id, title, category'),
        supabase.from('profiles').select('id, name'),
      ]);
      if (error) throw new Error(error.message);
      return enrichTransactions(
        (txs ?? []) as Transaction[],
        (resources ?? []) as Resource[],
        (profiles ?? []) as Profile[],
      );
    }

    const { transactions } = await apiRequest<{ transactions: Transaction[] }>('/api/transactions');
    return transactions;
  },

  async createBorrowRequest(params: {
    resourceId: string;
    borrower: Profile;
    message: string;
    requestedDueDate: string | null;
  }): Promise<BorrowRequest> {
    const { resourceId, borrower, message, requestedDueDate } = params;

    if (isSupabaseConfigured && supabase) {
      const resource = await this.getResourceById(resourceId);
      if (!resource) throw new Error('Resource not found.');
      if (resource.owner_id === borrower.id) {
        throw new Error('You cannot borrow your own resource.');
      }
      if (resource.availability !== 'Available') {
        throw new Error('This resource is currently not available for borrowing.');
      }

      const { data: existing } = await supabase
        .from('borrow_requests')
        .select('id, status')
        .eq('resource_id', resourceId)
        .eq('borrower_id', borrower.id)
        .in('status', ['Pending', 'Approved', 'Active', 'Return Requested']);

      if (existing && existing.length > 0) {
        throw new Error('You already have an active or pending request for this resource.');
      }

      const { data, error } = await supabase
        .from('borrow_requests')
        .insert({
          resource_id: resourceId,
          borrower_id: borrower.id,
          owner_id: resource.owner_id,
          status: 'Pending',
          message: message.trim(),
          requested_due_date: requestedDueDate || null,
        })
        .select('*')
        .single();
      if (error || !data) {
        throw new Error(error?.message || 'Could not submit borrow request.');
      }
      return data as BorrowRequest;
    }

    const { request } = await apiRequest<{ request: BorrowRequest }>('/api/requests', {
      method: 'POST',
      body: JSON.stringify({
        resource_id: resourceId,
        message: message.trim(),
        requested_due_date: requestedDueDate || null,
      }),
    });
    return request;
  },

  async approveBorrowRequest(
    requestId: string,
    _actor: Profile,
    ownerNote = '',
  ): Promise<BorrowRequest> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('approve_borrow_request', {
        p_request_id: requestId,
        p_owner_note: ownerNote,
      });
      if (error) throw new Error(error.message);
      return data as BorrowRequest;
    }

    const { request } = await apiRequest<{ request: BorrowRequest }>(
      `/api/requests/${requestId}/approve`,
      {
        method: 'POST',
        body: JSON.stringify({ owner_note: ownerNote }),
      },
    );
    return request;
  },

  async rejectBorrowRequest(
    requestId: string,
    _actor: Profile,
    ownerNote = '',
  ): Promise<BorrowRequest> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('reject_borrow_request', {
        p_request_id: requestId,
        p_owner_note: ownerNote,
      });
      if (error) throw new Error(error.message);
      return data as BorrowRequest;
    }

    const { request } = await apiRequest<{ request: BorrowRequest }>(
      `/api/requests/${requestId}/reject`,
      {
        method: 'POST',
        body: JSON.stringify({ owner_note: ownerNote }),
      },
    );
    return request;
  },

  async cancelBorrowRequest(requestId: string, _actor: Profile): Promise<BorrowRequest> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('cancel_borrow_request', {
        p_request_id: requestId,
      });
      if (error) throw new Error(error.message);
      return data as BorrowRequest;
    }

    const { request } = await apiRequest<{ request: BorrowRequest }>(
      `/api/requests/${requestId}/cancel`,
      { method: 'POST', body: '{}' },
    );
    return request;
  },

  async requestReturn(requestId: string, _actor: Profile): Promise<BorrowRequest> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('request_resource_return', {
        p_request_id: requestId,
      });
      if (error) throw new Error(error.message);
      return data as BorrowRequest;
    }

    const { request } = await apiRequest<{ request: BorrowRequest }>(
      `/api/requests/${requestId}/request-return`,
      { method: 'POST', body: '{}' },
    );
    return request;
  },

  async confirmReturn(requestId: string, _actor: Profile): Promise<BorrowRequest> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.rpc('confirm_resource_return', {
        p_request_id: requestId,
      });
      if (error) throw new Error(error.message);
      return data as BorrowRequest;
    }

    const { request } = await apiRequest<{ request: BorrowRequest }>(
      `/api/requests/${requestId}/confirm-return`,
      { method: 'POST', body: '{}' },
    );
    return request;
  },

  // ==========================
  // TRUST LOGS & NOTIFICATIONS
  // ==========================
  async getTrustLogsForUser(userId: string): Promise<TrustLog[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('trust_logs')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as TrustLog[];
    }

    const { logs } = await apiRequest<{ logs: TrustLog[] }>('/api/trust-logs');
    return logs;
  },

  async getNotificationsForUser(userId: string): Promise<AppNotification[]> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw new Error(error.message);
      return (data ?? []) as AppNotification[];
    }

    const { notifications } = await apiRequest<{ notifications: AppNotification[] }>(
      '/api/notifications',
    );
    return notifications;
  },

  async markNotificationRead(notificationId: string, userId: string): Promise<void> {
    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('notifications')
        .update({ is_read: true })
        .eq('id', notificationId)
        .eq('user_id', userId);
      return;
    }

    await apiRequest(`/api/notifications/${notificationId}/read`, { method: 'POST' });
  },

  // ==========================
  // REPORTS
  // ==========================
  async submitReport(params: {
    resourceId: string;
    reporterId: string;
    reason: string;
    details: string;
  }): Promise<ResourceReport> {
    if (!params.reason.trim() || params.reason.trim().length < 3) {
      throw new Error('Please provide a reason for reporting this listing.');
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from('reports')
        .insert({
          resource_id: params.resourceId,
          reporter_id: params.reporterId,
          reason: params.reason.trim(),
          details: params.details.trim(),
        })
        .select('*')
        .single();
      if (error || !data) throw new Error(error?.message || 'Failed to submit report.');
      return data as ResourceReport;
    }

    const { report } = await apiRequest<{ report: ResourceReport }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        resource_id: params.resourceId,
        reason: params.reason.trim(),
        details: params.details.trim(),
      }),
    });
    return report;
  },

  // ==========================
  // COMMUNITY IMPACT & ADMIN ANALYTICS
  // ==========================
  async getPublicImpactSnapshot(): Promise<{
    resources: Resource[];
    completedTransactionsCount: number;
    activeBorrowingsCount: number;
    totalRequestsCount: number;
    completedTransactions: Transaction[];
    registeredUsersCount: number;
  }> {
    if (isSupabaseConfigured && supabase) {
      const [{ data: resources }, { count: userCount }, { data: txs }, { count: reqCount }] =
        await Promise.all([
          supabase.from('resources').select('*'),
          supabase.from('profiles').select('*', { count: 'exact', head: true }),
          supabase.from('transactions').select('*'),
          supabase.from('borrow_requests').select('*', { count: 'exact', head: true }),
        ]);

      const txList = (txs ?? []) as Transaction[];
      return {
        resources: (resources ?? []) as Resource[],
        completedTransactionsCount: txList.filter((t) => t.status === 'Completed').length,
        activeBorrowingsCount: txList.filter(
          (t) => t.status === 'Active' || t.status === 'Return Requested',
        ).length,
        totalRequestsCount: reqCount ?? 0,
        completedTransactions: txList.filter((t) => t.status === 'Completed'),
        registeredUsersCount: userCount ?? 0,
      };
    }

    return apiRequest('/api/impact');
  },

  async getAdminAnalytics(actor: Profile): Promise<{
    profiles: Profile[];
    resources: Resource[];
    requests: BorrowRequest[];
    transactions: Transaction[];
    reports: ResourceReport[];
  }> {
    if (actor.role !== 'admin') {
      throw new Error('Forbidden: Admin privileges are required to access platform analytics.');
    }

    if (isSupabaseConfigured && supabase) {
      const [
        { data: profiles },
        { data: resources },
        { data: requests },
        { data: transactions },
        { data: reports },
      ] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('resources').select('*').order('created_at', { ascending: false }),
        supabase.from('borrow_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('transactions').select('*').order('created_at', { ascending: false }),
        supabase.from('reports').select('*').order('created_at', { ascending: false }),
      ]);

      const profList = (profiles ?? []) as Profile[];
      const resList = enrichResources((resources ?? []) as Resource[], profList);
      const resMap = new Map(resList.map((r) => [r.id, r]));
      const profMap = new Map(profList.map((p) => [p.id, p]));

      return {
        profiles: profList,
        resources: resList,
        requests: enrichRequests((requests ?? []) as BorrowRequest[], resList, profList),
        transactions: enrichTransactions((transactions ?? []) as Transaction[], resList, profList),
        reports: ((reports ?? []) as ResourceReport[]).map((rep) => ({
          ...rep,
          resource_title: resMap.get(rep.resource_id)?.title ?? 'Unknown Resource',
          reporter_name: profMap.get(rep.reporter_id)?.name ?? 'Student',
        })),
      };
    }

    return apiRequest('/api/admin/analytics');
  },

  async updateReportStatus(
    reportId: string,
    status: ResourceReport['status'],
    actor: Profile,
  ): Promise<void> {
    if (actor.role !== 'admin') {
      throw new Error('Forbidden: Only administrators can update report status.');
    }

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase
        .from('reports')
        .update({ status })
        .eq('id', reportId);
      if (error) throw new Error(error.message);
      return;
    }

    await apiRequest(`/api/admin/reports/${reportId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
};

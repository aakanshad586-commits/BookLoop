import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  Repeat,
  Shield,
  Users,
} from 'lucide-react';
import { RESOURCE_CATEGORIES } from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import type {
  BorrowRequest,
  Profile,
  Resource,
  ResourceReport,
  Transaction,
} from '../types';

export function AdminPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [data, setData] = useState<{
    profiles: Profile[];
    resources: Resource[];
    requests: BorrowRequest[];
    transactions: Transaction[];
    reports: ResourceReport[];
  } | null>(null);

  const loadAnalytics = useCallback(async () => {
    if (!user || user.role !== 'admin') {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await dataService.getAdminAnalytics(user);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin analytics.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-700 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">403 — Admin Access Required</h1>
        <p className="text-sm text-slate-600">
          This dashboard is restricted to authorized campus administrators and enforced in both the
          data service and Supabase Row Level Security policies.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading campus platform analytics...
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12">
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error || 'Analytics data unavailable.'}
        </div>
      </div>
    );
  }

  const availableCount = data.resources.filter((r) => r.availability === 'Available').length;
  const activeBorrowingsCount = data.requests.filter(
    (r) => r.status === 'Active' || r.status === 'Return Requested',
  ).length;
  const pendingRequestsCount = data.requests.filter((r) => r.status === 'Pending').length;
  const completedTxCount = data.transactions.filter((t) => t.status === 'Completed').length;

  // 1. Popular Categories Chart
  const categoryData = RESOURCE_CATEGORIES.map((category) => ({
    category: category.replace(' and study materials', '').replace(' academic resources', ''),
    resources: data.resources.filter((r) => r.category === category).length,
  })).filter((c) => c.resources > 0);

  // 2. Most Requested Resources Chart
  const reqCountByResource = new Map<string, { title: string; requests: number }>();
  for (const req of data.requests) {
    const existing = reqCountByResource.get(req.resource_id);
    if (existing) {
      existing.requests += 1;
    } else {
      reqCountByResource.set(req.resource_id, {
        title: (req.resource_title ?? 'Resource').slice(0, 26),
        requests: 1,
      });
    }
  }
  const mostRequestedData = Array.from(reqCountByResource.values())
    .sort((a, b) => b.requests - a.requests)
    .slice(0, 6);

  // 3. Resource Demand Trends (grouped by date from actual borrow_requests)
  const trendMap = new Map<string, number>();
  for (const req of data.requests) {
    const day = req.created_at.slice(0, 10);
    trendMap.set(day, (trendMap.get(day) ?? 0) + 1);
  }
  const demandTrendsData = Array.from(trendMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, requests]) => ({ date, requests }));

  const [reportFeedback, setReportFeedback] = useState('');

  const handleReportStatus = async (
    reportId: string,
    status: ResourceReport['status'],
  ) => {
    setReportFeedback('');
    try {
      await dataService.updateReportStatus(reportId, status, user);
      setReportFeedback(`Report marked ${status}.`);
      await loadAnalytics();
    } catch (err) {
      setReportFeedback(err instanceof Error ? err.message : 'Unable to update report status.');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full mb-2">
            <Shield className="w-3.5 h-3.5" aria-hidden="true" />
            Authorized Admin Console
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Admin Analytics &amp; Oversight</h1>
          <p className="text-slate-600 mt-1">
            Campus-wide usage metrics, request trends, and listing moderation queue.
          </p>
        </div>
      </div>

      {/* 6 Required KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Registered Users', value: data.profiles.length, icon: Users },
          { label: 'Listed Resources', value: data.resources.length, icon: BookOpen },
          { label: 'Available Resources', value: availableCount, icon: CheckCircle2 },
          { label: 'Active Borrowings', value: activeBorrowingsCount, icon: Repeat },
          { label: 'Pending Requests', value: pendingRequestsCount, icon: Clock },
          { label: 'Completed Txns', value: completedTxCount, icon: CheckCircle2 },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5"
          >
            <div className="flex items-center justify-between text-slate-500 text-xs font-semibold">
              <span>{kpi.label}</span>
              <kpi.icon className="w-4 h-4 text-blue-700" aria-hidden="true" />
            </div>
            <p className="text-2xl font-extrabold text-slate-900 mt-2">{kpi.value}</p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">Popular Resource Categories</h2>
          <p className="text-xs text-slate-500 mb-5">Count of campus listings by category.</p>
          <div
            role="region"
            aria-label="Bar chart of popular resource categories"
            className="h-72 w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryData} margin={{ top: 10, right: 16, left: 0, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="resources" name="Listings" fill="#1D4ED8" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="sr-only">
            {categoryData.map((c) => (
              <li key={c.category}>
                {c.category}: {c.resources} listings
              </li>
            ))}
          </ul>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">Most Requested Resources</h2>
          <p className="text-xs text-slate-500 mb-5">
            Top campus items ranked by borrow request count.
          </p>
          <div
            role="region"
            aria-label="Bar chart of most requested resources"
            className="h-72 w-full"
          >
            {mostRequestedData.length === 0 ? (
              <p className="text-sm text-slate-500 py-16 text-center">No borrow requests yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={mostRequestedData}
                  layout="vertical"
                  margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="title" width={150} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="requests" name="Requests" fill="#0D9488" radius={[0, 8, 8, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <ul className="sr-only">
            {mostRequestedData.map((r) => (
              <li key={r.title}>
                {r.title}: {r.requests} requests
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Resource Demand Trends */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-lg font-bold text-slate-900 mb-1">Resource Demand Trends</h2>
        <p className="text-xs text-slate-500 mb-5">
          Borrowing request volume over time derived from actual request timestamps.
        </p>
        <div className="h-64 w-full">
          {demandTrendsData.length === 0 ? (
            <p className="text-sm text-slate-500 py-16 text-center">No request trend data yet.</p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={demandTrendsData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="requests"
                  name="Borrow Requests"
                  stroke="#0F2942"
                  fill="#93C5FD"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {/* Moderation Reports */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle className="w-5 h-5 text-amber-600" aria-hidden="true" />
          <h2 className="text-lg font-bold text-slate-900">Listing Reports Queue</h2>
        </div>

        {reportFeedback && (
          <p
            role="status"
            className="mb-3 px-3 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-medium"
          >
            {reportFeedback}
          </p>
        )}

        {data.reports.length === 0 ? (
          <p className="text-sm text-slate-500 py-4">
            No listing reports submitted. Reported items appear here for admin review.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
                  <th className="py-3 px-4">Resource</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.reports.map((rep) => (
                  <tr key={rep.id}>
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {rep.resource_title ?? rep.resource_id}
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      <div>{rep.reason}</div>
                      {rep.details && <div className="text-xs text-slate-500">{rep.details}</div>}
                    </td>
                    <td className="py-3 px-4 font-semibold">{rep.status}</td>
                    <td className="py-3 px-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReportStatus(rep.id, 'Resolved')}
                        className="px-3 py-1 rounded-lg bg-teal-600 text-white text-xs font-semibold"
                      >
                        Resolve
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReportStatus(rep.id, 'Dismissed')}
                        className="px-3 py-1 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold"
                      >
                        Dismiss
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

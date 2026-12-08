import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock,
  PlusCircle,
  Repeat,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import { getRecommendedResources } from '../lib/matching';
import type { BorrowRequest, RecommendedResource, Resource, Transaction } from '../types';
import { ResourceCard } from '../components/ResourceCard';
import { AvailabilityBadge, RequestStatusBadge } from '../components/StatusBadge';

export function DashboardPage() {
  const { user, notifications, markNotificationRead } = useAuth();
  const [myResources, setMyResources] = useState<Resource[]>([]);
  const [requests, setRequests] = useState<BorrowRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [recommended, setRecommended] = useState<RecommendedResource[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    async function load() {
      if (!user) return;
      setLoading(true);
      try {
        const [allResources, userRequests, userTxs] = await Promise.all([
          dataService.listResources(),
          dataService.getRequestsForUser(user),
          dataService.getTransactionsForUser(user),
        ]);
        if (!active) return;

        setMyResources(allResources.filter((r) => r.owner_id === user.id));
        setRequests(userRequests);
        setTransactions(userTxs);
        setRecommended(
          getRecommendedResources(
            allResources,
            { branch: user.branch, semester: user.semester },
            user,
            user.id,
            3,
          ),
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) return null;

  const pendingCount = requests.filter((r) => r.status === 'Pending').length;
  const activeBorrowingsCount = requests.filter(
    (r) => r.status === 'Active' || r.status === 'Return Requested' || r.status === 'Approved',
  ).length;
  const completedCount = transactions.filter((t) => t.status === 'Completed').length;

  const stats = [
    {
      label: 'My Listed Resources',
      value: myResources.length,
      icon: BookOpen,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Pending Requests',
      value: pendingCount,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-700',
    },
    {
      label: 'Active Borrowings',
      value: activeBorrowingsCount,
      icon: Repeat,
      tone: 'bg-indigo-50 text-indigo-700',
    },
    {
      label: 'Completed Transactions',
      value: completedCount,
      icon: CheckCircle2,
      tone: 'bg-teal-50 text-teal-700',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Welcome back, {user.name}</h1>
          <p className="text-slate-600 mt-1">
            {user.branch} • Semester {user.semester} • Verified Trust Score:{' '}
            <span className="font-bold text-teal-700">{user.trust_score} pts</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            to="/resources/new"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold transition-colors"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            Add Resource
          </Link>
          <Link
            to="/requests"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-semibold transition-colors"
          >
            <Repeat className="w-4 h-4" aria-hidden="true" />
            Manage Requests
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((item) => (
          <div
            key={item.label}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center justify-between"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {item.label}
              </p>
              <p className="text-3xl font-extrabold text-slate-900 mt-1">
                {loading ? '—' : item.value}
              </p>
            </div>
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.tone}`}>
              <item.icon className="w-6 h-6" aria-hidden="true" />
            </div>
          </div>
        ))}
      </div>

      {/* Recommended Resources */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-teal-600" aria-hidden="true" />
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                Recommended For Your Profile
              </h2>
              <p className="text-xs text-slate-500">
                Computed via BookLoop&apos;s Weighted Intelligent Matching Algorithm ({user.branch}
                , Semester {user.semester}).
              </p>
            </div>
          </div>
          <Link
            to="/recommendations"
            className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700 hover:underline"
          >
            Customize matching criteria
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            Calculating smart resource matches...
          </div>
        ) : recommended.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            No recommendations available yet. Browse the{' '}
            <Link to="/marketplace" className="text-blue-700 font-semibold underline">
              Marketplace
            </Link>
            .
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {recommended.map((rec) => (
              <ResourceCard
                key={rec.resource.id}
                resource={rec.resource}
                matchPercentage={rec.score}
                matchExplanation={rec.explanation}
              />
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity & My Listings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Recent Borrowing Activity */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-slate-900">Recent Borrowing Activity</h2>
            <Link to="/requests" className="text-xs font-semibold text-blue-700 hover:underline">
              View all →
            </Link>
          </div>

          {requests.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              No borrowing requests yet. Explore the marketplace to borrow a textbook or kit!
            </p>
          ) : (
            <div className="space-y-3">
              {requests.slice(0, 5).map((req) => {
                const isOwner = req.owner_id === user.id;
                return (
                  <div
                    key={req.id}
                    className="p-3.5 rounded-xl border border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{req.resource_title}</p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {isOwner
                          ? `Incoming request from ${req.borrower_name}`
                          : `Requested from ${req.owner_name}`}{' '}
                        • {new Date(req.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <RequestStatusBadge status={req.status} />
                      <Link
                        to="/requests"
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Manage
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Notifications + My Resources */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <Bell className="w-4 h-4 text-blue-700" aria-hidden="true" />
              <h2 className="text-lg font-bold text-slate-900">Notifications</h2>
            </div>

            {notifications.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No notifications right now.</p>
            ) : (
              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {notifications.slice(0, 5).map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => void markNotificationRead(n.id)}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                      n.is_read
                        ? 'bg-slate-50 border-slate-100 text-slate-600'
                        : 'bg-blue-50/70 border-blue-200 text-slate-900'
                    }`}
                  >
                    <p className="font-bold">{n.title}</p>
                    <p className="mt-0.5">{n.message}</p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <h2 className="text-lg font-bold text-slate-900">My Listed Resources</h2>
              </div>
              <Link
                to="/resources/new"
                className="text-xs font-semibold text-blue-700 hover:underline"
              >
                + Add New
              </Link>
            </div>

            {myResources.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                You haven&apos;t listed any resources yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {myResources.map((res) => (
                  <div
                    key={res.id}
                    className="p-3 rounded-xl border border-slate-100 bg-slate-50 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{res.title}</p>
                      <p className="text-xs text-slate-500">{res.category}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <AvailabilityBadge status={res.availability} />
                      <Link
                        to={`/resources/${res.id}`}
                        className="text-xs font-semibold text-blue-700 hover:underline"
                      >
                        Open
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

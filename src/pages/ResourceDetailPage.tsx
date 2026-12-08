import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Edit3,
  Flag,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import { scoreResourceMatch } from '../lib/matching';
import type { BorrowRequest, Resource } from '../types';
import { AvailabilityBadge, SharingTypeBadge } from '../components/StatusBadge';

export function ResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user, refreshNotifications } = useAuth();
  const navigate = useNavigate();

  const [resource, setResource] = useState<Resource | null>(null);
  const [userRequests, setUserRequests] = useState<BorrowRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [message, setMessage] = useState('');
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });

  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  const [showReport, setShowReport] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [reportStatusMsg, setReportStatusMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      if (!id) return;
      setLoading(true);
      try {
        const res = await dataService.getResourceById(id);
        if (!active) return;
        setResource(res);
        if (user) {
          const reqs = await dataService.getRequestsForUser(user);
          if (active) setUserRequests(reqs);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id, user]);

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-slate-500">
        Loading resource details...
      </div>
    );
  }

  if (!resource) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Resource Not Found</h1>
        <p className="text-slate-600">This listing may have been removed by its owner.</p>
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2942] text-white text-sm font-semibold"
        >
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const isOwner = user?.id === resource.owner_id;
  const existingActiveRequest = user
    ? userRequests.find(
        (req) =>
          req.resource_id === resource.id &&
          req.borrower_id === user.id &&
          ['Pending', 'Approved', 'Active', 'Return Requested'].includes(req.status),
      )
    : undefined;

  const matchInfo = user ? scoreResourceMatch(resource, {}, user) : null;

  const handleBorrowSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setActionError('');
    setActionSuccess('');
    setSubmitting(true);
    try {
      const created = await dataService.createBorrowRequest({
        resourceId: resource.id,
        borrower: user,
        message: message || `Requesting to borrow "${resource.title}".`,
        requestedDueDate: dueDate || null,
      });
      setUserRequests((prev) => [created, ...prev]);
      setActionSuccess(
        'Borrow request submitted! The resource owner has been notified and can approve or reject it.',
      );
      setMessage('');
      await refreshNotifications();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to submit borrow request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!user) return;
    setActionError('');
    try {
      await dataService.deleteResource(resource.id, user);
      navigate('/marketplace');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete resource.');
    }
  };

  const handleReportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setActionError('');
    try {
      await dataService.submitReport({
        resourceId: resource.id,
        reporterId: user.id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportStatusMsg('Report submitted for admin review. Thank you for keeping BookLoop safe.');
      setShowReport(false);
      setReportReason('');
      setReportDetails('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not submit report.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <Link
        to="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        Back to Marketplace
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Details Column */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="relative h-64 sm:h-72 bg-slate-100">
            <img
              src={resource.image_url}
              alt={resource.title}
              width={600}
              height={260}
              decoding="async"
              className="w-full h-full object-cover"
            />
            <div className="absolute top-4 left-4 flex gap-2">
              <AvailabilityBadge status={resource.availability} />
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 px-2.5 py-1 rounded-md">
                  {resource.category}
                </span>
                <SharingTypeBadge type={resource.sharing_type} price={resource.rental_price} />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{resource.title}</h1>
            </div>

            {matchInfo && !isOwner && (
              <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-bold text-teal-900">
                    {matchInfo.score}% Intelligent Profile Match
                  </p>
                  <p className="text-teal-800 mt-0.5">{matchInfo.explanation}</p>
                </div>
              </div>
            )}

            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2">
                Description
              </h2>
              <p className="text-slate-700 leading-relaxed">{resource.description}</p>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Subject</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{resource.subject}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Branch</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{resource.branch}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Semester</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">Semester {resource.semester}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Condition</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">{resource.condition}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Listed By</dt>
                <dd className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
                  {resource.owner_name}
                  <span className="inline-flex items-center gap-0.5 text-xs text-teal-700">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {resource.owner_trust_score ?? 50}
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Listed Date</dt>
                <dd className="font-semibold text-slate-900 mt-0.5">
                  {new Date(resource.created_at).toLocaleDateString()}
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right Action Column */}
        <div className="lg:col-span-5 space-y-5">
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              {isOwner ? 'Manage Your Listing' : 'Request to Borrow'}
            </h2>

            {actionError && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{actionError}</span>
              </div>
            )}

            {actionSuccess && (
              <div
                role="status"
                className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-sm space-y-2"
              >
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" />
                  <span>{actionSuccess}</span>
                </div>
                <Link
                  to="/requests"
                  className="inline-block text-xs font-bold text-teal-800 underline"
                >
                  Track request in Borrowing Requests →
                </Link>
              </div>
            )}

            {reportStatusMsg && (
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-sm">
                {reportStatusMsg}
              </div>
            )}

            {isOwner ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  You are the owner of this listing. Students cannot borrow their own resources.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Link
                    to={`/resources/${resource.id}/edit`}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold"
                  >
                    <Edit3 className="w-4 h-4" aria-hidden="true" />
                    Edit Resource
                  </Link>
                  {!confirmDelete ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-sm font-semibold"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      Delete Listing
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDelete()}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="px-3 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-sm font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : !user ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">
                  Sign in with a student account to request this resource.
                </p>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold"
                >
                  Login to Request
                </Link>
              </div>
            ) : existingActiveRequest ? (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 space-y-2">
                <p className="text-sm font-bold text-blue-900">
                  Request Status: {existingActiveRequest.status}
                </p>
                <p className="text-xs text-blue-800">
                  You already have an open request or active borrowing for this resource. Duplicate
                  active requests are prevented automatically.
                </p>
                <Link
                  to="/requests"
                  className="inline-block text-xs font-bold text-blue-800 underline"
                >
                  Open Borrowing Requests →
                </Link>
              </div>
            ) : resource.availability !== 'Available' ? (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                This resource is currently marked <strong>{resource.availability}</strong> and
                cannot accept new borrow requests right now.
              </div>
            ) : (
              <form onSubmit={handleBorrowSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="borrow-due-date"
                    className="block text-sm font-semibold text-slate-700 mb-1"
                  >
                    Requested Return Date
                  </label>
                  <div className="relative">
                    <Calendar
                      className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="borrow-due-date"
                      type="date"
                      value={dueDate}
                      onChange={(e) => setDueDate(e.target.value)}
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="borrow-message"
                    className="block text-sm font-semibold text-slate-700 mb-1"
                  >
                    Message to Owner
                  </label>
                  <textarea
                    id="borrow-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Briefly explain when and how you need this resource (e.g., exam prep, lab practical)..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-semibold text-sm transition-colors"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  {submitting ? 'Submitting Request...' : 'Request to Borrow'}
                </button>
              </form>
            )}
          </section>

          {/* Report Listing */}
          {user && !isOwner && (
            <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
              {!showReport ? (
                <button
                  type="button"
                  onClick={() => setShowReport(true)}
                  className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-rose-700"
                >
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                  Report inaccurate or inappropriate listing
                </button>
              ) : (
                <form onSubmit={handleReportSubmit} className="space-y-3">
                  <p className="text-sm font-bold text-slate-900">Report Listing</p>
                  <input
                    type="text"
                    required
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    placeholder="Reason (e.g., Misleading condition, unavailable item)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <textarea
                    rows={2}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Additional details for campus admin..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm"
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
                    >
                      Submit Report
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowReport(false)}
                      className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

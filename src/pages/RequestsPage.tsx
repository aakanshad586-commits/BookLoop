import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  History,
  Inbox,
  PackageCheck,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import { REQUEST_STATUSES } from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import type { BorrowRequest, BorrowRequestStatus, Transaction } from '../types';
import { RequestStatusBadge } from '../components/StatusBadge';

type ActiveTab = 'incoming' | 'outgoing' | 'transactions';

export function RequestsPage() {
  const { user, refreshUser, refreshNotifications } = useAuth();
  const [requests, setRequests] = useState<BorrowRequest[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [tab, setTab] = useState<ActiveTab>('incoming');
  const [statusFilter, setStatusFilter] = useState<BorrowRequestStatus | 'All'>('All');
  const [ownerNotes, setOwnerNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const loadData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [reqs, txs] = await Promise.all([
        dataService.getRequestsForUser(user),
        dataService.getTransactionsForUser(user),
      ]);
      setRequests(reqs);
      setTransactions(txs);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load borrowing requests.',
      });
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (!user) return null;

  const incomingRequests = requests.filter((r) => r.owner_id === user.id);
  const outgoingRequests = requests.filter((r) => r.borrower_id === user.id);

  const filteredIncoming =
    statusFilter === 'All'
      ? incomingRequests
      : incomingRequests.filter((r) => r.status === statusFilter);
  const filteredOutgoing =
    statusFilter === 'All'
      ? outgoingRequests
      : outgoingRequests.filter((r) => r.status === statusFilter);

  const pendingIncomingCount = incomingRequests.filter(
    (r) => r.status === 'Pending' || r.status === 'Return Requested',
  ).length;

  const handleAction = async (
    requestId: string,
    action: () => Promise<BorrowRequest>,
    successMsg: string,
  ) => {
    setBusyId(requestId);
    setFeedback(null);
    try {
      await action();
      await loadData();
      await refreshUser();
      await refreshNotifications();
      setFeedback({ type: 'success', text: successMsg });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Operation failed.',
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Borrowing &amp; Request Management</h1>
          <p className="text-slate-600 mt-1">
            Review incoming requests as an owner, track your borrowed items, and verify returns.
          </p>
        </div>
        <Link
          to="/marketplace"
          className="px-4 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold"
        >
          Browse Marketplace
        </Link>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`p-4 rounded-xl border text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-teal-700" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-rose-700" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Tabs + Status Filter */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('incoming')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'incoming'
                ? 'bg-[#0F2942] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Inbox className="w-4 h-4" aria-hidden="true" />
            Incoming Owner Requests ({incomingRequests.length})
            {pendingIncomingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-teal-500 text-[#0F2942] text-xs font-bold">
                {pendingIncomingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('outgoing')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'outgoing'
                ? 'bg-[#0F2942] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            My Borrow Requests ({outgoingRequests.length})
          </button>

          <button
            type="button"
            onClick={() => setTab('transactions')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
              tab === 'transactions'
                ? 'bg-[#0F2942] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <History className="w-4 h-4" aria-hidden="true" />
            Transaction History ({transactions.length})
          </button>
        </div>

        {tab !== 'transactions' && (
          <div className="flex items-center gap-2">
            <label htmlFor="req-status-filter" className="text-xs font-semibold text-slate-600">
              Status:
            </label>
            <select
              id="req-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as BorrowRequestStatus | 'All')}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="All">All Statuses</option>
              {REQUEST_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Loading requests and transactions...
        </div>
      ) : tab === 'incoming' ? (
        filteredIncoming.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
            <p className="text-lg font-bold text-slate-900">No incoming requests</p>
            <p className="text-sm text-slate-600">
              When fellow students request to borrow your listed resources, they will appear here
              for approval.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredIncoming.map((req) => (
              <article
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <RequestStatusBadge status={req.status} />
                    <span className="text-xs text-slate-500">
                      Requested {new Date(req.created_at).toLocaleDateString()}
                    </span>
                    {req.requested_due_date && (
                      <span className="text-xs font-medium text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
                        Target Return: {req.requested_due_date}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    <Link to={`/resources/${req.resource_id}`} className="hover:underline">
                      {req.resource_title}
                    </Link>
                  </h2>
                  <p className="text-sm text-slate-700">
                    Borrower: <strong>{req.borrower_name}</strong> ({req.borrower_branch}) •{' '}
                    <span className="inline-flex items-center gap-1 text-teal-700 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Trust {req.borrower_trust_score ?? 50}
                    </span>
                  </p>
                  {req.message && (
                    <p className="text-sm text-slate-600 bg-slate-50 rounded-xl p-3 border border-slate-100">
                      &ldquo;{req.message}&rdquo;
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                  {req.status === 'Pending' && (
                    <>
                      <input
                        type="text"
                        value={ownerNotes[req.id] ?? ''}
                        onChange={(e) =>
                          setOwnerNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Optional pickup note..."
                        aria-label="Optional pickup note"
                        className="px-3 py-2 rounded-xl border border-slate-300 text-xs w-full sm:w-56"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() =>
                            void handleAction(
                              req.id,
                              () =>
                                dataService.approveBorrowRequest(
                                  req.id,
                                  user,
                                  ownerNotes[req.id] ?? '',
                                ),
                              `Approved "${req.resource_title}". Borrowing is now Active and availability updated to Borrowed.`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold"
                        >
                          <Check className="w-4 h-4" />
                          Approve Request
                        </button>
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() =>
                            void handleAction(
                              req.id,
                              () =>
                                dataService.rejectBorrowRequest(
                                  req.id,
                                  user,
                                  ownerNotes[req.id] ?? '',
                                ),
                              `Rejected request for "${req.resource_title}".`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-sm font-semibold"
                        >
                          <X className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    </>
                  )}

                  {req.status === 'Approved' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        void handleAction(
                          req.id,
                          () => dataService.activateBorrowRequest(req.id, user),
                          `Marked "${req.resource_title}" as Active borrowing.`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
                    >
                      <Check className="w-4 h-4" />
                      Confirm Pickup (Mark Active)
                    </button>
                  )}

                  {req.status === 'Return Requested' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        void handleAction(
                          req.id,
                          () => dataService.confirmReturn(req.id, user),
                          `Return confirmed for "${req.resource_title}"! Transaction completed, availability restored, and verified trust points awarded.`,
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold"
                    >
                      <PackageCheck className="w-4 h-4" />
                      Confirm Return Received
                    </button>
                  )}

                  {req.status === 'Active' && (
                    <span className="text-xs text-blue-800 bg-blue-50 px-3 py-1.5 rounded-lg font-medium">
                      Currently borrowed — waiting for borrower to initiate return.
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      ) : tab === 'outgoing' ? (
        filteredOutgoing.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <p className="text-lg font-bold text-slate-900">No outgoing borrow requests</p>
            <p className="text-sm text-slate-600">
              Browse the campus marketplace to find textbooks, calculators, or project kits to
              borrow.
            </p>
            <Link
              to="/marketplace"
              className="inline-block px-5 py-2.5 rounded-xl bg-[#0F2942] text-white text-sm font-semibold"
            >
              Explore Marketplace
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOutgoing.map((req) => (
              <article
                key={req.id}
                className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <RequestStatusBadge status={req.status} />
                    <span className="text-xs text-slate-500">
                      Requested {new Date(req.created_at).toLocaleDateString()}
                    </span>
                    {req.requested_due_date && (
                      <span className="text-xs font-medium text-blue-800 bg-blue-50 px-2 py-0.5 rounded">
                        Due Date: {req.requested_due_date}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg font-bold text-slate-900">
                    <Link to={`/resources/${req.resource_id}`} className="hover:underline">
                      {req.resource_title}
                    </Link>
                  </h2>
                  <p className="text-sm text-slate-700">
                    Owner: <strong>{req.owner_name}</strong> •{' '}
                    <span className="inline-flex items-center gap-1 text-teal-700 font-semibold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Trust {req.owner_trust_score ?? 50}
                    </span>
                  </p>
                  {req.owner_note && (
                    <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                      <strong>Owner note:</strong> {req.owner_note}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {(req.status === 'Pending' || req.status === 'Approved') && (
                    <>
                      {req.status === 'Approved' && (
                        <button
                          type="button"
                          disabled={busyId === req.id}
                          onClick={() =>
                            void handleAction(
                              req.id,
                              () => dataService.activateBorrowRequest(req.id, user),
                              `Confirmed pickup for "${req.resource_title}". Borrowing is now Active.`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
                        >
                          <Check className="w-4 h-4" />
                          Confirm Pickup (Mark Active)
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === req.id}
                        onClick={() =>
                          void handleAction(
                            req.id,
                            () => dataService.cancelBorrowRequest(req.id, user),
                            `Cancelled your request for "${req.resource_title}".`,
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-sm font-semibold"
                      >
                        <X className="w-4 h-4" />
                        Cancel Request
                      </button>
                    </>
                  )}

                  {req.status === 'Active' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() =>
                        void handleAction(
                          req.id,
                          () => dataService.requestReturn(req.id, user),
                          `Return requested for "${req.resource_title}". Owner has been notified to confirm receipt.`,
                        )
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Request Return
                    </button>
                  )}

                  {req.status === 'Return Requested' && (
                    <span className="text-xs font-medium text-indigo-800 bg-indigo-50 px-3 py-1.5 rounded-lg">
                      Waiting for {req.owner_name} to confirm return.
                    </span>
                  )}
                </div>
              </article>
            ))}
          </div>
        )
      ) : transactions.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-2">
          <p className="text-lg font-bold text-slate-900">No transaction history yet</p>
          <p className="text-sm text-slate-600">
            Approved borrowings and completed returns involving your account appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
                <th className="py-3.5 px-4">Resource</th>
                <th className="py-3.5 px-4">Participants</th>
                <th className="py-3.5 px-4">Sharing Mode</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Due / Completed</th>
                <th className="py-3.5 px-4">On-Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-4 font-semibold text-slate-900">
                    <Link to={`/resources/${tx.resource_id}`} className="hover:underline">
                      {tx.resource_title}
                    </Link>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">
                    <div>Owner: {tx.owner_name}</div>
                    <div>Borrower: {tx.borrower_name}</div>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700">
                    {tx.sharing_type}
                    {tx.sharing_type === 'Paid rental' ? ` (₹${tx.rental_price})` : ''}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                        tx.status === 'Completed'
                          ? 'bg-teal-50 text-teal-800'
                          : tx.status === 'Active'
                            ? 'bg-blue-50 text-blue-800'
                            : 'bg-indigo-50 text-indigo-800'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-600">
                    {tx.completed_at
                      ? `Completed ${new Date(tx.completed_at).toLocaleDateString()}`
                      : tx.due_date
                        ? `Due ${tx.due_date}`
                        : 'Open'}
                  </td>
                  <td className="py-3.5 px-4 text-xs">
                    {tx.on_time_return === null ? (
                      <span className="text-slate-600">Pending</span>
                    ) : tx.on_time_return ? (
                      <span className="text-teal-700 font-semibold">Yes (+5 pts)</span>
                    ) : (
                      <span className="text-amber-700 font-semibold">Late</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

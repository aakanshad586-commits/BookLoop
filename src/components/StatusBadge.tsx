import type { AvailabilityStatus, BorrowRequestStatus, SharingType } from '../types';

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const styles: Record<AvailabilityStatus, string> = {
    Available: 'bg-teal-50 text-teal-800 border-teal-200',
    Borrowed: 'bg-amber-50 text-amber-800 border-amber-200',
    Reserved: 'bg-blue-50 text-blue-800 border-blue-200',
    Unavailable: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function RequestStatusBadge({ status }: { status: BorrowRequestStatus }) {
  const styles: Record<BorrowRequestStatus, string> = {
    Pending: 'bg-amber-50 text-amber-800 border-amber-200',
    Approved: 'bg-sky-50 text-sky-800 border-sky-200',
    Rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    Active: 'bg-blue-50 text-blue-800 border-blue-200',
    'Return Requested': 'bg-indigo-50 text-indigo-800 border-indigo-200',
    Returned: 'bg-teal-50 text-teal-800 border-teal-200',
    Cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export function SharingTypeBadge({
  type,
  price,
}: {
  type: SharingType;
  price: number;
}) {
  const styles: Record<SharingType, string> = {
    'Free lending': 'bg-emerald-50 text-emerald-800 border-emerald-200',
    'Paid rental': 'bg-blue-50 text-blue-800 border-blue-200',
    Donation: 'bg-teal-50 text-teal-800 border-teal-200',
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[type]}`}
    >
      {type === 'Paid rental' ? `Paid rental · ₹${price}` : type}
    </span>
  );
}

import type { BorrowRequest, Profile, Resource, Transaction } from '../types';

/**
 * Attaches owner display metadata (name, trust score, branch) onto resource records.
 */
export function enrichResources(resources: Resource[], profiles: Profile[]): Resource[] {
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

/**
 * Attaches resource and participant details onto borrow request rows.
 */
export function enrichRequests(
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

/**
 * Attaches resource and participant names onto transaction rows.
 */
export function enrichTransactions(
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

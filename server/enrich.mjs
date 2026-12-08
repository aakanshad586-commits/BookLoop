/**
 * Enriches resource rows with owner display metadata.
 */
export function enrichResources(resources, profiles) {
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  return resources.map((r) => {
    const owner = profileMap.get(r.owner_id);
    return {
      ...r,
      owner_name: owner?.name ?? 'Campus Student',
      owner_trust_score: owner?.trust_score ?? 50,
      owner_branch: owner?.branch ?? r.branch,
    };
  });
}

/**
 * Enriches borrow requests with resource and participant details.
 */
export function enrichRequests(requests, resources, profiles) {
  const resMap = new Map(resources.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((p) => [p.id, p]));
  return requests.map((req) => {
    const r = resMap.get(req.resource_id);
    const borrower = profMap.get(req.borrower_id);
    const owner = profMap.get(req.owner_id);
    return {
      ...req,
      resource_title: r?.title ?? 'Academic Resource',
      resource_category: r?.category,
      resource_image: r?.image_url,
      resource_sharing_type: r?.sharing_type,
      resource_rental_price: r?.rental_price ?? 0,
      borrower_name: borrower?.name ?? 'Student',
      borrower_branch: borrower?.branch ?? '',
      borrower_trust_score: borrower?.trust_score ?? 50,
      owner_name: owner?.name ?? 'Owner',
      owner_trust_score: owner?.trust_score ?? 50,
    };
  });
}

/**
 * Enriches transaction rows with resource and participant names.
 */
export function enrichTransactions(txs, resources, profiles) {
  const resMap = new Map(resources.map((r) => [r.id, r]));
  const profMap = new Map(profiles.map((p) => [p.id, p]));
  return txs.map((tx) => {
    const r = resMap.get(tx.resource_id);
    const borrower = profMap.get(tx.borrower_id);
    const owner = profMap.get(tx.owner_id);
    return {
      ...tx,
      resource_title: r?.title ?? 'Academic Resource',
      resource_category: r?.category,
      borrower_name: borrower?.name ?? 'Borrower',
      owner_name: owner?.name ?? 'Owner',
    };
  });
}

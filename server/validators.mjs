export const VALID_CATEGORIES = new Set([
  'Textbooks',
  'Notes and study materials',
  'Calculators',
  'Engineering instruments',
  'Lab equipment',
  'Project components',
  'Other academic resources',
]);

export const VALID_CONDITIONS = new Set(['Like New', 'Good', 'Fair']);
export const VALID_SHARING_TYPES = new Set(['Free lending', 'Paid rental', 'Donation']);
export const VALID_AVAILABILITIES = new Set(['Available', 'Borrowed', 'Reserved', 'Unavailable']);
export const VALID_REPORT_STATUSES = new Set(['Open', 'Reviewed', 'Resolved', 'Dismissed']);

/**
 * Validates student registration payload on the server.
 */
export function validateRegistrationPayload(body) {
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const college = String(body.college || '').trim();
  const branch = String(body.branch || '').trim();
  const semester = Number(body.semester);
  const bio = String(body.bio || '').trim();

  if (name.length < 2) return { error: 'Name must be at least 2 characters.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) return { error: 'Password must be at least 6 characters.' };
  if (college.length < 3) return { error: 'College name must be at least 3 characters.' };
  if (!branch) return { error: 'Branch or department is required.' };
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    return { error: 'Semester must be an integer between 1 and 8.' };
  }

  return {
    data: { name, email, password, college, branch, semester, bio },
  };
}

/**
 * Validates resource create/update payload strictly against allowed enums and bounds.
 */
export function validateResourcePayload(body, existing = null) {
  const title = String(body.title ?? existing?.title ?? '').trim();
  const description = String(body.description ?? existing?.description ?? '').trim();
  const category = body.category ?? existing?.category;
  const subject = String(body.subject ?? existing?.subject ?? '').trim();
  const branch = String(body.branch ?? existing?.branch ?? '').trim();
  const semester = Number(body.semester ?? existing?.semester);
  const condition = body.condition ?? existing?.condition;
  const sharing_type = body.sharing_type ?? existing?.sharing_type;
  const availability = body.availability ?? existing?.availability ?? 'Available';
  const rawPrice = Number(body.rental_price ?? existing?.rental_price ?? 0);
  const image_url = String(body.image_url ?? existing?.image_url ?? '').trim();

  if (title.length < 3) return { error: 'Resource title must be at least 3 characters.' };
  if (description.length < 10) return { error: 'Description must be at least 10 characters.' };
  if (!VALID_CATEGORIES.has(category)) return { error: 'Invalid resource category.' };
  if (subject.length < 2) return { error: 'Subject must be at least 2 characters.' };
  if (branch.length < 2) return { error: 'Branch is required.' };
  if (!Number.isInteger(semester) || semester < 1 || semester > 8) {
    return { error: 'Semester must be an integer between 1 and 8.' };
  }
  if (!VALID_CONDITIONS.has(condition)) return { error: 'Invalid resource condition.' };
  if (!VALID_SHARING_TYPES.has(sharing_type)) return { error: 'Invalid sharing type.' };
  if (!VALID_AVAILABILITIES.has(availability)) return { error: 'Invalid availability status.' };

  if (sharing_type === 'Paid rental') {
    if (Number.isNaN(rawPrice) || rawPrice <= 0 || rawPrice > 10000) {
      return { error: 'Paid rental requires a valid numeric price between ₹1 and ₹10,000.' };
    }
  } else if (Number.isNaN(rawPrice) || rawPrice < 0) {
    return { error: 'Price cannot be negative.' };
  }

  return {
    data: {
      title,
      description,
      category,
      subject,
      branch,
      semester,
      condition,
      sharing_type,
      rental_price: sharing_type === 'Paid rental' ? rawPrice : 0,
      availability,
      image_url,
    },
  };
}

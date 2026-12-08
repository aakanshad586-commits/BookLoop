export type UserRole = 'student' | 'admin';

export type ResourceCategory =
  | 'Textbooks'
  | 'Notes and study materials'
  | 'Calculators'
  | 'Engineering instruments'
  | 'Lab equipment'
  | 'Project components'
  | 'Other academic resources';

export type ResourceCondition = 'Like New' | 'Good' | 'Fair';
export type SharingType = 'Free lending' | 'Paid rental' | 'Donation';
export type AvailabilityStatus = 'Available' | 'Borrowed' | 'Reserved' | 'Unavailable';

export type BorrowRequestStatus =
  | 'Pending'
  | 'Approved'
  | 'Rejected'
  | 'Active'
  | 'Return Requested'
  | 'Returned'
  | 'Cancelled';

export type TransactionStatus = 'Active' | 'Return Requested' | 'Completed' | 'Cancelled';

export type TrustReasonCode = 'COMPLETED_LENDING' | 'ON_TIME_RETURN';

export interface Profile {
  id: string;
  name: string;
  email: string;
  college: string;
  branch: string;
  semester: number;
  bio: string;
  role: UserRole;
  trust_score: number;
  avatar_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Resource {
  id: string;
  owner_id: string;
  owner_name?: string;
  owner_trust_score?: number;
  owner_branch?: string;
  title: string;
  description: string;
  category: ResourceCategory;
  subject: string;
  branch: string;
  semester: number;
  condition: ResourceCondition;
  sharing_type: SharingType;
  rental_price: number;
  availability: AvailabilityStatus;
  image_url: string;
  created_at: string;
  updated_at: string;
}

export interface BorrowRequest {
  id: string;
  resource_id: string;
  borrower_id: string;
  owner_id: string;
  status: BorrowRequestStatus;
  message: string;
  requested_due_date: string | null;
  owner_note: string;
  approved_at: string | null;
  return_requested_at: string | null;
  returned_at: string | null;
  created_at: string;
  updated_at: string;
  // Joined display fields
  resource_title?: string;
  resource_category?: ResourceCategory;
  resource_image?: string;
  resource_sharing_type?: SharingType;
  resource_rental_price?: number;
  borrower_name?: string;
  borrower_branch?: string;
  borrower_trust_score?: number;
  owner_name?: string;
  owner_trust_score?: number;
}

export interface Transaction {
  id: string;
  request_id: string;
  resource_id: string;
  borrower_id: string;
  owner_id: string;
  sharing_type: SharingType;
  rental_price: number;
  status: TransactionStatus;
  due_date: string | null;
  started_at: string;
  completed_at: string | null;
  on_time_return: boolean | null;
  created_at: string;
  updated_at: string;
  resource_title?: string;
  resource_category?: ResourceCategory;
  borrower_name?: string;
  owner_name?: string;
}

export interface TrustLog {
  id: string;
  user_id: string;
  transaction_id: string;
  reason_code: TrustReasonCode;
  points: number;
  description: string;
  created_at: string;
}

export interface AppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'request' | 'approval' | 'return' | 'trust';
  related_request_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface ResourceReport {
  id: string;
  resource_id: string;
  resource_title?: string;
  reporter_id: string;
  reporter_name?: string;
  reason: string;
  details: string;
  status: 'Open' | 'Reviewed' | 'Resolved' | 'Dismissed';
  created_at: string;
  updated_at: string;
}

export interface MatchingCriteria {
  query?: string;
  subject?: string;
  category?: ResourceCategory | '';
  semester?: number | null;
  branch?: string;
}

export interface MatchingFactorBreakdown {
  titleSimilarity: number; // 0..30
  subjectMatch: number; // 0..25
  categoryMatch: number; // 0..15
  semesterMatch: number; // 0..15
  branchMatch: number; // 0..10
  availabilityScore: number; // 0..5
}

export interface RecommendedResource {
  resource: Resource;
  score: number; // 0..100 normalized
  breakdown: MatchingFactorBreakdown;
  explanation: string;
  matchedFactors: string[];
}

export interface ResourceInput {
  title: string;
  description: string;
  category: ResourceCategory;
  subject: string;
  branch: string;
  semester: number;
  condition: ResourceCondition;
  sharing_type: SharingType;
  rental_price: number;
  availability: AvailabilityStatus;
  image_url: string;
}

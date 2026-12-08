import type {
  AvailabilityStatus,
  BorrowRequestStatus,
  ResourceCategory,
  ResourceCondition,
  SharingType,
} from '../types';

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  'Textbooks',
  'Notes and study materials',
  'Calculators',
  'Engineering instruments',
  'Lab equipment',
  'Project components',
  'Other academic resources',
];

export const BRANCHES: string[] = [
  'Computer Science',
  'Electronics & Communication',
  'Mechanical Engineering',
  'Electrical Engineering',
  'Civil Engineering',
  'Information Technology',
  'Artificial Intelligence & Data Science',
];

export const SEMESTERS: number[] = [1, 2, 3, 4, 5, 6, 7, 8];

export const CONDITIONS: ResourceCondition[] = ['Like New', 'Good', 'Fair'];

export const SHARING_TYPES: SharingType[] = ['Free lending', 'Paid rental', 'Donation'];

export const AVAILABILITY_STATUSES: AvailabilityStatus[] = [
  'Available',
  'Borrowed',
  'Reserved',
  'Unavailable',
];

export const REQUEST_STATUSES: BorrowRequestStatus[] = [
  'Pending',
  'Approved',
  'Rejected',
  'Active',
  'Return Requested',
  'Returned',
  'Cancelled',
];

/**
 * Transparent baseline retail replacement values (INR) per category
 * used ONLY to estimate student savings from actual completed/active shares.
 */
export const CATEGORY_ESTIMATED_RETAIL_VALUE: Record<ResourceCategory, number> = {
  Textbooks: 650,
  'Notes and study materials': 250,
  Calculators: 1100,
  'Engineering instruments': 900,
  'Lab equipment': 750,
  'Project components': 1200,
  'Other academic resources': 400,
};

export const CATEGORY_DEFAULT_IMAGES: Record<ResourceCategory, string> = {
  Textbooks: '/images/resources/textbook-dsa.svg',
  'Notes and study materials': '/images/resources/notes-os.svg',
  Calculators: '/images/resources/calculator.svg',
  'Engineering instruments': '/images/resources/drawing-kit.svg',
  'Lab equipment': '/images/resources/electronics-kit.svg',
  'Project components': '/images/resources/arduino-kit.svg',
  'Other academic resources': '/images/resources/micro-manual.svg',
};

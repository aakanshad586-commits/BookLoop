import type { ResourceInput } from '../types';

export interface ValidationErrors {
  [field: string]: string;
}

export function validateResourceInput(input: ResourceInput): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!input.title.trim() || input.title.trim().length < 3) {
    errors.title = 'Resource title must be at least 3 characters.';
  }

  if (!input.description.trim() || input.description.trim().length < 10) {
    errors.description = 'Description must be at least 10 characters to help peers evaluate the item.';
  }

  if (!input.subject.trim() || input.subject.trim().length < 2) {
    errors.subject = 'Please specify the subject or course name.';
  }

  if (!input.branch.trim()) {
    errors.branch = 'Please select a branch or department.';
  }

  if (!Number.isInteger(input.semester) || input.semester < 1 || input.semester > 8) {
    errors.semester = 'Semester must be between 1 and 8.';
  }

  if (input.sharing_type === 'Paid rental') {
    if (Number.isNaN(input.rental_price) || input.rental_price <= 0) {
      errors.rental_price = 'Paid rental requires a valid numeric price greater than 0.';
    } else if (input.rental_price > 10000) {
      errors.rental_price = 'Rental price looks unusually high for campus sharing (max ₹10,000).';
    }
  } else if (input.rental_price < 0 || Number.isNaN(input.rental_price)) {
    errors.rental_price = 'Price cannot be negative.';
  }

  return errors;
}

export function validateRegistrationInput(data: {
  name: string;
  email: string;
  password: string;
  college: string;
  branch: string;
  semester: number;
}): ValidationErrors {
  const errors: ValidationErrors = {};

  if (!data.name.trim() || data.name.trim().length < 2) {
    errors.name = 'Full name must be at least 2 characters.';
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  if (!data.password || data.password.length < 6) {
    errors.password = 'Password must be at least 6 characters.';
  }

  if (!data.college.trim() || data.college.trim().length < 3) {
    errors.college = 'Please enter your college or university name.';
  }

  if (!data.branch.trim()) {
    errors.branch = 'Please select your branch or department.';
  }

  if (!Number.isInteger(data.semester) || data.semester < 1 || data.semester > 8) {
    errors.semester = 'Semester must be between 1 and 8.';
  }

  return errors;
}

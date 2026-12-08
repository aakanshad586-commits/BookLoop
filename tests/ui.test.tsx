// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Profile, Resource } from '../src/types';

const mockResources: Resource[] = Array.from({ length: 11 }, (_, idx) => ({
  id: `res-${idx + 1}`,
  owner_id: idx === 0 ? 'owner-1' : 'owner-2',
  owner_name: idx === 0 ? 'Arjun Mehta' : 'Sneha Nair',
  owner_trust_score: 75,
  title: idx === 0 ? 'Data Structures & Algorithms (CLRS)' : `Campus Resource #${idx + 1}`,
  description: 'Academic resource in great condition for campus peers.',
  category: idx === 0 ? 'Textbooks' : 'Notes and study materials',
  subject: idx === 0 ? 'Data Structures' : 'Operating Systems',
  branch: 'Computer Science',
  semester: idx === 0 ? 4 : 5,
  condition: 'Like New',
  sharing_type: 'Free lending',
  rental_price: 0,
  availability: 'Available',
  image_url: '/images/resources/textbook-dsa.svg',
  created_at: new Date(Date.now() - idx * 3600_000).toISOString(),
  updated_at: new Date().toISOString(),
}));

const mockStudent: Profile = {
  id: 'student-priya',
  name: 'Priya Sharma',
  email: 'priya@bookloop.edu',
  college: 'National Institute of Engineering',
  branch: 'Computer Science',
  semester: 4,
  bio: '',
  role: 'student',
  trust_score: 65,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

let currentMockUser: Profile | null = null;
const mockLogin = vi.fn(async (email: string) => ({
  ...mockStudent,
  email,
  name: email.startsWith('admin') ? 'Dr. Kavita Rao' : 'Priya Sharma',
  role: email.startsWith('admin') ? ('admin' as const) : ('student' as const),
}));

vi.mock('../src/lib/dataService', () => ({
  dataService: {
    getCurrentSessionProfile: vi.fn(async () => currentMockUser),
    login: (...args: [string, string]) => mockLogin(...args),
    register: vi.fn(),
    logout: vi.fn(async () => {
      currentMockUser = null;
    }),
    updateProfile: vi.fn(),
    listResources: vi.fn(async () => mockResources),
    getResourceById: vi.fn(async (id: string) => mockResources.find((r) => r.id === id) ?? null),
    getNotificationsForUser: vi.fn(async () => []),
    getPublicImpactSnapshot: vi.fn(async () => ({
      resources: mockResources,
      completedTransactionsCount: 2,
      activeBorrowingsCount: 1,
      totalRequestsCount: 4,
      completedTransactions: [],
      registeredUsersCount: 5,
    })),
    getAdminAnalytics: vi.fn(),
    updateReportStatus: vi.fn(),
  },
}));

import { AuthProvider } from '../src/context/AuthContext';
import { Layout } from '../src/components/Layout';
import { AdminPage } from '../src/pages/AdminPage';
import { LandingPage } from '../src/pages/LandingPage';
import { LoginPage } from '../src/pages/LoginPage';
import { MarketplacePage } from '../src/pages/MarketplacePage';
import { ResourceFormPage } from '../src/pages/ResourceFormPage';

afterEach(() => {
  cleanup();
  currentMockUser = null;
  mockLogin.mockClear();
});

describe('BookLoop React UI, Accessibility & Validation Tests', () => {
  it('renders LandingPage with tagline, problem/solution, How It Works, and featured resources', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LandingPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Share More\. Spend Less\. Learn Together\./i)).toBeInTheDocument();
    expect(screen.getByText(/How BookLoop Works/i)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Data Structures & Algorithms (CLRS)')).toBeInTheDocument();
    });
  });

  it('renders LoginPage with sample campus account quick sign-in buttons', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    const priyaBtn = screen.getByRole('button', { name: /Priya Sharma/i });
    expect(priyaBtn).toBeInTheDocument();
    fireEvent.click(priyaBtn);

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith('priya@bookloop.edu', 'BookLoop123!');
    });
  });

  it('filters and paginates MarketplacePage results dynamically', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <MarketplacePage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Data Structures & Algorithms (CLRS)')).toBeInTheDocument();
    });

    // Pagination visible with 11 items (PAGE_SIZE = 9)
    expect(screen.getByRole('navigation', { name: /Marketplace pagination/i })).toBeInTheDocument();
    expect(screen.queryByText('Campus Resource #11')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Campus Resource #11')).toBeInTheDocument();

    // Search narrows down to CLRS textbook
    const searchInput = screen.getByLabelText(/Search resources by name or subject/i);
    fireEvent.change(searchInput, { target: { value: 'Data Structures' } });

    expect(screen.getByText('Data Structures & Algorithms (CLRS)')).toBeInTheDocument();
    expect(screen.queryByText('Campus Resource #2')).not.toBeInTheDocument();
  });

  it('validates required fields and rental price on ResourceFormPage', async () => {
    currentMockUser = mockStudent;

    render(
      <MemoryRouter>
        <AuthProvider>
          <ResourceFormPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Resource Title/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/Sharing Type/i), {
      target: { value: 'Paid rental' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Publish Resource/i }));

    expect(await screen.findByText(/Resource title must be at least 3 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Description must be at least 10 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/Paid rental requires a valid numeric price/i)).toBeInTheDocument();
  });

  it('denies non-admin student access on AdminPage with explicit 403 message', async () => {
    currentMockUser = mockStudent;

    render(
      <MemoryRouter>
        <AuthProvider>
          <AdminPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(await screen.findByText(/403 — Admin Access Required/i)).toBeInTheDocument();
  });

  it('toggles accessible mobile navigation drawer and skip-to-content link in Layout', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <Layout>
            <div>Page body</div>
          </Layout>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByText(/Skip to main content/i)).toHaveAttribute('href', '#main-content');
    const toggle = screen.getByRole('button', { name: /Toggle Menu/i });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('navigation', { name: /Mobile Navigation/i })).toBeInTheDocument();
  });
});

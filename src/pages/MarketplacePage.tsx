import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Filter, PlusCircle, RotateCcw, Search } from 'lucide-react';
import {
  AVAILABILITY_STATUSES,
  BRANCHES,
  RESOURCE_CATEGORIES,
  SEMESTERS,
  SHARING_TYPES,
} from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import { scoreResourceMatch } from '../lib/matching';
import type { Resource } from '../types';
import { ResourceCard } from '../components/ResourceCard';

type SortOption = 'recommended' | 'newest' | 'title_asc' | 'price_asc';
const PAGE_SIZE = 9;

export function MarketplacePage() {
  const { user } = useAuth();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search & Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('');
  const [branch, setBranch] = useState('');
  const [semester, setSemester] = useState('');
  const [availability, setAvailability] = useState('');
  const [sharingType, setSharingType] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, category, branch, semester, availability, sharingType, sortBy]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const list = await dataService.listResources();
        if (active) setResources(list);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load marketplace.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const clearFilters = () => {
    setSearchQuery('');
    setCategory('');
    setBranch('');
    setSemester('');
    setAvailability('');
    setSharingType('');
    setSortBy('newest');
  };

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = resources.filter((res) => {
      if (q) {
        const hay = `${res.title} ${res.subject} ${res.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category && res.category !== category) return false;
      if (branch && res.branch !== branch) return false;
      if (semester && res.semester !== Number(semester)) return false;
      if (availability && res.availability !== availability) return false;
      if (sharingType && res.sharing_type !== sharingType) return false;
      return true;
    });

    const scored = filtered.map((res) => {
      const match = scoreResourceMatch(
        res,
        {
          query: searchQuery,
          category: (category as Resource['category']) || '',
          branch: branch || undefined,
          semester: semester ? Number(semester) : undefined,
        },
        user,
      );
      return { res, match };
    });

    scored.sort((a, b) => {
      if (sortBy === 'recommended') {
        return b.match.score - a.match.score;
      }
      if (sortBy === 'title_asc') {
        return a.res.title.localeCompare(b.res.title);
      }
      if (sortBy === 'price_asc') {
        return a.res.rental_price - b.res.rental_price;
      }
      return new Date(b.res.created_at).getTime() - new Date(a.res.created_at).getTime();
    });

    return scored;
  }, [resources, searchQuery, category, branch, semester, availability, sharingType, sortBy, user]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Campus Resource Marketplace</h1>
          <p className="text-slate-600 mt-1">
            Search textbooks, calculators, lab gear, notes, and project kits shared by peers.
          </p>
        </div>
        {user ? (
          <Link
            to="/resources/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold transition-colors"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            Add Resource
          </Link>
        ) : (
          <Link
            to="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white text-sm font-semibold transition-colors"
          >
            Login to Share or Borrow
          </Link>
        )}
      </div>

      {/* Search & Filters Card */}
      <section
        aria-label="Search and Filters"
        className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6 relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <label htmlFor="marketplace-search" className="sr-only">
              Search resources by name or subject
            </label>
            <input
              id="marketplace-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by resource title, subject, or keyword (e.g., Data Structures, Casio, Arduino)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="filter-category" className="sr-only">
              Filter by category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">All Categories</option>
              {RESOURCE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="sort-resources" className="sr-only">
              Sort resources
            </label>
            <select
              id="sort-resources"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-medium"
            >
              <option value="newest">Sort: Newest Listed</option>
              <option value="recommended">Sort: Best Smart Match</option>
              <option value="title_asc">Sort: Title (A–Z)</option>
              <option value="price_asc">Sort: Price (Low to High)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <div>
            <label htmlFor="filter-branch" className="sr-only">
              Filter by branch
            </label>
            <select
              id="filter-branch"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">All Branches</option>
              {BRANCHES.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-semester" className="sr-only">
              Filter by semester
            </label>
            <select
              id="filter-semester"
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">All Semesters</option>
              {SEMESTERS.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-availability" className="sr-only">
              Filter by availability
            </label>
            <select
              id="filter-availability"
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">All Availability</option>
              {AVAILABILITY_STATUSES.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-sharing" className="sr-only">
              Filter by sharing type
            </label>
            <select
              id="filter-sharing"
              value={sharingType}
              onChange={(e) => setSharingType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
            >
              <option value="">All Sharing Types</option>
              {SHARING_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-sm font-medium text-slate-700"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Reset Filters
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5" aria-hidden="true" />
            Showing <strong className="text-slate-900">{filteredAndSorted.length}</strong> of{' '}
            {resources.length} campus resources
          </span>
        </div>
      </section>

      {/* Results Grid */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Loading campus resources...
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
          <p className="text-lg font-bold text-slate-900">No matching resources found</p>
          <p className="text-sm text-slate-600">
            Try clearing one or more filters or broadening your search keyword.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2 rounded-xl bg-[#0F2942] text-white text-sm font-semibold"
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAndSorted
              .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
              .map(({ res, match }) => (
                <ResourceCard
                  key={res.id}
                  resource={res}
                  matchPercentage={user ? match.score : undefined}
                />
              ))}
          </div>

          {filteredAndSorted.length > PAGE_SIZE && (
            <nav
              aria-label="Marketplace pagination"
              className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200"
            >
              <p className="text-xs text-slate-600">
                Page <strong>{page}</strong> of{' '}
                <strong>{Math.ceil(filteredAndSorted.length / PAGE_SIZE)}</strong> (
                {filteredAndSorted.length} matching resources)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-semibold text-slate-700"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page >= Math.ceil(filteredAndSorted.length / PAGE_SIZE)}
                  onClick={() =>
                    setPage((p) =>
                      Math.min(Math.ceil(filteredAndSorted.length / PAGE_SIZE), p + 1),
                    )
                  }
                  className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-50 text-sm font-semibold text-slate-700"
                >
                  Next
                </button>
              </div>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Leaf,
  PackagePlus,
  Repeat,
  Search,
  Send,
  Sparkles,
} from 'lucide-react';
import { CATEGORY_ESTIMATED_RETAIL_VALUE } from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import type { Resource } from '../types';
import { ResourceCard } from '../components/ResourceCard';

export function LandingPage() {
  const { user } = useAuth();
  const [featured, setFeatured] = useState<Resource[]>([]);
  const [stats, setStats] = useState({
    totalResources: 0,
    availableResources: 0,
    completedShares: 0,
    activeShares: 0,
    estimatedSavings: 0,
  });

  useEffect(() => {
    let active = true;
    async function load() {
      const [resources, impact] = await Promise.all([
        dataService.listResources(),
        dataService.getPublicImpactSnapshot(),
      ]);
      if (!active) return;

      setFeatured(resources.slice(0, 3));

      const savingsFromCompleted = impact.completedTransactions.reduce((sum, tx) => {
        const category = tx.resource_category ?? 'Textbooks';
        const retail = CATEGORY_ESTIMATED_RETAIL_VALUE[category] ?? 500;
        const paid = tx.sharing_type === 'Paid rental' ? tx.rental_price : 0;
        return sum + Math.max(0, retail - paid);
      }, 0);

      setStats({
        totalResources: resources.length,
        availableResources: resources.filter((r) => r.availability === 'Available').length,
        completedShares: impact.completedTransactionsCount,
        activeShares: impact.activeBorrowingsCount,
        estimatedSavings: savingsFromCompleted,
      });
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const problemPoints = [
    'Unnecessary student expenses buying single-semester textbooks and calculators.',
    'Underutilization of expensive engineering instruments and lab kits sitting idle.',
    'Difficulty locating branch- and semester-specific notes across campus.',
    'Increased waste and repeated purchases every academic year.',
    'Poor peer-to-peer coordination without structured tracking or return accountability.',
  ];

  const howItWorks = [
    {
      step: '01',
      title: 'List a Resource',
      desc: 'Post textbooks, notes, calculators, or lab kits for free lending, paid rental, or donation.',
      icon: PackagePlus,
    },
    {
      step: '02',
      title: 'Discover Resources',
      desc: 'Search the marketplace by branch, semester, category, or use our weighted smart matcher.',
      icon: Search,
    },
    {
      step: '03',
      title: 'Request to Borrow',
      desc: 'Send a borrow request with your return date; the owner reviews and approves securely.',
      icon: Send,
    },
    {
      step: '04',
      title: 'Share and Return',
      desc: 'Track active borrowings, request returns, confirm handbacks, and earn verified trust points.',
      icon: Repeat,
    },
  ];

  return (
    <div>
      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#0F2942] via-[#13385B] to-[#0D5C63] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-teal-200 text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Campus &amp; Industries: Building Smarter Ecosystems
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              BookLoop – Smart Campus Resource Sharing Platform
            </h1>
            <p className="text-xl sm:text-2xl font-semibold text-teal-300">
              Share More. Spend Less. Learn Together.
            </p>
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
              Connect directly with students on your campus to lend, borrow, rent, or donate
              textbooks, engineering instruments, calculators, lab equipment, and study notes — with
              intelligent matching and verified return tracking.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              {user ? (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0F2942] font-bold text-sm transition-colors"
                >
                  Open Student Dashboard
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0F2942] font-bold text-sm transition-colors"
                  >
                    Login
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold text-sm transition-colors"
                  >
                    Get Started
                  </Link>
                </>
              )}
              <Link
                to="/marketplace"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-teal-300/40 hover:bg-white/10 text-teal-100 font-semibold text-sm transition-colors"
              >
                Browse Marketplace
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold uppercase tracking-wider text-teal-200">
                  Live Platform Snapshot
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="text-2xl font-extrabold text-white">{stats.totalResources}</p>
                  <p className="text-xs text-slate-200 mt-0.5">Listed Resources</p>
                </div>
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="text-2xl font-extrabold text-teal-300">{stats.availableResources}</p>
                  <p className="text-xs text-slate-200 mt-0.5">Currently Available</p>
                </div>
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="text-2xl font-extrabold text-white">{stats.completedShares}</p>
                  <p className="text-xs text-slate-200 mt-0.5">Completed Shares</p>
                </div>
                <div className="bg-white/10 rounded-xl p-4">
                  <p className="text-2xl font-extrabold text-teal-300">
                    ₹{stats.estimatedSavings.toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-200 mt-0.5">Est. Student Savings</p>
                </div>
              </div>
              <p className="text-xs text-slate-300">
                All statistics above are computed directly from actual application records.{' '}
                <Link to="/impact" className="underline text-teal-200 hover:text-white">
                  View methodology
                </Link>
                .
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Problem & Solution Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-700 bg-rose-50 px-3 py-1 rounded-full mb-4">
              The Campus Problem
            </span>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">
              Academic resources sit idle while peers overpay every semester
            </h2>
            <ul className="space-y-3">
              {problemPoints.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-slate-600">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-2 shrink-0" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-white rounded-2xl border border-teal-200 p-8 shadow-sm">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-3 py-1 rounded-full mb-4">
              How BookLoop Solves It
            </span>
            <h2 className="text-2xl font-bold text-slate-900 mb-4">
              Organized peer-to-peer sharing with trust &amp; smart matching
            </h2>
            <div className="space-y-4 text-sm text-slate-600">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <p>
                  <strong className="text-slate-900">Structured Campus Marketplace:</strong> Filter
                  by textbook, notes, calculator, lab gear, branch, semester, and sharing mode.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <p>
                  <strong className="text-slate-900">End-to-End Borrowing Workflow:</strong> Request
                  approval, active loan tracking, return request, and owner confirmation keep
                  availability accurate.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <p>
                  <strong className="text-slate-900">Weighted Intelligent Matching:</strong>{' '}
                  Recommends the best-fit resources using transparent weighted factors and explains
                  why each match was chosen.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                <p>
                  <strong className="text-slate-900">Verified Trust Scores:</strong> Students earn
                  reputation points only after confirmed completed transactions and on-time returns.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-slate-900">How BookLoop Works</h2>
            <p className="text-slate-600 mt-2">
              Four clear steps from listing an unused item to verified campus return.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {howItWorks.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6 flex flex-col"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
                    <item.icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-extrabold text-teal-700 bg-teal-50 px-2.5 py-1 rounded-full">
                    Step {item.step}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-2">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Resources */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-900">Featured Campus Resources</h2>
            <p className="text-slate-600 mt-1">
              Real listings from the active catalog ready to borrow, rent, or claim.
            </p>
          </div>
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900"
          >
            View all resources
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featured.map((res) => (
            <ResourceCard key={res.id} resource={res} />
          ))}
        </div>
      </section>

      {/* Community Impact Summary Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-8">
        <div className="rounded-2xl bg-[#0F2942] text-white p-8 md:p-10 grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
          <div className="md:col-span-2 space-y-2">
            <h2 className="text-2xl font-bold">Measurable Campus Impact</h2>
            <p className="text-sm text-slate-300">
              Every shared textbook and instrument reduces duplicate purchases across semesters.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <Coins className="w-8 h-8 text-teal-400 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-2xl font-extrabold">₹{stats.estimatedSavings.toLocaleString()}</p>
              <p className="text-xs text-slate-300">Estimated Student Savings</p>
            </div>
          </div>
          <div className="flex md:justify-end">
            <Link
              to="/impact"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0F2942] font-bold text-sm transition-colors"
            >
              <Leaf className="w-4 h-4" aria-hidden="true" />
              Impact Analytics
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

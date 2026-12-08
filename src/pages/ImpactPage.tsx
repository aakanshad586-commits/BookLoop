import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, CheckCircle2, Coins, Repeat } from 'lucide-react';
import { CATEGORY_ESTIMATED_RETAIL_VALUE, RESOURCE_CATEGORIES } from '../constants/options';
import { dataService } from '../lib/dataService';
import type { Resource, Transaction } from '../types';

export function ImpactPage() {
  const [resources, setResources] = useState<Resource[]>([]);
  const [completedTxs, setCompletedTxs] = useState<Transaction[]>([]);
  const [activeBorrowingsCount, setActiveBorrowingsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const snap = await dataService.getPublicImpactSnapshot();
        if (!active) return;
        setResources(snap.resources);
        setCompletedTxs(snap.completedTransactions);
        setActiveBorrowingsCount(snap.activeBorrowingsCount);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const estimatedSavings = completedTxs.reduce((sum, tx) => {
    const cat = tx.resource_category ?? 'Textbooks';
    const retail = CATEGORY_ESTIMATED_RETAIL_VALUE[cat] ?? 500;
    const paid = tx.sharing_type === 'Paid rental' ? tx.rental_price : 0;
    return sum + Math.max(0, retail - paid);
  }, 0);

  const categoryChartData = RESOURCE_CATEGORIES.map((category) => ({
    category: category.replace(' and study materials', '').replace(' academic resources', ''),
    count: resources.filter((r) => r.category === category).length,
  })).filter((d) => d.count > 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Campus Community Impact</h1>
        <p className="text-slate-600 mt-1">
          Transparent impact metrics derived strictly from verified BookLoop listings and
          transactions.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Total Resources Shared</span>
            <BookOpen className="w-4 h-4 text-blue-700" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {loading ? '—' : resources.length}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Completed Transactions</span>
            <CheckCircle2 className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {loading ? '—' : completedTxs.length}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Active Shared Resources</span>
            <Repeat className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-3xl font-extrabold text-slate-900 mt-2">
            {loading ? '—' : activeBorrowingsCount}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-teal-200 shadow-sm p-6">
          <div className="flex items-center justify-between text-teal-800 text-xs font-semibold uppercase">
            <span>Estimated Student Savings</span>
            <Coins className="w-4 h-4 text-teal-600" />
          </div>
          <p className="text-3xl font-extrabold text-teal-700 mt-2">
            {loading ? '—' : `₹${estimatedSavings.toLocaleString()}`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Popular Categories Chart */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <h2 className="text-lg font-bold text-slate-900 mb-1">Most Popular Categories</h2>
          <p className="text-xs text-slate-500 mb-6">
            Distribution of listed resources across academic categories.
          </p>

          <div
            role="region"
            aria-label="Bar chart of resource counts by academic category"
            className="h-72 w-full"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData} margin={{ top: 10, right: 16, left: 0, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey="category"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="count" name="Resources" fill="#0D9488" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <table className="sr-only" aria-label="Popular categories data summary">
            <thead>
              <tr>
                <th>Category</th>
                <th>Resources</th>
              </tr>
            </thead>
            <tbody>
              {categoryChartData.map((row) => (
                <tr key={row.category}>
                  <td>{row.category}</td>
                  <td>{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Transparent Assumptions */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">
            Savings Assumptions &amp; Transparency
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            BookLoop never fabricates environmental or financial savings. Every rupee shown above is
            computed exclusively from <strong>completed</strong> borrowing transactions using the
            formula:
          </p>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800">
            Savings = Σ max(0, Category_Retail_Baseline − Paid_Rental_Fee)
          </div>
          <div className="space-y-1.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">Category Baseline Replacement Values:</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {Object.entries(CATEGORY_ESTIMATED_RETAIL_VALUE).map(([cat, val]) => (
                <li
                  key={cat}
                  className="flex items-center justify-between bg-slate-50 px-2.5 py-1.5 rounded-lg"
                >
                  <span className="truncate pr-2">{cat}</span>
                  <span className="font-bold text-slate-900">₹{val}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </div>
  );
}

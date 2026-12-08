import { useEffect, useMemo, useState } from 'react';
import { Sparkles, SlidersHorizontal, Info } from 'lucide-react';
import { BRANCHES, RESOURCE_CATEGORIES, SEMESTERS } from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import { getRecommendedResources, MATCHING_WEIGHTS } from '../lib/matching';
import type { Resource, ResourceCategory } from '../types';
import { ResourceCard } from '../components/ResourceCard';

export function RecommendationsPage() {
  const { user } = useAuth();
  const [resources, setResources] = useState<Resource[]>([]);
  const [loading, setLoading] = useState(true);

  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState<ResourceCategory | ''>('');
  const [branch, setBranch] = useState(user?.branch || '');
  const [semester, setSemester] = useState<string>(user?.semester ? String(user.semester) : '');

  useEffect(() => {
    if (user) {
      setBranch((prev) => prev || user.branch || '');
      setSemester((prev) => prev || (user.semester ? String(user.semester) : ''));
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const list = await dataService.listResources();
        if (active) setResources(list);
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const recommendations = useMemo(() => {
    return getRecommendedResources(
      resources,
      {
        query,
        subject,
        category,
        branch,
        semester: semester ? Number(semester) : null,
      },
      user,
      user?.id,
      9,
    );
  }, [resources, query, subject, category, branch, semester, user]);

  const weightTable = [
    { factor: 'Title Similarity', weight: `${MATCHING_WEIGHTS.titleSimilarity}%` },
    { factor: 'Subject Match', weight: `${MATCHING_WEIGHTS.subjectMatch}%` },
    { factor: 'Category Match', weight: `${MATCHING_WEIGHTS.categoryMatch}%` },
    { factor: 'Semester Match', weight: `${MATCHING_WEIGHTS.semesterMatch}%` },
    { factor: 'Branch Match', weight: `${MATCHING_WEIGHTS.branchMatch}%` },
    { factor: 'Availability', weight: `${MATCHING_WEIGHTS.availability}%` },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-800 bg-teal-50 px-3 py-1 rounded-full mb-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Weighted Intelligent Matching Algorithm
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Smart Resource Recommendations</h1>
          <p className="text-slate-600 mt-1 max-w-2xl">
            Resources are ranked deterministically using a transparent, normalized weighted scoring
            model across 6 academic &amp; availability factors (not a black-box trained ML model).
          </p>
        </div>
      </div>

      {/* Criteria Controls + Weight Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-blue-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">
              Match Criteria (Pre-filled from Profile)
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="rec-query" className="block text-xs font-semibold text-slate-600 mb-1">
                Desired Resource Title / Keyword (30%)
              </label>
              <input
                id="rec-query"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g., Data Structures, Calculator, Java"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="rec-subject"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Target Subject (25%)
              </label>
              <input
                id="rec-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g., Operating Systems, Engineering Mathematics"
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="rec-category"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Category (15%)
              </label>
              <select
                id="rec-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ResourceCategory | '')}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Any Category</option>
                {RESOURCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-semester"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Semester (15%)
              </label>
              <select
                id="rec-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Any Semester</option>
                {SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    Semester {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="rec-branch"
                className="block text-xs font-semibold text-slate-600 mb-1"
              >
                Branch (10%)
              </label>
              <select
                id="rec-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white"
              >
                <option value="">Any Branch</option>
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </section>

        <aside className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
          <div className="flex items-center gap-2 mb-3">
            <Info className="w-4 h-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Algorithm Weights</h2>
          </div>
          <div className="space-y-2 text-xs">
            {weightTable.map((row) => (
              <div
                key={row.factor}
                className="flex items-center justify-between py-1.5 border-b border-slate-100 last:border-none"
              >
                <span className="text-slate-700 font-medium">{row.factor}</span>
                <span className="font-bold text-[#0F2942] bg-slate-100 px-2 py-0.5 rounded">
                  {row.weight}
                </span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 mt-3 leading-relaxed">
            Scores are normalized over active specified factors so missing profile fields still
            produce meaningful, explainable recommendations.
          </p>
        </aside>
      </div>

      {/* Recommendations Results */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
          Computing weighted resource matches...
        </div>
      ) : recommendations.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-600">
          No resources found to match.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {recommendations.map((rec) => (
            <ResourceCard
              key={rec.resource.id}
              resource={rec.resource}
              matchPercentage={rec.score}
              matchExplanation={rec.explanation}
              matchedFactors={rec.matchedFactors}
            />
          ))}
        </div>
      )}
    </div>
  );
}

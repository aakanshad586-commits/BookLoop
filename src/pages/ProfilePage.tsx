import { useEffect, useState, type FormEvent } from 'react';
import { Award, CheckCircle2, Lock, ShieldCheck, User as UserIcon } from 'lucide-react';
import { BRANCHES, SEMESTERS } from '../constants/options';
import { useAuth } from '../context/AuthContext';
import { dataService } from '../lib/dataService';
import type { TrustLog } from '../types';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [college, setCollege] = useState(user?.college ?? '');
  const [branch, setBranch] = useState(user?.branch || BRANCHES[0]);
  const [semester, setSemester] = useState(user?.semester ?? 4);
  const [bio, setBio] = useState(user?.bio ?? '');

  const [trustLogs, setTrustLogs] = useState<TrustLog[]>([]);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCollege(user.college);
    setBranch(user.branch || BRANCHES[0]);
    setSemester(user.semester);
    setBio(user.bio);

    void dataService
      .getTrustLogsForUser(user.id)
      .then(setTrustLogs)
      .catch(() => setTrustLogs([]));
  }, [user]);

  if (!user) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      await updateProfile({ name, college, branch, semester, bio });
      setSuccess('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Student Profile &amp; Trust Score</h1>
        <p className="text-slate-600 mt-1">
          Manage your academic details and inspect your verified transaction-based reputation.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Profile Form */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <div className="flex items-center gap-2.5 mb-6">
            <UserIcon className="w-5 h-5 text-blue-700" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900">Academic Information</h2>
          </div>

          {success && (
            <div className="mb-4 p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}
          {error && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="prof-name" className="block text-sm font-semibold text-slate-700 mb-1">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-email"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Email (Read-Only)
              </label>
              <input
                id="prof-email"
                type="email"
                disabled
                value={user.email}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="prof-college"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                College / Institution
              </label>
              <input
                id="prof-college"
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="prof-branch"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  Department / Branch
                </label>
                <select
                  id="prof-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {!BRANCHES.includes(branch) && branch && <option value={branch}>{branch}</option>}
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="prof-semester"
                  className="block text-sm font-semibold text-slate-700 mb-1"
                >
                  Semester
                </label>
                <select
                  id="prof-semester"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                >
                  {SEMESTERS.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prof-bio" className="block text-sm font-semibold text-slate-700 mb-1">
                Profile Bio
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#0F2942] hover:bg-blue-900 text-white font-semibold text-sm transition-colors"
            >
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </section>

        {/* Verified Trust & Reputation Panel */}
        <section className="lg:col-span-5 space-y-6">
          <div className="bg-gradient-to-br from-[#0F2942] to-[#13385B] text-white rounded-2xl p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-teal-300" aria-hidden="true" />
                <h2 className="text-base font-bold">Verified Trust Score</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] bg-white/10 px-2.5 py-1 rounded-full text-slate-200">
                <Lock className="w-3 h-3" aria-hidden="true" />
                Read-Only
              </span>
            </div>

            <p className="text-4xl font-extrabold text-teal-300 mt-4">{user.trust_score} pts</p>
            <p className="text-xs text-slate-300 mt-2 leading-relaxed">
              Trust points cannot be manually edited. They are awarded automatically upon verified
              completed transactions (+10 lending, +5 on-time return) with duplicate prevention.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center gap-2 mb-4">
              <Award className="w-5 h-5 text-teal-700" aria-hidden="true" />
              <h3 className="text-base font-bold text-slate-900">Trust Score History</h3>
            </div>

            {trustLogs.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">
                No completed trust transactions yet. Complete a lending or on-time return to earn
                your first verified points!
              </p>
            ) : (
              <ul className="space-y-3">
                {trustLogs.map((log) => (
                  <li
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs flex items-start justify-between gap-3"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{log.description}</p>
                      <p className="text-slate-500 mt-1">
                        {new Date(log.created_at).toLocaleDateString()} • {log.reason_code}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 font-bold shrink-0">
                      +{log.points}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, KeyRound, LogIn, Shield, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const SAMPLE_ACCOUNTS = [
  {
    name: 'Priya Sharma',
    email: 'priya@bookloop.edu',
    role: 'student',
    summary: 'Student A · Computer Science (Sem 4)',
  },
  {
    name: 'Arjun Mehta',
    email: 'arjun@bookloop.edu',
    role: 'student',
    summary: 'Student B · ECE Resource Owner (Sem 6)',
  },
  {
    name: 'Sneha Nair',
    email: 'sneha@bookloop.edu',
    role: 'student',
    summary: 'Student · Computer Science (Sem 6)',
  },
  {
    name: 'Rohan Kulkarni',
    email: 'rohan@bookloop.edu',
    role: 'student',
    summary: 'Student · Mechanical Engineering (Sem 3)',
  },
  {
    name: 'Dr. Kavita Rao',
    email: 'admin@bookloop.edu',
    role: 'admin',
    summary: 'Campus Admin · Analytics & Moderation',
  },
] as const;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setError('');
    setSubmitting(true);
    try {
      const profile = await login(targetEmail, targetPassword);
      navigate(profile.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await performLogin(email, password);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <section className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
              <LogIn className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Sign in to BookLoop</h1>
              <p className="text-xs text-slate-500">Access your campus resource dashboard</p>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-semibold text-slate-700 mb-1">
                Campus Email
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@bookloop.edu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-slate-700 mb-1"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0F2942] hover:bg-blue-900 disabled:opacity-60 text-white font-semibold text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <p className="mt-6 text-sm text-slate-600 text-center">
            New to BookLoop?{' '}
            <Link to="/register" className="font-semibold text-blue-700 hover:underline">
              Create a student account
            </Link>
          </p>
        </section>

        <section
          aria-label="Sample Campus Accounts"
          className="lg:col-span-6 bg-white rounded-2xl border border-teal-200 shadow-sm p-8"
        >
          <div className="flex items-center gap-2 mb-2">
            <KeyRound className="w-5 h-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-xl font-bold text-slate-900">
              Sample Campus Accounts (Evaluator Access)
            </h2>
          </div>
          <p className="text-sm text-slate-600 mb-4">
            Sign in with any seeded campus account below using standard password authentication
            (password: <code className="px-1.5 py-0.5 rounded bg-slate-100 text-xs">BookLoop123!</code>).
          </p>

          <div className="space-y-2.5">
            {SAMPLE_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={submitting}
                onClick={() => void performLogin(acc.email, 'BookLoop123!')}
                className="w-full text-left p-3.5 rounded-xl border border-slate-200 hover:border-teal-500 hover:bg-teal-50/40 transition-colors flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      acc.role === 'admin'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-blue-50 text-blue-700'
                    }`}
                  >
                    {acc.role === 'admin' ? (
                      <Shield className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <UserCheck className="w-4 h-4" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {acc.name}{' '}
                      <span className="ml-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase">
                        {acc.role}
                      </span>
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5">{acc.summary}</p>
                    <p className="text-[11px] text-slate-500">{acc.email}</p>
                  </div>
                </div>
                <span className="text-xs font-semibold text-teal-700 shrink-0">
                  Sign in as {acc.name.split(' ')[0]} →
                </span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

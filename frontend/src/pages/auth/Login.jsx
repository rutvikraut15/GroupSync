import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Layers, Mail, Lock, Loader2, ShieldCheck, Users, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import FormInput from '../../components/common/FormInput';
import { getErrorMessage } from '../../utils/formatters';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name}!`);
      const fromPath = location.state?.from?.pathname;
      if (fromPath && !fromPath.startsWith('/login') && !fromPath.startsWith('/register')) {
        navigate(fromPath, { replace: true });
      } else {
        navigate(user.role === 'ADMIN' ? '/admin' : '/student', { replace: true });
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (email) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', 'Demo@12345', { shouldValidate: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left branding panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-950 p-12 text-white lg:flex">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(37,99,235,0.22),transparent_55%)]" />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 shadow-lg">
            <Layers className="h-5 w-5 text-white" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">GroupSync</p>
            <p className="text-xs text-slate-400">Academic Collaboration Platform</p>
          </div>
        </div>

        <div className="relative max-w-md space-y-6">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Coordinate academic groups and verify submissions with confidence.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            One structured workspace for students and professors to manage team assignments, track
            OneDrive submissions, and monitor course progress in real time.
          </p>

          <div className="space-y-3 pt-2">
            {[
              { icon: Users, text: 'Single-leader group governance & conflict-free rosters' },
              { icon: CheckCircle2, text: 'Two-step verified group assignment confirmation' },
              { icon: ShieldCheck, text: 'Role-based security powered by JWT & PostgreSQL' },
            ].map((item) => (
              <div key={item.text} className="flex items-center gap-3 text-sm text-slate-200">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10">
                  <item.icon className="h-4 w-4 text-brand-400" />
                </div>
                <span>{item.text}</span>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-slate-400">
          GroupSync · Joineazy Technical Assessment Edition
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12 sm:px-6 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Layers className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold text-navy-950">GroupSync</span>
          </div>

          <div className="card p-7 sm:p-8">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in</h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Access your student group or professor dashboard.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <FormInput
                label="Email address"
                type="email"
                placeholder="you@university.edu"
                icon={Mail}
                autoComplete="email"
                error={errors.email?.message}
                required
                {...register('email')}
              />

              <FormInput
                label="Password"
                type="password"
                placeholder="Enter your password"
                icon={Lock}
                autoComplete="current-password"
                error={errors.password?.message}
                required
                {...register('password')}
              />

              <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign in to GroupSync
              </button>
            </form>

            {/* Quick Demo Fill */}
            <div className="mt-6 border-t border-slate-100 pt-5">
              <p className="mb-2.5 text-xs font-medium uppercase tracking-wider text-slate-400">
                Demo quick fill (Password: Demo@12345)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('admin@groupsync.demo')}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Professor / Admin
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('student1@groupsync.demo')}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Student Leader
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('student2@groupsync.demo')}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Student Member
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('student9@groupsync.demo')}
                  className="btn-secondary py-1.5 text-xs"
                >
                  Ungrouped Student
                </button>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-slate-600">
              New student?{' '}
              <Link to="/register" className="font-medium text-brand-600 hover:text-brand-700">
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Layers, User, Mail, Hash, Lock, Loader2, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import FormInput from '../../components/common/FormInput';
import { getErrorMessage } from '../../utils/formatters';

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    email: z.string().trim().email('Please provide a valid email address.'),
    studentId: z
      .string()
      .trim()
      .min(3, 'Student ID must be at least 3 characters.')
      .max(30)
      .regex(/^[A-Za-z0-9_-]+$/, 'Only letters, numbers, hyphens, and underscores allowed.'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Za-z]/, 'Must include at least one letter.')
      .regex(/[0-9]/, 'Must include at least one number.'),
    confirmPassword: z.string().min(1, 'Please confirm your password.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

export default function Register() {
  const { register: registerUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      studentId: '',
      password: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values) => {
    setSubmitting(true);
    try {
      const user = await registerUser({
        name: values.name,
        email: values.email,
        studentId: values.studentId,
        password: values.password,
      });
      toast.success(`Account created! Welcome to GroupSync, ${user.name}.`);
      navigate('/student', { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not complete registration.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10 sm:px-6">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900">
            <ArrowLeft className="h-4 w-4" />
            Back to sign in
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Layers className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold text-navy-950">GroupSync</span>
          </div>
        </div>

        <div className="card p-7 sm:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Student registration</h1>
          <p className="mt-1.5 text-sm text-slate-500">
            Create your student account to form a group and manage assignments.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <FormInput
              label="Full name"
              placeholder="e.g. Aarav Sharma"
              icon={User}
              autoComplete="name"
              error={errors.name?.message}
              required
              {...register('name')}
            />

            <FormInput
              label="Student email"
              type="email"
              placeholder="student@university.edu"
              icon={Mail}
              autoComplete="email"
              error={errors.email?.message}
              required
              {...register('email')}
            />

            <FormInput
              label="Student ID"
              placeholder="e.g. CS2024015"
              icon={Hash}
              hint="Unique university roll or registration number."
              error={errors.studentId?.message}
              required
              {...register('studentId')}
            />

            <FormInput
              label="Password"
              type="password"
              placeholder="At least 8 characters"
              icon={Lock}
              autoComplete="new-password"
              error={errors.password?.message}
              required
              {...register('password')}
            />

            <FormInput
              label="Confirm password"
              type="password"
              placeholder="Re-enter your password"
              icon={Lock}
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              required
              {...register('confirmPassword')}
            />

            <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create student account
            </button>
          </form>

          <p className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
            Admin/professor accounts are provisioned securely by the institution and cannot be created via public signup.
          </p>

          <p className="mt-5 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

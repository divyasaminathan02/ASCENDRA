import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { getApiErrorMessage } from '@/api/client';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Badge, Button, Card, CardContent, Input, useToast } from '@/components/ui';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [showPassword, setShowPassword] = useState(false);

  const from = location.state?.from?.pathname || '/dashboard';

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    try {
      await login(values);
      toast({ title: 'Welcome back!', description: 'Let’s pick up where you left off.', type: 'success' });
      navigate(from, { replace: true });
    } catch (err) {
      toast({
        title: 'Sign in failed',
        description: getApiErrorMessage(err),
        type: 'error',
      });
    }
  };

  const fillSampleAccount = (email) => {
    setValue('email', email);
    setValue('password', 'AscendraDemo2026!');
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <AscendraLogo size="lg" showTagline />
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight pt-2">Sign in to your workspace</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Stay on top of campus drives, mock interviews, and readiness goals.
          </p>
        </div>

        <Card>
          <CardContent className="p-6 space-y-5">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="College or personal email"
                type="email"
                placeholder="you@college.edu"
                leftIcon={Mail}
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter your password"
                leftIcon={Lock}
                error={errors.password?.message}
                rightSlot={
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                }
                {...register('password')}
              />

              <div className="flex justify-end">
                <Link
                  to="/forgot-password"
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  Forgot your password?
                </Link>
              </div>

              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Sign in
              </Button>
            </form>

            {/* Quick SAMPLE Demo Fillers */}
            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">Demo quick-fill</span>
                <Badge variant="amber">SAMPLE DATA</Badge>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: 'Sample Student', email: 'aarav@horizon.sample.edu' },
                  { label: 'Sample Alumni', email: 'alumni@horizon.sample.edu' },
                  { label: 'Sample Officer', email: 'officer@horizon.sample.edu' },
                  { label: 'Sample Superadmin', email: 'superadmin@ascendra.sample.edu' },
                ].map((demo) => (
                  <button
                    key={demo.email}
                    type="button"
                    onClick={() => fillSampleAccount(demo.email)}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-left truncate"
                  >
                    {demo.label}
                  </button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          New to ASCENDRA?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
            Create a free account
          </Link>
        </p>
      </div>
    </div>
  );
}

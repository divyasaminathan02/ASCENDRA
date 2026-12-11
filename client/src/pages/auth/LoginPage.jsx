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

  const from = location.state?.from?.pathname;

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
      const res = await login(values);
      toast({
        title: 'Welcome back!',
        description: 'Let’s pick up where you left off.',
        type: 'success',
      });
      const defaultRoute =
        res.user?.role === 'incoming_student'
          ? '/colleges'
          : res.user?.role === 'superadmin'
            ? '/superadmin/colleges'
            : res.user?.role === 'admin'
              ? '/admin/college'
              : '/dashboard';
      navigate(from || defaultRoute, { replace: true });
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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Architectural Editorial Visual */}
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#171613] text-[#E9E1D3] p-10 flex-col justify-between">
        <img
          src="/images/graduation-ascent.jpg"
          alt="University quadrangle at twilight"
          className="absolute inset-0 h-full w-full object-cover opacity-60"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#171613] via-[#171613]/70 to-[#171613]/50"
        />
        <div className="relative z-10">
          <Link to="/" aria-label="ASCENDRA Home">
            <AscendraLogo size="lg" showTagline lightText />
          </Link>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
            Rise Ready
          </p>
          <h2 className="font-editorial text-4xl font-semibold leading-tight text-[#E9E1D3]">
            Step back into your campus intelligence & career network.
          </h2>
          <p className="text-sm text-[#C8BCA8] leading-relaxed">
            Access your college placement insights, peer community, alumni mentors, and AI
            interview room.
          </p>
        </div>

        <p className="relative z-10 text-xs text-[#82715D]">
          ASCENDRA — Rise ready.
        </p>
      </div>

      {/* Right Sign-In Form */}
      <div className="lg:col-span-7 flex items-center justify-center px-4 sm:px-8 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden text-center">
            <Link to="/" className="inline-block">
              <AscendraLogo size="lg" showTagline />
            </Link>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-editorial text-3xl font-semibold tracking-tight">
              Sign in to ASCENDRA
            </h1>
            <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
              Continue exploring universities, placement drives, and AI prep.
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
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="p-1 text-[#82715D] hover:text-[#D5C4A1]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...register('password')}
                />

                <div className="flex items-center justify-end">
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#82715D] dark:text-[#D5C4A1] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>

                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Sign in
                </Button>
              </form>

              <div className="pt-4 border-t border-[#82715D]/20 dark:border-[#D5C4A1]/15 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#5A4D3E] dark:text-[#A99B87]">
                    Quick-fill demo accounts
                  </span>
                  <Badge variant="amber">SAMPLE</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fillSampleAccount('aarav@horizon.sample.edu')}
                    className="text-left rounded-xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 px-3 py-2 text-xs hover:bg-[#EAE1D0]/60 dark:hover:bg-[#302B25] transition-colors"
                  >
                    <div className="font-bold text-[#171613] dark:text-[#E9E1D3]">Current Student</div>
                    <div className="text-[11px] text-[#82715D] truncate">aarav@horizon.sample.edu</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillSampleAccount('alumni@horizon.sample.edu')}
                    className="text-left rounded-xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 px-3 py-2 text-xs hover:bg-[#EAE1D0]/60 dark:hover:bg-[#302B25] transition-colors"
                  >
                    <div className="font-bold text-[#171613] dark:text-[#E9E1D3]">Alumni Mentor</div>
                    <div className="text-[11px] text-[#82715D] truncate">alumni@horizon.sample.edu</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillSampleAccount('officer@horizon.sample.edu')}
                    className="text-left rounded-xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 px-3 py-2 text-xs hover:bg-[#EAE1D0]/60 dark:hover:bg-[#302B25] transition-colors"
                  >
                    <div className="font-bold text-[#171613] dark:text-[#E9E1D3]">College Admin</div>
                    <div className="text-[11px] text-[#82715D] truncate">officer@horizon.sample.edu</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => fillSampleAccount('superadmin@ascendra.sample.edu')}
                    className="text-left rounded-xl border border-[#82715D]/25 dark:border-[#D5C4A1]/20 px-3 py-2 text-xs hover:bg-[#EAE1D0]/60 dark:hover:bg-[#302B25] transition-colors"
                  >
                    <div className="font-bold text-[#171613] dark:text-[#E9E1D3]">Super Admin</div>
                    <div className="text-[11px] text-[#82715D] truncate">superadmin@ascendra.sample.edu</div>
                  </button>
                </div>
              </div>

              <p className="text-center text-sm text-[#5A4D3E] dark:text-[#A99B87]">
                New to ASCENDRA?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[#82715D] dark:text-[#D5C4A1] hover:underline"
                >
                  Create an account
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

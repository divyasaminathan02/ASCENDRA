import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { GraduationCap, Lock, Mail, User } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Button, Card, CardContent, Input, Select, useToast } from '@/components/ui';

const registerSchema = z.object({
  name: z.string().min(2, 'Please enter your full name'),
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(8, 'Use at least 8 characters'),
  collegeId: z.string().min(1, 'Please select your college'),
  role: z.enum(['student', 'alumni']),
  department: z.string().optional(),
  graduationYear: z.coerce.number().int().min(1990).max(2040).optional(),
});

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    data: colleges = [],
    isLoading: loadingColleges,
    isError: collegesError,
    refetch: refetchColleges,
  } = useQuery({
    queryKey: ['public-colleges'],
    queryFn: async () => {
      const { data } = await api.get('/auth/colleges');
      return data.data;
    },
    retry: 3,
    retryDelay: 800,
    staleTime: 60_000,
  });

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      collegeId: '',
      role: 'student',
      department: 'Computer Science',
      graduationYear: 2027,
    },
  });

  const onSubmit = async (values) => {
    try {
      const res = await registerUser(values);
      toast({
        title: 'Welcome to ASCENDRA!',
        description: res.verificationPreviewUrl
          ? 'Account created. Verification link logged in server console.'
          : 'Your account is ready. Rise ready!',
        type: 'success',
      });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast({
        title: 'Could not create account',
        description: getApiErrorMessage(err),
        type: 'error',
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <AscendraLogo size="lg" showTagline />
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight pt-2">Create your ASCENDRA account</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Join your college workspace and prepare with clarity.
          </p>
        </div>

        <Card>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="Full name"
                placeholder="Aarav Sharma"
                leftIcon={User}
                error={errors.name?.message}
                {...register('name')}
              />

              <Input
                label="Email address"
                type="email"
                placeholder="you@college.edu"
                leftIcon={Mail}
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label="Password"
                type="password"
                placeholder="At least 8 characters"
                leftIcon={Lock}
                error={errors.password?.message}
                {...register('password')}
              />

              <div>
                <Select
                  label="College"
                  placeholder={loadingColleges ? 'Loading colleges...' : 'Select your college'}
                  error={errors.collegeId?.message}
                  options={colleges.map((c) => ({
                    value: c.id,
                    label: `${c.name} (${c.code})`,
                  }))}
                  {...register('collegeId')}
                />
                {collegesError && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 flex items-center justify-between gap-2">
                    <span>Could not load colleges from the server.</span>
                    <button
                      type="button"
                      onClick={() => refetchColleges()}
                      className="font-semibold underline hover:no-underline"
                    >
                      Retry
                    </button>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Select
                  label="I am a"
                  options={[
                    { value: 'student', label: 'Student' },
                    { value: 'alumni', label: 'Alumni' },
                  ]}
                  error={errors.role?.message}
                  {...register('role')}
                />
                <Input
                  label="Department"
                  placeholder="CSE"
                  leftIcon={GraduationCap}
                  error={errors.department?.message}
                  {...register('department')}
                />
                <Input
                  label="Grad year"
                  type="number"
                  error={errors.graduationYear?.message}
                  {...register('graduationYear')}
                />
              </div>

              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Create account
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-slate-600 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

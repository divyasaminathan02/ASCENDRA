import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Lock } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Button, Card, CardContent, Input, useToast } from '@/components/ui';

const schema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string().min(8, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const navigate = useNavigate();
  const { toast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    try {
      await api.post('/auth/reset-password', { token, password: values.password });
      toast({
        title: 'Password updated',
        description: 'You can now sign in with your new password.',
        type: 'success',
      });
      navigate('/login');
    } catch (err) {
      toast({ title: 'Could not reset password', description: getApiErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <AscendraLogo size="lg" showTagline />
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight pt-2">Choose a new password</h1>
        </div>

        <Card>
          <CardContent className="p-6">
            {!token ? (
              <div className="text-center space-y-3 py-4">
                <p className="text-sm text-red-600 dark:text-red-400 font-medium">
                  This reset link is missing a token. Please request a new reset email.
                </p>
                <Link to="/forgot-password" className="text-sm font-semibold text-indigo-600 hover:underline">
                  Request new reset link
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <Input
                  label="New password"
                  type="password"
                  leftIcon={Lock}
                  error={errors.password?.message}
                  {...register('password')}
                />
                <Input
                  label="Confirm new password"
                  type="password"
                  leftIcon={Lock}
                  error={errors.confirmPassword?.message}
                  {...register('confirmPassword')}
                />
                <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                  Update password
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

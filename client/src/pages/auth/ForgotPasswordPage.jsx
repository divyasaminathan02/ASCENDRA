import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Mail } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Button, Card, CardContent, Input, useToast } from '@/components/ui';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  const { toast } = useToast();
  const [devPreviewUrl, setDevPreviewUrl] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    try {
      const { data } = await api.post('/auth/forgot-password', values);
      setSubmitted(true);
      if (data?.data?.devPreviewUrl) {
        setDevPreviewUrl(data.data.devPreviewUrl);
      }
      toast({
        title: 'Check your inbox',
        description: data?.data?.message,
        type: 'success',
      });
    } catch (err) {
      toast({ title: 'Request failed', description: getApiErrorMessage(err), type: 'error' });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-block">
            <AscendraLogo size="lg" showTagline />
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight pt-2">Reset your password</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Enter your email and we’ll send you a secure reset link.
          </p>
        </div>

        <Card>
          <CardContent className="p-6 space-y-4">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input
                label="Email address"
                type="email"
                placeholder="you@college.edu"
                leftIcon={Mail}
                error={errors.email?.message}
                {...register('email')}
              />
              <Button type="submit" loading={isSubmitting} className="w-full" size="lg">
                Send reset link
              </Button>
            </form>

            {submitted && devPreviewUrl && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-3 text-xs space-y-1">
                <p className="font-bold text-amber-800 dark:text-amber-300">
                  Dev Email Stub Preview
                </p>
                <a href={devPreviewUrl} className="text-indigo-600 dark:text-indigo-400 underline break-all">
                  Open password reset link
                </a>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

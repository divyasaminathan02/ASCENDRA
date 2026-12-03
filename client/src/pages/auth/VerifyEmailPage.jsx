import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import { Button, Card, CardContent } from '@/components/ui';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState(token ? 'verifying' : 'missing');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) return;
    api
      .post('/auth/verify-email', { token })
      .then((res) => {
        setStatus('success');
        setMessage(res.data?.data?.message || 'Your email is now verified.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(getApiErrorMessage(err));
      });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-12 bg-[var(--bg-canvas)]">
      <div className="w-full max-w-md space-y-6 text-center">
        <Link to="/" className="inline-block">
          <AscendraLogo size="lg" showTagline />
        </Link>
        <Card>
          <CardContent className="p-8 space-y-4">
            {status === 'verifying' && <p className="text-sm font-medium">Verifying your email...</p>}
            {status === 'success' && (
              <>
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <h1 className="text-xl font-bold">Email Verified!</h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">{message}</p>
                <Link to="/dashboard" className="inline-block">
                  <Button>Go to Dashboard</Button>
                </Link>
              </>
            )}
            {(status === 'error' || status === 'missing') && (
              <>
                <XCircle className="h-10 w-10 text-red-500 mx-auto" />
                <h1 className="text-xl font-bold">Verification link invalid</h1>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {message || 'This verification link is missing or expired.'}
                </p>
                <Link to="/login" className="inline-block">
                  <Button variant="outline">Return to Sign in</Button>
                </Link>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

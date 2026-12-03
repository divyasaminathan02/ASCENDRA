import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Globe, Mail, Save, ShieldCheck } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
  useToast,
} from '@/components/ui';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  department: z.string().max(80).optional(),
  graduationYear: z.coerce.number().int().min(1990).max(2040).optional().or(z.literal('')),
  cgpa: z.coerce.number().min(0).max(10).optional().or(z.literal('')),
  bio: z.string().max(500).optional(),
  skillsText: z.string().optional(),
  targetRolesText: z.string().optional(),
  linkedin: z.string().optional(),
  github: z.string().optional(),
  portfolio: z.string().optional(),
  leetcode: z.string().optional(),
  themePreference: z.enum(['light', 'dark', 'system']),
});

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { setTheme } = useTheme();
  const { toast } = useToast();
  const [verifyPreviewUrl, setVerifyPreviewUrl] = useState('');
  const [sendingVerify, setSendingVerify] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
  });

  useEffect(() => {
    if (!user) return;
    reset({
      name: user.name || '',
      department: user.department || '',
      graduationYear: user.graduationYear || '',
      cgpa: user.cgpa ?? '',
      bio: user.bio || '',
      skillsText: (user.skills || []).join(', '),
      targetRolesText: (user.targetRoles || []).join(', '),
      linkedin: user.links?.linkedin || '',
      github: user.links?.github || '',
      portfolio: user.links?.portfolio || '',
      leetcode: user.links?.leetcode || '',
      themePreference: user.themePreference || 'light',
    });
  }, [user, reset]);

  const onSubmit = async (values) => {
    try {
      const payload = {
        name: values.name,
        department: values.department || '',
        graduationYear: values.graduationYear ? Number(values.graduationYear) : null,
        cgpa: values.cgpa !== '' && values.cgpa !== undefined ? Number(values.cgpa) : null,
        bio: values.bio || '',
        skills: (values.skillsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        targetRoles: (values.targetRolesText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        links: {
          linkedin: values.linkedin || '',
          github: values.github || '',
          portfolio: values.portfolio || '',
          leetcode: values.leetcode || '',
        },
        themePreference: values.themePreference,
      };

      const { data } = await api.patch('/profile', payload);
      setUser(data.data);
      setTheme(values.themePreference, false);
      toast({
        title: 'Profile saved',
        description: 'Your placement profile and preferences are up to date.',
        type: 'success',
      });
    } catch (err) {
      toast({ title: 'Could not save profile', description: getApiErrorMessage(err), type: 'error' });
    }
  };

  const handleSendVerification = async () => {
    setSendingVerify(true);
    try {
      const { data } = await api.post('/auth/send-verification');
      if (data?.data?.devPreviewUrl) {
        setVerifyPreviewUrl(data.data.devPreviewUrl);
      }
      toast({ title: 'Verification prepared', description: data?.data?.message, type: 'success' });
    } catch (err) {
      toast({ title: 'Verification failed', description: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSendingVerify(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight">My Profile</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Keep your skills, target roles, and links current so your readiness score stays accurate.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="primary" className="uppercase">
            {user?.role}
          </Badge>
          {user?.isEmailVerified ? (
            <Badge variant="success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Email Verified
            </Badge>
          ) : (
            <Button
              size="sm"
              variant="amber"
              loading={sendingVerify}
              onClick={handleSendVerification}
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              Verify Email
            </Button>
          )}
        </div>
      </div>

      {verifyPreviewUrl && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/30 p-4 text-sm">
          <p className="font-bold text-amber-800 dark:text-amber-300">
            Dev Email Verification Stub Ready
          </p>
          <a href={verifyPreviewUrl} className="text-indigo-600 dark:text-indigo-400 underline break-all">
            Click here to verify {user?.email}
          </a>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Academic & Role Details</CardTitle>
            <CardDescription>Scoped to {user?.college?.name}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Full name" error={errors.name?.message} {...register('name')} />
              <Input label="Department" placeholder="Computer Science" {...register('department')} />
              <Input label="Graduation year" type="number" placeholder="2027" {...register('graduationYear')} />
              <Input label="Current CGPA (out of 10)" type="number" step="0.01" placeholder="8.5" {...register('cgpa')} />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="bio-textarea"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Short intro / bio
              </label>
              <textarea
                id="bio-textarea"
                rows={3}
                placeholder="Tell recruiters and alumni what you are excited to build..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/90 p-3 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                {...register('bio')}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                label="Skills (comma-separated)"
                placeholder="React, Node.js, SQL, DSA"
                {...register('skillsText')}
              />
              <Input
                label="Target roles (comma-separated)"
                placeholder="Full-Stack Developer, Data Analyst"
                {...register('targetRolesText')}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              Portfolio & Links
            </CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <Input label="LinkedIn URL" placeholder="https://linkedin.com/in/..." {...register('linkedin')} />
            <Input label="GitHub URL" placeholder="https://github.com/..." {...register('github')} />
            <Input label="Portfolio URL" placeholder="https://..." {...register('portfolio')} />
            <Input label="LeetCode / Coding Profile" placeholder="https://leetcode.com/..." {...register('leetcode')} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              Appearance Preference
            </CardTitle>
          </CardHeader>
          <CardContent className="max-w-xs">
            <Select
              label="Theme mode"
              options={[
                { value: 'light', label: 'Light mode' },
                { value: 'dark', label: 'Dark mode' },
                { value: 'system', label: 'Match system' },
              ]}
              {...register('themePreference')}
            />
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={isSubmitting}>
            <Save className="h-4 w-4" aria-hidden="true" />
            Save profile
          </Button>
        </div>
      </form>
    </div>
  );
}

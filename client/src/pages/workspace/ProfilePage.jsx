import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CheckCircle2, Globe, Mail, Plus, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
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
  headline: z.string().max(180).optional(),
  location: z.string().max(120).optional(),
  avatarUrl: z.string().optional(),
  coverImageUrl: z.string().optional(),
  interestedDegree: z.string().max(100).optional(),
  interestedDepartment: z.string().max(100).optional(),
  expectedAdmissionYear: z.coerce.number().int().min(2020).max(2040).optional().or(z.literal('')),
  degree: z.string().max(100).optional(),
  department: z.string().max(100).optional(),
  admissionYear: z.coerce.number().int().min(1980).max(2040).optional().or(z.literal('')),
  graduationYear: z.coerce.number().int().min(1980).max(2040).optional().or(z.literal('')),
  currentAcademicYear: z.string().max(40).optional(),
  currentSemester: z.string().max(40).optional(),
  cgpa: z.coerce.number().min(0).max(10).optional().or(z.literal('')),
  currentCompany: z.string().max(140).optional(),
  currentJobRole: z.string().max(120).optional(),
  isOpenToMentor: z.boolean().optional(),
  bio: z.string().max(800).optional(),
  skillsText: z.string().optional(),
  targetRolesText: z.string().optional(),
  linkedin: z.string().optional(),
  github: z.string().optional(),
  portfolio: z.string().optional(),
  leetcode: z.string().optional(),
  profileVisibility: z.enum(['public', 'college', 'connections']),
  showEmailToConnections: z.boolean(),
  themePreference: z.enum(['light', 'dark', 'system']),
});

export function ProfilePage() {
  const { user, setUser } = useAuth();
  const { setTheme } = useTheme();
  const { toast } = useToast();
  const [verifyPreviewUrl, setVerifyPreviewUrl] = useState('');
  const [sendingVerify, setSendingVerify] = useState(false);

  const [projects, setProjects] = useState([]);
  const [internships, setInternships] = useState([]);
  const [certifications, setCertifications] = useState([]);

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
    setProjects(user.projects || []);
    setInternships(user.internships || []);
    setCertifications(user.certifications || []);
    reset({
      name: user.name || '',
      headline: user.headline || '',
      location: user.location || '',
      avatarUrl: user.avatarUrl || '',
      coverImageUrl: user.coverImageUrl || '',
      interestedDegree: user.interestedDegree || '',
      interestedDepartment: user.interestedDepartment || '',
      expectedAdmissionYear: user.expectedAdmissionYear || '',
      degree: user.degree || '',
      department: user.department || '',
      admissionYear: user.admissionYear || '',
      graduationYear: user.graduationYear || '',
      currentAcademicYear: user.currentAcademicYear || '',
      currentSemester: user.currentSemester || '',
      cgpa: user.cgpa ?? '',
      currentCompany: user.currentCompany || '',
      currentJobRole: user.currentJobRole || '',
      isOpenToMentor: Boolean(user.isOpenToMentor),
      bio: user.bio || '',
      skillsText: (user.skills || []).join(', '),
      targetRolesText: (user.targetRoles || []).join(', '),
      linkedin: user.links?.linkedin || '',
      github: user.links?.github || '',
      portfolio: user.links?.portfolio || '',
      leetcode: user.links?.leetcode || '',
      profileVisibility: user.privacySettings?.profileVisibility || 'public',
      showEmailToConnections: Boolean(user.privacySettings?.showEmailToConnections),
      themePreference: user.themePreference || 'dark',
    });
  }, [user, reset]);

  const onSubmit = async (values) => {
    try {
      const payload = {
        name: values.name,
        headline: values.headline || '',
        location: values.location || '',
        avatarUrl: values.avatarUrl || '',
        coverImageUrl: values.coverImageUrl || '',
        interestedDegree: values.interestedDegree || '',
        interestedDepartment: values.interestedDepartment || '',
        expectedAdmissionYear: values.expectedAdmissionYear ? Number(values.expectedAdmissionYear) : null,
        degree: values.degree || '',
        department: values.department || '',
        admissionYear: values.admissionYear ? Number(values.admissionYear) : null,
        graduationYear: values.graduationYear ? Number(values.graduationYear) : null,
        currentAcademicYear: values.currentAcademicYear || '',
        currentSemester: values.currentSemester || '',
        cgpa: values.cgpa !== '' && values.cgpa !== undefined ? Number(values.cgpa) : null,
        currentCompany: values.currentCompany || '',
        currentJobRole: values.currentJobRole || '',
        isOpenToMentor: Boolean(values.isOpenToMentor),
        bio: values.bio || '',
        skills: (values.skillsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        targetRoles: (values.targetRolesText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        projects: projects.filter((p) => p.title?.trim()),
        internships: internships.filter((i) => i.company?.trim()),
        certifications: certifications.filter((c) => c.name?.trim()),
        links: {
          linkedin: values.linkedin || '',
          github: values.github || '',
          portfolio: values.portfolio || '',
          leetcode: values.leetcode || '',
        },
        privacySettings: {
          profileVisibility: values.profileVisibility,
          showEmailToConnections: Boolean(values.showEmailToConnections),
          allowMentorshipRequests: true,
        },
        themePreference: values.themePreference,
      };

      const { data } = await api.patch('/profile', payload);
      setUser(data.data);
      setTheme(values.themePreference, false);
      toast({
        title: 'Profile updated',
        description: 'Your LinkedIn-style student profile & privacy settings are saved.',
        type: 'success',
      });
    } catch (err) {
      toast({
        title: 'Could not save profile',
        description: getApiErrorMessage(err),
        type: 'error',
      });
    }
  };

  const handleResendVerification = async () => {
    setSendingVerify(true);
    try {
      const { data } = await api.post('/auth/send-verification');
      if (data.data?.verificationPreviewUrl) {
        setVerifyPreviewUrl(data.data.verificationPreviewUrl);
      }
      toast({ title: 'Verification link prepared', type: 'info' });
    } catch (err) {
      toast({ title: 'Unable to send link', description: getApiErrorMessage(err), type: 'error' });
    } finally {
      setSendingVerify(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-editorial text-3xl font-semibold tracking-tight">
          Profile, Portfolio & Privacy
        </h1>
        <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
          Keep your academic details, projects, internships, and visibility controls updated across
          the ASCENDRA student ecosystem.
        </p>
      </div>

      {/* Email Verification Banner */}
      <Card>
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {user?.isEmailVerified ? (
              <CheckCircle2 className="h-5 w-5 text-[#79B88E]" />
            ) : (
              <Mail className="h-5 w-5 text-[#D5C4A1]" />
            )}
            <div>
              <p className="text-sm font-bold">{user?.email}</p>
              <p className="text-xs text-[#82715D]">
                {user?.isEmailVerified
                  ? 'Email verified — your account notifications are active.'
                  : 'Email verification stub active — click to generate your preview link.'}
              </p>
            </div>
          </div>
          {!user?.isEmailVerified && (
            <Button size="sm" variant="outline" loading={sendingVerify} onClick={handleResendVerification}>
              Verify Email
            </Button>
          )}
        </CardContent>
        {verifyPreviewUrl && (
          <div className="px-5 pb-4 text-xs text-[#82715D]">
            Preview link:{' '}
            <a href={verifyPreviewUrl} className="underline text-[#D5C4A1]">
              {verifyPreviewUrl}
            </a>
          </div>
        )}
      </Card>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Identity, Academic Stage & Career Details</CardTitle>
            <CardDescription>
              {user?.college?.name
                ? `Connected College: ${user.college.name}`
                : 'Exploring Universities (Incoming Student)'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Full Name" error={errors.name?.message} {...register('name')} />
              <Input label="Headline" placeholder="B.Tech CSE '27 | Building distributed web systems" {...register('headline')} />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <Input label="Location" placeholder="Chennai, India" {...register('location')} />
              <Input label="Avatar Image URL (optional)" placeholder="https://..." {...register('avatarUrl')} />
              <Input label="Cover Banner URL (optional)" placeholder="https://..." {...register('coverImageUrl')} />
            </div>

            {user?.role === 'incoming_student' ? (
              <div className="grid sm:grid-cols-3 gap-4">
                <Input label="Interested Degree" {...register('interestedDegree')} />
                <Input label="Interested Department" {...register('interestedDepartment')} />
                <Input label="Expected Admission Year" type="number" {...register('expectedAdmissionYear')} />
              </div>
            ) : (
              <div className="grid sm:grid-cols-3 gap-4">
                <Input label="Degree" {...register('degree')} />
                <Input label="Department" {...register('department')} />
                <Input label="Graduation Year" type="number" {...register('graduationYear')} />
                <Input label="Current Academic Year" placeholder="3rd Year" {...register('currentAcademicYear')} />
                <Input label="Semester" placeholder="Sem 6" {...register('currentSemester')} />
                <Input label="CGPA (0–10, private)" type="number" step="0.01" {...register('cgpa')} />
              </div>
            )}

            {user?.role === 'alumni' && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#D5C4A1]/15">
                <Input label="Current Company" placeholder="e.g., Zoho, Razorpay" {...register('currentCompany')} />
                <Input label="Current Role" placeholder="Software Engineer" {...register('currentJobRole')} />
                <label className="sm:col-span-2 flex items-center gap-2 text-sm">
                  <input type="checkbox" {...register('isOpenToMentor')} />
                  <span>Open to Mentor current college students</span>
                </label>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#5A4D3E] dark:text-[#D5C4A1]/90">
                About
              </label>
              <textarea
                rows={3}
                className="w-full rounded-xl border border-[#82715D]/35 dark:border-[#D5C4A1]/20 bg-[#FFFDF8] dark:bg-[#171613]/90 p-3 text-sm"
                placeholder="Share your engineering focus, coursework, or placement goals..."
                {...register('bio')}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="Skills (comma-separated)" placeholder="React, Node.js, DSA, SQL" {...register('skillsText')} />
              <Input label="Target Roles (comma-separated)" placeholder="SDE, Data Analyst" {...register('targetRolesText')} />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input label="LinkedIn URL" leftIcon={Globe} {...register('linkedin')} />
              <Input label="GitHub URL" leftIcon={Globe} {...register('github')} />
              <Input label="Portfolio URL" leftIcon={Globe} {...register('portfolio')} />
              <Input label="LeetCode / Coding Profile" leftIcon={Globe} {...register('leetcode')} />
            </div>
          </CardContent>
        </Card>

        {/* Projects, Internships & Certifications */}
        <Card>
          <CardHeader>
            <CardTitle>Projects, Internships & Certifications</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#D5C4A1]">Projects</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setProjects((p) => [...p, { title: '', description: '', url: '' }])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Project
                </Button>
              </div>
              {projects.map((p, idx) => (
                <div key={idx} className="grid sm:grid-cols-12 gap-2 items-center">
                  <Input
                    placeholder="Project title"
                    value={p.title}
                    onChange={(e) =>
                      setProjects((arr) =>
                        arr.map((it, i) => (i === idx ? { ...it, title: e.target.value } : it))
                      )
                    }
                    className="sm:col-span-4"
                  />
                  <Input
                    placeholder="Summary"
                    value={p.description}
                    onChange={(e) =>
                      setProjects((arr) =>
                        arr.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                      )
                    }
                    className="sm:col-span-7"
                  />
                  <button
                    type="button"
                    onClick={() => setProjects((arr) => arr.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 text-[#82715D] hover:text-[#E07D75]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#D5C4A1]">Internships</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setInternships((p) => [...p, { company: '', role: '', duration: '', description: '' }])
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add Internship
                </Button>
              </div>
              {internships.map((it, idx) => (
                <div key={idx} className="grid sm:grid-cols-12 gap-2 items-center">
                  <Input
                    placeholder="Company"
                    value={it.company}
                    onChange={(e) =>
                      setInternships((arr) =>
                        arr.map((item, i) => (i === idx ? { ...item, company: e.target.value } : item))
                      )
                    }
                    className="sm:col-span-4"
                  />
                  <Input
                    placeholder="Role"
                    value={it.role}
                    onChange={(e) =>
                      setInternships((arr) =>
                        arr.map((item, i) => (i === idx ? { ...item, role: e.target.value } : item))
                      )
                    }
                    className="sm:col-span-4"
                  />
                  <Input
                    placeholder="Duration"
                    value={it.duration}
                    onChange={(e) =>
                      setInternships((arr) =>
                        arr.map((item, i) => (i === idx ? { ...item, duration: e.target.value } : item))
                      )
                    }
                    className="sm:col-span-3"
                  />
                  <button
                    type="button"
                    onClick={() => setInternships((arr) => arr.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 text-[#82715D] hover:text-[#E07D75]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#D5C4A1]">Certifications</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setCertifications((c) => [...c, { name: '', issuer: '', year: 2026 }])}
                >
                  <Plus className="h-3.5 w-3.5" /> Add Certification
                </Button>
              </div>
              {certifications.map((c, idx) => (
                <div key={idx} className="grid sm:grid-cols-12 gap-2 items-center">
                  <Input
                    placeholder="Certification name"
                    value={c.name}
                    onChange={(e) =>
                      setCertifications((arr) =>
                        arr.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                      )
                    }
                    className="sm:col-span-6"
                  />
                  <Input
                    placeholder="Issuer"
                    value={c.issuer}
                    onChange={(e) =>
                      setCertifications((arr) =>
                        arr.map((item, i) => (i === idx ? { ...item, issuer: e.target.value } : item))
                      )
                    }
                    className="sm:col-span-5"
                  />
                  <button
                    type="button"
                    onClick={() => setCertifications((arr) => arr.filter((_, i) => i !== idx))}
                    className="sm:col-span-1 text-[#82715D] hover:text-[#E07D75]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Privacy & Appearance */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#D5C4A1]" /> Privacy & Appearance
            </CardTitle>
          </CardHeader>
          <CardContent className="grid sm:grid-cols-2 gap-4">
            <Select
              label="Profile Visibility"
              options={[
                { value: 'public', label: 'Public (Students & Alumni across ASCENDRA)' },
                { value: 'college', label: 'Same College Only' },
                { value: 'connections', label: 'Accepted Connections Only' },
              ]}
              {...register('profileVisibility')}
            />
            <Select
              label="Theme Preference"
              options={[
                { value: 'dark', label: 'Obsidian Editorial (Dark)' },
                { value: 'light', label: 'Editorial Parchment (Light)' },
                { value: 'system', label: 'Match System' },
              ]}
              {...register('themePreference')}
            />
            <label className="sm:col-span-2 flex items-center gap-2 text-sm">
              <input type="checkbox" {...register('showEmailToConnections')} />
              <span>Allow accepted connections to see my email address (hidden by default)</span>
            </label>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" loading={isSubmitting}>
            <Save className="h-4 w-4" /> Save Profile Changes
          </Button>
        </div>
      </form>
    </div>
  );
}

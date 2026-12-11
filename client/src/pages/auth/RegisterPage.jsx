import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import {
  Briefcase,
  Compass,
  GraduationCap,
  Link2,
  Lock,
  Mail,
  MapPin,
  User,
  Users,
} from 'lucide-react';
import { api, getApiErrorMessage } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import { AscendraLogo } from '@/components/brand/AscendraLogo';
import {
  Button,
  Card,
  CardContent,
  CollegeSearchSelect,
  Input,
  useToast,
} from '@/components/ui';

const CATEGORIES = [
  {
    id: 'incoming_student',
    label: 'Incoming Student',
    subtitle: 'Exploring colleges & planning admission',
    icon: Compass,
  },
  {
    id: 'student',
    label: 'Current Student',
    subtitle: 'Enrolled & preparing for placements',
    icon: GraduationCap,
  },
  {
    id: 'alumni',
    label: 'Alumni',
    subtitle: 'Graduated & mentoring students',
    icon: Users,
  },
];

const optionalNumber = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : v),
  z.coerce.number().int().min(1980).max(2040).optional()
);

const registerSchema = z
  .object({
    name: z.string().min(2, 'Please enter your full name'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Use at least 8 characters'),
    role: z.enum(['incoming_student', 'student', 'alumni']),
    collegeId: z.string().optional().default(''),
    interestedCollegeIds: z.array(z.string()).optional().default([]),
    interestedDegree: z.string().optional().default(''),
    interestedDepartment: z.string().optional().default(''),
    expectedAdmissionYear: optionalNumber,
    location: z.string().optional().default(''),
    degree: z.string().optional().default(''),
    department: z.string().optional().default(''),
    admissionYear: optionalNumber,
    graduationYear: optionalNumber,
    currentAcademicYear: z.string().optional().default(''),
    currentSemester: z.string().optional().default(''),
    currentCompany: z.string().optional().default(''),
    currentJobRole: z.string().optional().default(''),
    isOpenToMentor: z.boolean().optional().default(false),
    linkedin: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    if ((data.role === 'student' || data.role === 'alumni') && !data.collegeId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['collegeId'],
        message:
          data.role === 'alumni'
            ? 'Please select your graduated college'
            : 'Please select your enrolled college',
      });
    }
  });

export function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeCategory, setActiveCategory] = useState('student');
  const [collegeSearch, setCollegeSearch] = useState('');

  const {
    data: colleges = [],
    isLoading: loadingColleges,
    isFetching: fetchingColleges,
    isError: collegesError,
    refetch: refetchColleges,
  } = useQuery({
    queryKey: ['public-colleges', collegeSearch],
    queryFn: async () => {
      const { data } = await api.get('/auth/colleges', {
        params: collegeSearch ? { search: collegeSearch, limit: 80 } : undefined,
      });
      return data.data;
    },
    retry: 3,
    retryDelay: 800,
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  const {
    register,
    control,
    setValue,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: '',
      email: '',
      password: '',
      role: 'student',
      collegeId: '',
      interestedCollegeIds: [],
      interestedDegree: 'B.Tech',
      interestedDepartment: 'Computer Science',
      expectedAdmissionYear: 2027,
      location: '',
      degree: 'B.Tech',
      department: 'Computer Science',
      admissionYear: 2023,
      graduationYear: 2027,
      currentAcademicYear: '3rd Year',
      currentSemester: 'Semester 6',
      currentCompany: '',
      currentJobRole: '',
      isOpenToMentor: true,
      linkedin: '',
    },
  });

  const selectCategory = (catId) => {
    setActiveCategory(catId);
    setValue('role', catId, { shouldValidate: true });
    if (catId === 'incoming_student') {
      setValue('collegeId', '');
    }
  };

  const onSubmit = async (values) => {
    try {
      const res = await registerUser(values);
      toast({
        title: 'Welcome to ASCENDRA!',
        description: res.verificationPreviewUrl
          ? 'Account created cleanly. Verification link prepared.'
          : 'Your workspace is ready. Rise ready!',
        type: 'success',
      });
      navigate(values.role === 'incoming_student' ? '/colleges' : '/dashboard', { replace: true });
    } catch (err) {
      toast({
        title: 'Could not create account',
        description: getApiErrorMessage(err),
        type: 'error',
      });
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Left Architectural Editorial Panel */}
      <div className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#171613] text-[#E9E1D3] p-10 flex-col justify-between">
        <img
          src="/images/campus-library.jpg"
          alt="University campus architecture"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#171613] via-[#171613]/75 to-[#171613]/55"
        />
        <div className="relative z-10">
          <Link to="/" aria-label="Back to ASCENDRA Home">
            <AscendraLogo size="lg" showTagline lightText />
          </Link>
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D5C4A1]">
            Student Career Ecosystem
          </p>
          <h2 className="font-editorial text-4xl font-semibold leading-tight text-[#E9E1D3]">
            One connected journey from admission to final offer.
          </h2>
          <p className="text-sm text-[#C8BCA8] leading-relaxed">
            Whether you are shortlisting colleges, preparing for campus interviews, or returning as
            an alumnus mentor, ASCENDRA adapts to your stage.
          </p>
        </div>

        <p className="relative z-10 text-xs text-[#82715D]">
          ASCENDRA — Rise ready. • Student-only ecosystem
        </p>
      </div>

      {/* Right Dynamic Registration Studio */}
      <div className="lg:col-span-7 flex items-center justify-center px-4 sm:px-8 py-10">
        <div className="w-full max-w-xl space-y-6">
          <div className="lg:hidden text-center">
            <Link to="/" className="inline-block">
              <AscendraLogo size="lg" showTagline />
            </Link>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-editorial text-3xl font-semibold tracking-tight">
              Join ASCENDRA
            </h1>
            <p className="text-sm text-[#5A4D3E] dark:text-[#A99B87]">
              Select your student stage below — fields tailor automatically to your journey.
            </p>
          </div>

          {/* Exact 3 Student Ecosystem Categories */}
          <div
            role="radiogroup"
            aria-label="Choose your student category"
            className="grid sm:grid-cols-3 gap-2.5"
          >
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const isSelected = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => selectCategory(cat.id)}
                  aria-pressed={isSelected}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    isSelected
                      ? 'border-[#82715D] dark:border-[#D5C4A1] bg-[#D5C4A1]/20 dark:bg-[#302B25] shadow-sm'
                      : 'border-[#82715D]/25 dark:border-[#D5C4A1]/15 bg-[#FAF6EE] dark:bg-[#211D19] hover:border-[#D5C4A1]/40'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 mb-2 ${
                      isSelected ? 'text-[#82715D] dark:text-[#D5C4A1]' : 'text-[#82715D]'
                    }`}
                  />
                  <p className="text-sm font-bold text-[#171613] dark:text-[#E9E1D3]">
                    {cat.label}
                  </p>
                  <p className="text-[11px] text-[#5A4D3E] dark:text-[#A99B87] mt-0.5 leading-snug">
                    {cat.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          <Card>
            <CardContent className="p-6">
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="grid sm:grid-cols-2 gap-4">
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
                </div>

                <Input
                  label="Password"
                  type="password"
                  placeholder="At least 8 characters"
                  leftIcon={Lock}
                  error={errors.password?.message}
                  {...register('password')}
                />

                {/* A. INCOMING STUDENT FIELDS */}
                {activeCategory === 'incoming_student' && (
                  <>
                    <Controller
                      name="interestedCollegeIds"
                      control={control}
                      render={({ field }) => (
                        <CollegeSearchSelect
                          label="Interested / Shortlisted Colleges (optional)"
                          colleges={colleges}
                          isLoading={loadingColleges}
                          isFetching={fetchingColleges}
                          isError={collegesError}
                          onRetry={refetchColleges}
                          onSearchChange={setCollegeSearch}
                          multiple
                          value={field.value}
                          onChange={field.onChange}
                          placeholder="Search colleges you plan to explore or shortlist..."
                          hint="No enrolled college required — shortlist institutions and compare placements."
                        />
                      )}
                    />
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        label="Interested Degree / Programme"
                        placeholder="B.Tech / M.Tech / Dual Degree"
                        leftIcon={GraduationCap}
                        {...register('interestedDegree')}
                      />
                      <Input
                        label="Interested Department"
                        placeholder="Computer Science"
                        {...register('interestedDepartment')}
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        label="Expected Admission Year"
                        type="number"
                        placeholder="2027"
                        {...register('expectedAdmissionYear')}
                      />
                      <Input
                        label="Location (optional)"
                        placeholder="Chennai, India"
                        leftIcon={MapPin}
                        {...register('location')}
                      />
                    </div>
                  </>
                )}

                {/* B. CURRENT STUDENT FIELDS */}
                {activeCategory === 'student' && (
                  <>
                    <Controller
                      name="collegeId"
                      control={control}
                      render={({ field }) => (
                        <CollegeSearchSelect
                          label="Enrolled College"
                          colleges={colleges}
                          isLoading={loadingColleges}
                          isFetching={fetchingColleges}
                          isError={collegesError}
                          onRetry={refetchColleges}
                          onSearchChange={setCollegeSearch}
                          value={field.value}
                          onChange={field.onChange}
                          error={errors.collegeId?.message}
                          placeholder="Search your university or college by name or city..."
                        />
                      )}
                    />
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        label="Degree"
                        placeholder="B.Tech"
                        leftIcon={GraduationCap}
                        {...register('degree')}
                      />
                      <Input
                        label="Department"
                        placeholder="Computer Science"
                        {...register('department')}
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                      <Input
                        label="Admission Year"
                        type="number"
                        placeholder="2023"
                        {...register('admissionYear')}
                      />
                      <Input
                        label="Grad Year"
                        type="number"
                        placeholder="2027"
                        {...register('graduationYear')}
                      />
                      <Input
                        label="Academic Year"
                        placeholder="3rd Year"
                        {...register('currentAcademicYear')}
                      />
                      <Input
                        label="Semester"
                        placeholder="Sem 6"
                        {...register('currentSemester')}
                      />
                    </div>
                    <Input
                      label="LinkedIn Profile (optional)"
                      placeholder="https://linkedin.com/in/your-handle"
                      leftIcon={Link2}
                      {...register('linkedin')}
                    />
                  </>
                )}

                {/* C. ALUMNI FIELDS */}
                {activeCategory === 'alumni' && (
                  <>
                    <Controller
                      name="collegeId"
                      control={control}
                      render={({ field }) => (
                        <CollegeSearchSelect
                          label="Graduated College"
                          colleges={colleges}
                          isLoading={loadingColleges}
                          isFetching={fetchingColleges}
                          isError={collegesError}
                          onRetry={refetchColleges}
                          onSearchChange={setCollegeSearch}
                          value={field.value}
                          onChange={field.onChange}
                          error={errors.collegeId?.message}
                          placeholder="Search the college you graduated from..."
                        />
                      )}
                    />
                    <div className="grid sm:grid-cols-3 gap-3">
                      <Input label="Degree" placeholder="B.Tech" {...register('degree')} />
                      <Input
                        label="Department"
                        placeholder="Computer Science"
                        {...register('department')}
                      />
                      <Input
                        label="Graduation Year"
                        type="number"
                        placeholder="2024"
                        {...register('graduationYear')}
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <Input
                        label="Current Company (optional)"
                        placeholder="Microsoft, Zoho, Razorpay..."
                        leftIcon={Briefcase}
                        {...register('currentCompany')}
                      />
                      <Input
                        label="Current Role (optional)"
                        placeholder="Software Engineer"
                        {...register('currentJobRole')}
                      />
                    </div>
                    <Input
                      label="LinkedIn Profile (optional)"
                      placeholder="https://linkedin.com/in/your-handle"
                      leftIcon={Link2}
                      {...register('linkedin')}
                    />
                    <label className="flex items-center gap-2.5 text-sm text-[#3E362C] dark:text-[#C8BCA8] pt-1">
                      <input
                        type="checkbox"
                        className="rounded border-[#82715D] text-[#D5C4A1]"
                        {...register('isOpenToMentor')}
                      />
                      <span>Make my profile open for mentoring current college students</span>
                    </label>
                  </>
                )}

                <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
                  Create ASCENDRA Account
                </Button>
              </form>

              <p className="mt-5 text-center text-sm text-[#5A4D3E] dark:text-[#A99B87]">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[#82715D] dark:text-[#D5C4A1] hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

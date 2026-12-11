import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { PublicOrWorkspaceLayout } from '@/components/layout/PublicOrWorkspaceLayout';
import { ProtectedRoute } from '@/components/routing/ProtectedRoute';
import { RoleGuard } from '@/components/routing/RoleGuard';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] })));

const DashboardPage = lazyNamed(() => import('@/pages/workspace/DashboardPage'), 'DashboardPage');
const ProfilePage = lazyNamed(() => import('@/pages/workspace/ProfilePage'), 'ProfilePage');
const PublicProfilePage = lazyNamed(
  () => import('@/pages/workspace/PublicProfilePage'),
  'PublicProfilePage'
);
const CollegesPage = lazyNamed(() => import('@/pages/workspace/CollegesPage'), 'CollegesPage');
const CollegeDetailPage = lazyNamed(
  () => import('@/pages/workspace/CollegeDetailPage'),
  'CollegeDetailPage'
);
const CollegeComparePage = lazyNamed(
  () => import('@/pages/workspace/CollegeComparePage'),
  'CollegeComparePage'
);
const CommunityPage = lazyNamed(() => import('@/pages/workspace/CommunityPage'), 'CommunityPage');
const AssessmentsPage = lazyNamed(
  () => import('@/pages/workspace/AssessmentsPage'),
  'AssessmentsPage'
);
const CompaniesPage = lazyNamed(() => import('@/pages/workspace/CompaniesPage'), 'CompaniesPage');
const CompanyDetailPage = lazyNamed(
  () => import('@/pages/workspace/CompanyDetailPage'),
  'CompanyDetailPage'
);
const CollegeAnalyticsPage = lazyNamed(
  () => import('@/pages/workspace/CollegeAnalyticsPage'),
  'CollegeAnalyticsPage'
);
const DrivesPage = lazyNamed(() => import('@/pages/workspace/DrivesPage'), 'DrivesPage');
const ExperiencesPage = lazyNamed(
  () => import('@/pages/workspace/ExperiencesPage'),
  'ExperiencesPage'
);
const ResumePage = lazyNamed(() => import('@/pages/workspace/ResumePage'), 'ResumePage');
const ReadinessPage = lazyNamed(() => import('@/pages/workspace/ReadinessPage'), 'ReadinessPage');
const InterviewsPage = lazyNamed(
  () => import('@/pages/workspace/InterviewsPage'),
  'InterviewsPage'
);
const LiveInterviewPage = lazyNamed(
  () => import('@/pages/live-interview/LiveInterviewPage'),
  'LiveInterviewPage'
);
const EnglishPage = lazyNamed(() => import('@/pages/workspace/EnglishPage'), 'EnglishPage');
const AiAnalyticsPage = lazyNamed(
  () => import('@/pages/workspace/AiAnalyticsPage'),
  'AiAnalyticsPage'
);
const StudyPlanPage = lazyNamed(() => import('@/pages/workspace/StudyPlanPage'), 'StudyPlanPage');
const NotificationsPage = lazyNamed(
  () => import('@/pages/workspace/NotificationsPage'),
  'NotificationsPage'
);
const AdminCollegePage = lazyNamed(
  () => import('@/pages/workspace/AdminCollegePage'),
  'AdminCollegePage'
);
const KnowledgeBasePage = lazyNamed(
  () => import('@/pages/workspace/KnowledgeBasePage'),
  'KnowledgeBasePage'
);
const SuperadminCollegesPage = lazyNamed(
  () => import('@/pages/workspace/SuperadminCollegesPage'),
  'SuperadminCollegesPage'
);

function RouteLoadingFallback() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center text-sm text-[#82715D]">
      Loading workspace view...
    </div>
  );
}

function GuestOnlyRoute({ children }) {
  const { isAuthenticated, isInitializing, user } = useAuth();
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-[#82715D]">
        Checking session...
      </div>
    );
  }
  if (isAuthenticated) {
    return (
      <Navigate to={user?.role === 'incoming_student' ? '/colleges' : '/dashboard'} replace />
    );
  }
  return children;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <GuestOnlyRoute>
                <LoginPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestOnlyRoute>
                <RegisterPage />
              </GuestOnlyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <GuestOnlyRoute>
                <ForgotPasswordPage />
              </GuestOnlyRoute>
            }
          />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />

          {/* Publicly browsable Discovery, Community & Alumni Experiences (seamless in AppShell once signed in) */}
          <Route element={<PublicOrWorkspaceLayout />}>
            <Route path="/colleges" element={<CollegesPage />} />
            <Route path="/colleges/compare" element={<CollegeComparePage />} />
            <Route path="/colleges/:id" element={<CollegeDetailPage />} />
            <Route path="/community" element={<CommunityPage />} />
            <Route path="/experiences" element={<ExperiencesPage />} />
          </Route>

          {/* Authenticated Student, Alumni & Admin Workspace */}
          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/profile/:id" element={<PublicProfilePage />} />
              <Route path="/companies" element={<CompaniesPage />} />
              <Route path="/companies/:id" element={<CompanyDetailPage />} />
              <Route path="/analytics" element={<CollegeAnalyticsPage />} />
              <Route path="/assessments" element={<AssessmentsPage />} />
              <Route path="/drives" element={<DrivesPage />} />
              <Route path="/resume" element={<ResumePage />} />
              <Route path="/ai/readiness" element={<ReadinessPage />} />
              <Route path="/interviews" element={<InterviewsPage />} />
              <Route path="/student/live-interview" element={<LiveInterviewPage initialView="setup" />} />
              <Route
                path="/student/live-interview/privacy"
                element={<LiveInterviewPage initialView="privacy" />}
              />
              <Route path="/ai/english" element={<EnglishPage />} />
              <Route path="/ai/analytics" element={<AiAnalyticsPage />} />
              <Route path="/study-plan" element={<StudyPlanPage />} />
              <Route path="/notifications" element={<NotificationsPage />} />

              <Route
                path="/admin/college"
                element={
                  <RoleGuard allowedRoles={['admin', 'superadmin']}>
                    <AdminCollegePage />
                  </RoleGuard>
                }
              />
              <Route
                path="/admin/knowledge-base"
                element={
                  <RoleGuard allowedRoles={['admin', 'superadmin']}>
                    <KnowledgeBasePage />
                  </RoleGuard>
                }
              />
              <Route
                path="/superadmin/colleges"
                element={
                  <RoleGuard allowedRoles={['superadmin']}>
                    <SuperadminCollegesPage />
                  </RoleGuard>
                }
              />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </MotionConfig>
  );
}

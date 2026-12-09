import { Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { useAuth } from '@/context/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { ProtectedRoute } from '@/components/routing/ProtectedRoute';
import { RoleGuard } from '@/components/routing/RoleGuard';
import { LandingPage } from '@/pages/LandingPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { DashboardPage } from '@/pages/workspace/DashboardPage';
import { ProfilePage } from '@/pages/workspace/ProfilePage';
import { CompaniesPage } from '@/pages/workspace/CompaniesPage';
import { CompanyDetailPage } from '@/pages/workspace/CompanyDetailPage';
import { CollegeAnalyticsPage } from '@/pages/workspace/CollegeAnalyticsPage';
import { DrivesPage } from '@/pages/workspace/DrivesPage';
import { ExperiencesPage } from '@/pages/workspace/ExperiencesPage';
import { ResumePage } from '@/pages/workspace/ResumePage';
import { ReadinessPage } from '@/pages/workspace/ReadinessPage';
import { InterviewsPage } from '@/pages/workspace/InterviewsPage';
import { LiveInterviewPage } from '@/pages/live-interview/LiveInterviewPage';
import { EnglishPage } from '@/pages/workspace/EnglishPage';
import { AiAnalyticsPage } from '@/pages/workspace/AiAnalyticsPage';
import { StudyPlanPage } from '@/pages/workspace/StudyPlanPage';
import { NotificationsPage } from '@/pages/workspace/NotificationsPage';
import { AdminCollegePage } from '@/pages/workspace/AdminCollegePage';
import { KnowledgeBasePage } from '@/pages/workspace/KnowledgeBasePage';
import { SuperadminCollegesPage } from '@/pages/workspace/SuperadminCollegesPage';

function GuestOnlyRoute({ children }) {
  const { isAuthenticated, isInitializing } = useAuth();
  if (isInitializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--bg-canvas)] text-sm text-slate-500">
        Checking session...
      </div>
    );
  }
  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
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

        <Route element={<ProtectedRoute />}>
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/companies/:id" element={<CompanyDetailPage />} />
            <Route path="/analytics" element={<CollegeAnalyticsPage />} />
            <Route path="/drives" element={<DrivesPage />} />
            <Route path="/experiences" element={<ExperiencesPage />} />
            <Route path="/resume" element={<ResumePage />} />
            <Route path="/ai/readiness" element={<ReadinessPage />} />
            <Route path="/interviews" element={<InterviewsPage />} />
            <Route path="/student/live-interview" element={<LiveInterviewPage initialView="setup" />} />
            <Route path="/student/live-interview/privacy" element={<LiveInterviewPage initialView="privacy" />} />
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
    </MotionConfig>
  );
}

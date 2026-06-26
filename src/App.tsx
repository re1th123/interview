import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import AuthGuard from './components/AuthGuard';
import GuestGuard from './components/GuestGuard';

// Base Pages
import JDUpload from './pages/JDUpload';
import PreInterviewSetup from './pages/PreInterviewSetup';
import Interview from './pages/Interview';
import Summary from './pages/Summary';
import DevStates from './pages/DevStates';
import HiringManagerReview from './pages/HiringManagerReview';
import CandidateComparison from './pages/CandidateComparison';
import PracticeJDUpload from './pages/PracticeJDUpload';
import PracticeQuestionReview from './pages/PracticeQuestionReview';
import PracticeConsent from './pages/PracticeConsent';
import PracticeSessionPage from './pages/PracticeSessionPage';
import PracticeReport from './pages/PracticeReport';
import PracticeHistory from './pages/PracticeHistory';

// Phase 19 Auth & Dashboard Pages
import Login from './pages/Login';
import Register from './pages/Register';
import ResetPassword from './pages/ResetPassword';
import InterviewerDashboard from './pages/InterviewerDashboard';
import HiringManagerDashboard from './pages/HiringManagerDashboard';
import CandidateDashboard from './pages/CandidateDashboard';

// Helper utilities for redirection
import useAuth from './hooks/useAuth';
import { getDashboardRoute } from './utils/authRouting';

function HomeRedirect() {
  const { role } = useAuth();
  if (!role) return <Navigate to="/login" replace />;
  return <Navigate to={getDashboardRoute(role)} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Guest routes (unauthenticated only) */}
        <Route path="/login" element={<GuestGuard><Login /></GuestGuard>} />
        <Route path="/register" element={<GuestGuard><Register /></GuestGuard>} />
        <Route path="/reset-password" element={<GuestGuard><ResetPassword /></GuestGuard>} />

        {/* Authenticated home redirect */}
        <Route path="/" element={<AuthGuard><HomeRedirect /></AuthGuard>} />

        {/* Interviewer Only Routes */}
        <Route
          path="/dashboard/interviewer"
          element={
            <AuthGuard allowedRoles={['interviewer']}>
              <InterviewerDashboard />
            </AuthGuard>
          }
        />
        <Route
          path="/jd-upload"
          element={
            <AuthGuard allowedRoles={['interviewer']}>
              <JDUpload />
            </AuthGuard>
          }
        />
        <Route
          path="/setup"
          element={
            <AuthGuard allowedRoles={['interviewer']}>
              <PreInterviewSetup />
            </AuthGuard>
          }
        />
        <Route
          path="/interview/:sessionId"
          element={
            <AuthGuard allowedRoles={['interviewer']}>
              <Interview />
            </AuthGuard>
          }
        />
        <Route
          path="/summary/:sessionId"
          element={
            <AuthGuard allowedRoles={['interviewer']}>
              <Summary />
            </AuthGuard>
          }
        />

        {/* Hiring Manager Only Routes */}
        <Route
          path="/dashboard/hiring-manager"
          element={
            <AuthGuard allowedRoles={['hiring_manager']}>
              <HiringManagerDashboard />
            </AuthGuard>
          }
        />
        <Route
          path="/review/:sessionId"
          element={
            <AuthGuard allowedRoles={['hiring_manager']}>
              <HiringManagerReview />
            </AuthGuard>
          }
        />
        <Route
          path="/compare"
          element={
            <AuthGuard allowedRoles={['hiring_manager']}>
              <CandidateComparison />
            </AuthGuard>
          }
        />

        {/* Candidate Only Routes */}
        <Route
          path="/dashboard/candidate"
          element={
            <AuthGuard allowedRoles={['candidate']}>
              <CandidateDashboard />
            </AuthGuard>
          }
        />

        {/* Shared Practice Routes (both Candidate & Interviewer can practice) */}
        <Route
          path="/practice/history"
          element={
            <AuthGuard allowedRoles={['candidate', 'interviewer']}>
              <PracticeHistory />
            </AuthGuard>
          }
        />
        <Route
          path="/practice/upload"
          element={
            <AuthGuard allowedRoles={['candidate', 'interviewer']}>
              <PracticeJDUpload />
            </AuthGuard>
          }
        />
        <Route
          path="/practice/review-questions"
          element={
            <AuthGuard allowedRoles={['candidate', 'interviewer']}>
              <PracticeQuestionReview />
            </AuthGuard>
          }
        />
        <Route
          path="/practice/consent"
          element={
            <AuthGuard allowedRoles={['candidate', 'interviewer']}>
              <PracticeConsent />
            </AuthGuard>
          }
        />
        <Route
          path="/practice/session"
          element={
            <AuthGuard allowedRoles={['candidate', 'interviewer']}>
              <PracticeSessionPage />
            </AuthGuard>
          }
        />
        <Route
          path="/practice/report/:sessionId"
          element={
            <AuthGuard allowedRoles={['candidate', 'interviewer']}>
              <PracticeReport />
            </AuthGuard>
          }
        />

        {/* Dev utility page (requires authentication, any role) */}
        <Route
          path="/dev-states"
          element={
            <AuthGuard>
              <DevStates />
            </AuthGuard>
          }
        />
      </Route>
    </Routes>
  );
}


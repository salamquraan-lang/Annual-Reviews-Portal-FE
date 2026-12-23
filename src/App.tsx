import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { GuestOnly, RequireAuth } from './auth/RouteGuards';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { SignupPage } from './pages/SignupPage';
import { VerifyEmailPage } from './pages/VerifyEmailPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { ChangePasswordPage } from './pages/ChangePasswordPage';
import { UsersPage } from './pages/UsersPage';
import { RequireRole } from './auth/RequireRole';
import { AppLayout } from './components/AppLayout';
import { CyclesPage } from './pages/CyclesPage';
import { CycleDetailPage } from './pages/CycleDetailPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { QuestionBankPage } from './pages/QuestionBankPage';
import { TemplatesPage } from './pages/TemplatesPage';
import { CycleResultsPage } from './pages/CycleResultsPage';
import { CycleScoringPage } from './pages/CycleScoringPage';
import { MyResultPage } from './pages/MyResultPage';
import { MyResultsPage } from './pages/MyResultsPage';
import { RewardsPage } from './pages/RewardsPage';
import { ScoringPage } from './pages/ScoringPage';
import { TeamResultsPage } from './pages/TeamResultsPage';
import { MyReviewsPage } from './pages/MyReviewsPage';
import { ReviewFormPage } from './pages/ReviewFormPage';
import { TeamReviewsPage } from './pages/TeamReviewsPage';
import { TeamMemberPage } from './pages/TeamMemberPage';
import { ParticipantsPage } from './pages/ParticipantsPage';
import { ParticipantDetailPage } from './pages/ParticipantDetailPage';
import { AssignmentsPage } from './pages/AssignmentsPage';
import { PeerGapsPage } from './pages/PeerGapsPage';
import { AuditLogPage } from './pages/AuditLogPage';
import { RecordHistoryPage } from './pages/RecordHistoryPage';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './api/queryClient';
import type { Role } from './types/auth';

// Everyone but the super admin, who sees no results.
const MY_RESULTS_ROLES: Role[] = ['employee', 'manager', 'admin'];

function NotFound() {
	return (
		<main className="full-page-center">
			<div className="card center">
				<h1>Page not found</h1>
				<Link to="/">Go to the home page</Link>
			</div>
		</main>
	);
}

export function App() {
	return (
		<QueryClientProvider client={queryClient}>
			<BrowserRouter>
				<AuthProvider>
					<Routes>
						<Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
						<Route path="/signup" element={<GuestOnly><SignupPage /></GuestOnly>} />
						<Route path="/verify-email" element={<VerifyEmailPage />} />
						<Route path="/forgot-password" element={<ForgotPasswordPage />} />
						<Route path="/reset-password" element={<ResetPasswordPage />} />
						<Route element={<RequireAuth><AppLayout /></RequireAuth>}>
							<Route path="/" element={<HomePage />} />
							<Route path="/change-password" element={<ChangePasswordPage />} />
							<Route
								path="/departments"
								element={<RequireRole roles={['admin', 'super_admin']}><DepartmentsPage /></RequireRole>}
							/>
							<Route
								path="/users"
								element={<RequireRole roles={['admin', 'super_admin']}><UsersPage /></RequireRole>}
							/>
							<Route path="/cycles" element={<RequireRole roles={['admin']}><CyclesPage /></RequireRole>} />
							<Route path="/cycles/:id" element={<RequireRole roles={['admin']}><CycleDetailPage /></RequireRole>} />
							<Route
								path="/cycles/:id/templates"
								element={<RequireRole roles={['admin']}><TemplatesPage /></RequireRole>}
							/>
							<Route
								path="/question-bank"
								element={<RequireRole roles={['admin']}><QuestionBankPage /></RequireRole>}
							/>
							<Route path="/scoring" element={<RequireRole roles={['admin']}><ScoringPage /></RequireRole>} />
							<Route
								path="/scoring/:id"
								element={<RequireRole roles={['admin']}><CycleScoringPage /></RequireRole>}
							/>
							<Route
								path="/scoring/:id/results"
								element={<RequireRole roles={['admin']}><CycleResultsPage /></RequireRole>}
							/>
							<Route path="/rewards" element={<RequireRole roles={['admin']}><RewardsPage /></RequireRole>} />
							<Route
								path="/my-results"
								element={<RequireRole roles={MY_RESULTS_ROLES}><MyResultsPage /></RequireRole>}
							/>
							<Route
								path="/my-results/:cycleId"
								element={<RequireRole roles={MY_RESULTS_ROLES}><MyResultPage /></RequireRole>}
							/>
							<Route path="/team" element={<RequireRole roles={['manager']}><TeamResultsPage /></RequireRole>} />
							<Route path="/my-reviews" element={<MyReviewsPage />} />
							<Route path="/reviews/:assignmentId" element={<ReviewFormPage />} />
							<Route path="/team-reviews" element={<RequireRole roles={['manager', 'admin']}><TeamReviewsPage /></RequireRole>} />
							<Route path="/team-reviews/:userId" element={<RequireRole roles={['manager', 'admin']}><TeamMemberPage /></RequireRole>} />
							<Route path="/cycles/:id/participants" element={<RequireRole roles={['admin']}><ParticipantsPage /></RequireRole>} />
							<Route path="/cycles/:id/participants/:userId" element={<RequireRole roles={['admin']}><ParticipantDetailPage /></RequireRole>} />
							<Route path="/cycles/:id/assignments" element={<RequireRole roles={['admin']}><AssignmentsPage /></RequireRole>} />
							<Route path="/cycles/:id/peer-gaps" element={<RequireRole roles={['admin']}><PeerGapsPage /></RequireRole>} />
							<Route path="/audit-log" element={<RequireRole roles={['admin', 'super_admin']}><AuditLogPage /></RequireRole>} />
							<Route path="/audit-log/:table/:recordKey" element={<RequireRole roles={['admin', 'super_admin']}><RecordHistoryPage /></RequireRole>} />
						</Route>
						<Route path="/home" element={<Navigate to="/" replace />} />
						<Route path="*" element={<NotFound />} />
					</Routes>
				</AuthProvider>
			</BrowserRouter>
		</QueryClientProvider>
	);
}

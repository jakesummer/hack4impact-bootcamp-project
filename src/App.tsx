import { BrowserRouter, Route, Routes } from "react-router";
import "./App.css";
import WorkerDashboard from "./pages/WorkerDashboard.tsx";
import AuthPage from "./pages/AuthPage.tsx";
import DonationsPage from "./pages/DonationsPage.tsx";
import WishlistPage from "./pages/WishlistPage.tsx";
import DonationsManagementPage from "./pages/DonationsManagementPage.tsx";
import useAuth from "./hooks/useAuth.tsx";
import ParticipantDashboard from "./pages/ParticipantDashboard.tsx";
import UnauthorizedPage from "./pages/UnauthorizedPage.tsx";
import ProtectedRoute from "./components/ProtectedRoute.tsx";
import ForgotPasswordPage from "./pages/ForgotPasswordPage.tsx";
import MatchingPage from "./pages/MatchingPage.tsx";
import EventsPage from "./pages/EventsPage.tsx";
import ProfilePage from "./pages/ProfilePage.tsx";

function App() {
  const { currentUser, userData } = useAuth();
  const isParticipant = userData?.accountType === "participant";
  const isVolunteer = userData?.accountType === "volunteer";
  const isAdmin = userData?.accountType === "admin";

  return (
    <BrowserRouter>
      <Routes>
        <Route
          element={
            <ProtectedRoute isAllowed={currentUser === null} redirect="/" />
          }
        >
          <Route
            path="/signin"
            element={<AuthPage key="signin" mode="signin" />}
          />
          <Route
            path="signup"
            element={<AuthPage key="signup" mode="signup" />}
          />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute isAllowed={currentUser !== null} />}>
          <Route
            path="/"
            element={
              isParticipant ? <ParticipantDashboard /> : <WorkerDashboard />
            }
          />
          <Route
            path="/donations"
            element={isParticipant ? <UnauthorizedPage /> : <DonationsPage />}
          />
          <Route
            path="/donations/manage"
            element={
              isParticipant ? <UnauthorizedPage /> : <DonationsManagementPage />
            }
          />
          <Route path="/wishlist" element={<WishlistPage />} />
          <Route
            path="/wishlist/participant/:participantId"
            element={
              isVolunteer ? <ParticipantDashboard /> : <UnauthorizedPage />
            }
          />
          <Route
            path="/matching"
            element={isAdmin ? <MatchingPage /> : <UnauthorizedPage />}
          />
          <Route
            path="/events"
            element={isAdmin || isVolunteer ? <EventsPage /> : <UnauthorizedPage />}
          />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

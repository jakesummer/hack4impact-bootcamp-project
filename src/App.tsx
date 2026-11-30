import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./App.css";
import AuthPage from "./pages/AuthPage.tsx";
import DonationsPage from "./pages/DonationsPage.tsx";
import WishlistPage from "./pages/WishlistPage.tsx";
import useAuth from "./hooks/useAuth.tsx";
import ParticipantDashboard from "./pages/ParticipantDashboard.tsx";
import UnauthorizedPage from "./pages/UnauthorizedPage.tsx";
import ProtectedRoute from "./components/ProtectedRoute.tsx";
import NavBar from "./components/NavBar.tsx";
import ForgotPasswordPage from "./pages/ForgotPasswordPage.tsx";
import MatchingPage from "./pages/MatchingPage.tsx";
import EventsPage from "./pages/EventsPage.tsx";
import ProfilePage from "./pages/ProfilePage.tsx";
import ManageVolunteersPage from "./pages/ManageVolunteersPage.tsx";

function App() {
  const { currentUser, userData } = useAuth();
  const role =
    userData?.uid === currentUser?.uid ? userData?.accountType : undefined;
  const isParticipant = role === "participant";
  const isAdmin = role === "admin";
  const isWorker = isAdmin || role === "volunteer";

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
          <Route element={<NavBar />}>
            <Route
              path="/"
              element={
                <Navigate to={isWorker ? "/events" : "/wishlist"} replace />
              }
            />
            <Route
              path="/donations"
              element={isWorker ? <DonationsPage /> : <UnauthorizedPage />}
            />
            <Route
              path="/events"
              element={isWorker ? <EventsPage /> : <UnauthorizedPage />}
            />
            <Route
              path="/wishlist"
              element={
                isParticipant ? (
                  <ParticipantDashboard />
                ) : isWorker ? (
                  <WishlistPage />
                ) : (
                  <UnauthorizedPage />
                )
              }
            />
            <Route
              path="/wishlist/participant/:participantId"
              element={
                isWorker ? <ParticipantDashboard /> : <UnauthorizedPage />
              }
            />
            <Route
              path="/matching"
              element={isWorker ? <MatchingPage /> : <UnauthorizedPage />}
            />
            <Route path="/profile" element={<ProfilePage />} />
            <Route
              path="/volunteers"
              element={
                isAdmin ? <ManageVolunteersPage /> : <UnauthorizedPage />
              }
            />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;

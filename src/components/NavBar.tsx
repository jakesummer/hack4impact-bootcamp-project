import { NavLink, Outlet } from "react-router";
import useAuth from "../hooks/useAuth";

const linkStyle = "hover:underline aria-[current=page]:underline";

export default function NavBar() {
  const { currentUser, userData } = useAuth();
  const role =
    userData?.uid === currentUser?.uid ? userData?.accountType : undefined;
  const isAdmin = role === "admin";
  const isWorker = isAdmin || role === "volunteer";

  return (
    <>
      <div className="flex w-full flex-wrap items-center justify-between gap-4 bg-green-medium px-6 py-5 text-white">
        <p className="font-cinzel text-lg">Winter Wishlist Association</p>
        <nav className="flex flex-wrap gap-x-8 gap-y-2">
          {isWorker && (
            <>
              <NavLink to="/donations" className={linkStyle}>
                Donations
              </NavLink>
              <NavLink to="/events" className={linkStyle}>
                Events
              </NavLink>
            </>
          )}
          <NavLink to="/wishlist" className={linkStyle}>
            Wishlist
          </NavLink>
          {isWorker && (
            <NavLink to="/matching" className={linkStyle}>
              Matching
            </NavLink>
          )}
          {isAdmin && (
            <NavLink to="/volunteers" className={linkStyle}>
              Manage Volunteers
            </NavLink>
          )}
          <NavLink to="/profile" className={linkStyle}>
            Profile
          </NavLink>
        </nav>
      </div>
      <Outlet />
    </>
  );
}

import { useState } from "react";
import { NavLink, Outlet, useMatch } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Goal, Menu } from "lucide-react";
import { logout } from "../../managers/authManagers";
import { UserProfileDTO } from "../../types";
import { Sidebar } from "./Sidebar";

interface AppShellProps {
  loggedInUser: UserProfileDTO;
  setLoggedInUser: (user: UserProfileDTO | null) => void;
}

export const AppShell = ({ loggedInUser, setLoggedInUser }: AppShellProps) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const isFullWidthPage = useMatch("/teams/:teamId/tactics/:formationId") !== null;
  const queryClient = useQueryClient();

  const handleLogout = async () => {
    await logout();
    queryClient.clear();
    setLoggedInUser(null);
  };

  return (
    <div className="min-h-screen bg-neutral-50">
      <Sidebar
        loggedInUser={loggedInUser}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onLogout={handleLogout}
      />

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-neutral-200 bg-surface px-4 lg:hidden">
          <button
            onClick={() => setIsSidebarOpen(true)}
            className="rounded-lg p-2 text-neutral-700 hover:bg-neutral-100"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <NavLink to="/" className="flex items-center gap-2 font-bold text-neutral-900">
            <Goal className="h-5 w-5 text-primary-600" />
            PulsePitch
          </NavLink>
        </header>

        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className={isFullWidthPage ? "w-full" : "mx-auto max-w-7xl"}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

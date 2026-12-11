import React from 'react';
import { useAuth } from '../context/AuthContext';
import { PortalShell } from '../Components/layout/PortalShell';
import { EmptyState } from '../Components/ui/EmptyState';
import { Button } from '../Components/ui/Button';
import { School, LogOut } from 'lucide-react';

const Dashboard = () => {
  const {
    user,
    activeSchool,
    activeRole,
    memberships,
    switchSchool,
    logout,
    logoutAll,
  } = useAuth();

  // If user has no memberships and is not a platform admin:
  // Render clean unassigned account empty state (does not fabricate fake access)
  if (!user?.isPlatformAdmin && (!memberships || memberships.length === 0)) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full space-y-4">
          <EmptyState
            icon={School}
            title="No Active School Membership"
            description="Your user account is verified, but has not yet been assigned to an active school roster. Please ask your school administrator to send an invitation to your email address."
            badgeText="Unassigned Account"
          />
          <div className="flex justify-center gap-3">
            <Button
              variant="outline"
              onClick={logout}
              className="flex items-center gap-2 text-rose-600 dark:text-rose-400"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Resolve initial role from verified authentication
  const resolvedRole = user?.isPlatformAdmin && !activeSchool
    ? 'PLATFORM_ADMIN'
    : activeRole || 'SCHOOL_ADMIN';

  return (
    <PortalShell
      initialRole={resolvedRole}
      userProfile={user}
      schoolName={activeSchool?.schoolName || 'Apex Academy Lagos'}
      activeSchool={activeSchool}
      memberships={memberships}
      onSwitchSchool={switchSchool}
      isPlatformAdmin={Boolean(user?.isPlatformAdmin)}
      onLogout={logout}
      onLogoutAll={logoutAll}
    />
  );
};

export default Dashboard;

import React, { useState, useEffect } from 'react';
import { PortalSidebar } from './PortalSidebar';
import { PortalHeader } from './PortalHeader';
import { ROLE_CONFIGS } from './roleConfigs';
import { SettingsModal } from '../SettingsModal';
import { ThemePromptModal } from '../ThemePromptModal';

// Portals
import { PlatformAdminDashboard } from '../../views/portals/PlatformAdminDashboard';
import { SchoolAdminDashboard } from '../../views/portals/SchoolAdminDashboard';
import { TeacherDashboard } from '../../views/portals/TeacherDashboard';
import { ParentDashboard } from '../../views/portals/ParentDashboard';
import { StudentDashboard } from '../../views/portals/StudentDashboard';

export const PortalShell = ({
  initialRole = 'SCHOOL_ADMIN',
  userProfile = {
    name: 'School Administrator',
    email: 'admin@apexacademy.edu',
  },
  schoolName = 'Apex Academy Lagos',
  activeSchool = null,
  memberships = [],
  onSwitchSchool = () => {},
  isPlatformAdmin = false,
  onLogout,
  onLogoutAll,
}) => {
  // Role Identity Boundary:
  // In production builds, portal role identity is derived strictly from the authenticated
  // backend identity and verified school membership (initialRole).
  // In development mode only, local role preview switching is permitted for layout inspection.
  const isDev = import.meta.env.DEV;

  const [currentRole, setCurrentRole] = useState(() => {
    if (isDev) {
      try {
        return localStorage.getItem('bizpilot_active_role') || initialRole;
      } catch {
        return initialRole;
      }
    }
    return initialRole;
  });

  // When initialRole changes (e.g. from switching schools), update currentRole
  useEffect(() => {
    setCurrentRole(initialRole);
  }, [initialRole]);

  const [activePage, setActivePage] = useState('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const handleRoleChange = (newRole) => {
    if (!isDev) {
      // In production, role is immutable on the client and cannot be overridden
      return;
    }
    setCurrentRole(newRole);
    setActivePage('overview'); // Reset to overview when switching role portal
    try {
      localStorage.setItem('bizpilot_active_role', newRole);
    } catch {
      // Ignore storage errors
    }
  };

  const roleConfig = ROLE_CONFIGS[currentRole] || ROLE_CONFIGS.SCHOOL_ADMIN;

  // Resolve page title
  const activeNavItem = roleConfig.navigation.find((item) => item.id === activePage);
  const activePageTitle = activeNavItem ? activeNavItem.label : 'Overview';

  // Render role dashboard
  const renderPortalDashboard = () => {
    switch (currentRole) {
      case 'PLATFORM_ADMIN':
        return <PlatformAdminDashboard activePage={activePage} onSelectPage={setActivePage} />;
      case 'TEACHER':
        return (
          <TeacherDashboard
            activePage={activePage}
            onSelectPage={setActivePage}
            teacherName={userProfile?.fullName || userProfile?.name}
            schoolId={activeSchool?.schoolId}
          />
        );
      case 'PARENT':
        return (
          <ParentDashboard
            activePage={activePage}
            onSelectPage={setActivePage}
            parentName={userProfile?.fullName || userProfile?.name}
            schoolId={activeSchool?.schoolId}
          />
        );
      case 'STUDENT':
        return (
          <StudentDashboard
            activePage={activePage}
            onSelectPage={setActivePage}
            studentName={userProfile?.fullName || userProfile?.name}
            schoolId={activeSchool?.schoolId}
          />
        );
      case 'SCHOOL_ADMIN':
      default:
        return (
          <SchoolAdminDashboard
            activePage={activePage}
            onSelectPage={setActivePage}
            schoolName={activeSchool?.schoolName || schoolName}
            schoolId={activeSchool?.schoolId}
          />
        );
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-slate-50 dark:bg-[#090d16] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-200">
      {/* 1. Reusable Portal Sidebar with Multi-School Selector */}
      <PortalSidebar
        currentRole={currentRole}
        activePage={activePage}
        onSelectPage={setActivePage}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onLogout={onLogout}
        schoolName={activeSchool?.schoolName || schoolName}
        activeSchool={activeSchool}
        memberships={memberships}
        onSwitchSchool={onSwitchSchool}
        isPlatformAdmin={isPlatformAdmin}
      />

      {/* 2. Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {/* Role Accent Strip at very top */}
        <div
          className="h-1 w-full transition-colors shrink-0"
          style={{ backgroundColor: roleConfig.accentColor }}
        />

        {/* Portal Header */}
        <PortalHeader
          currentRole={currentRole}
          onRoleChange={handleRoleChange}
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          activePageTitle={activePageTitle}
          userName={userProfile?.fullName || userProfile?.name || 'Member'}
          userEmail={userProfile?.email || 'user@bizpilot.app'}
        />

        {/* Scrollable Dashboard View Body */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto">
          {renderPortalDashboard()}
        </main>
      </div>

      {/* First-Time Theme Choice Modal (shows when theme preference is null) */}
      <ThemePromptModal />

      {/* Settings & Appearance Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        userProfile={userProfile}
        activeRole={currentRole}
        onLogoutAll={onLogoutAll}
      />
    </div>
  );
};

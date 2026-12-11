import {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  Calendar,
  ClipboardCheck,
  Award,
  FileText,
  CreditCard,
  Package,
  Bell,
  MessageSquare,
  Shield,
  Settings,
  Activity,
  UserCheck,
} from 'lucide-react';

export const ROLE_CONFIGS = {
  PLATFORM_ADMIN: {
    key: 'PLATFORM_ADMIN',
    label: 'Platform Administrator',
    shortLabel: 'Platform Admin',
    accentColor: '#4f46e5', // Indigo
    accentClass: 'text-indigo-600 dark:text-indigo-400',
    accentBgClass: 'bg-indigo-600',
    accentLightBgClass: 'bg-indigo-50 dark:bg-indigo-950/60',
    accentBorderClass: 'border-indigo-600',
    accentBorderLightClass: 'border-indigo-200 dark:border-indigo-800',
    badgeClass:
      'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    scopeDescription: 'Platform-wide operational oversight across all school tenants',
    navigation: [
      { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
      { id: 'schools', label: 'School Tenants', icon: Building2 },
      { id: 'users', label: 'Global Accounts', icon: Users },
      { id: 'audit', label: 'Platform Audit Logs', icon: Activity },
      { id: 'settings', label: 'System Settings', icon: Settings },
    ],
  },

  SCHOOL_ADMIN: {
    key: 'SCHOOL_ADMIN',
    label: 'School Administrator',
    shortLabel: 'School Admin',
    accentColor: '#2563eb', // Royal Blue
    accentClass: 'text-blue-600 dark:text-blue-400',
    accentBgClass: 'bg-blue-600',
    accentLightBgClass: 'bg-blue-50 dark:bg-blue-950/60',
    accentBorderClass: 'border-blue-600',
    accentBorderLightClass: 'border-blue-200 dark:border-blue-800',
    badgeClass:
      'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    scopeDescription: 'Full administrative authority for this school tenant',
    navigation: [
      { id: 'overview', label: 'School Dashboard', icon: LayoutDashboard },
      { id: 'staff', label: 'Staff & Roles', icon: Users },
      { id: 'students', label: 'Student Roster', icon: GraduationCap },
      { id: 'academics', label: 'Classes & Sessions', icon: Calendar },
      { id: 'attendance', label: 'Attendance Records', icon: ClipboardCheck },
      { id: 'assessments', label: 'Assessments & Grading', icon: Award },
      { id: 'report-cards', label: 'Report Cards', icon: FileText },
      { id: 'finance', label: 'Fees & Invoices', icon: CreditCard },
      { id: 'inventory', label: 'Inventory & Sales', icon: Package },
      { id: 'announcements', label: 'Announcements', icon: Bell },
      { id: 'settings', label: 'School Profile', icon: Settings },
    ],
  },

  TEACHER: {
    key: 'TEACHER',
    label: 'Instructional Staff',
    shortLabel: 'Teacher',
    accentColor: '#059669', // Emerald
    accentClass: 'text-emerald-600 dark:text-emerald-400',
    accentBgClass: 'bg-emerald-600',
    accentLightBgClass: 'bg-emerald-50 dark:bg-emerald-950/60',
    accentBorderClass: 'border-emerald-600',
    accentBorderLightClass: 'border-emerald-200 dark:border-emerald-800',
    badgeClass:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    scopeDescription: 'Assigned classes and subjects only. No financial access.',
    navigation: [
      { id: 'overview', label: 'Teacher Overview', icon: LayoutDashboard },
      { id: 'classes', label: 'Assigned Classes', icon: BookOpen },
      { id: 'attendance', label: 'Record Attendance', icon: ClipboardCheck },
      { id: 'gradebook', label: 'Gradebook & Scores', icon: Award },
      { id: 'report-comments', label: 'Report Card Comments', icon: FileText },
      { id: 'messages', label: 'Parent Messages', icon: MessageSquare },
      { id: 'announcements', label: 'School Notices', icon: Bell },
    ],
  },

  PARENT: {
    key: 'PARENT',
    label: 'Parent & Guardian',
    shortLabel: 'Parent',
    accentColor: '#d97706', // Amber
    accentClass: 'text-amber-600 dark:text-amber-400',
    accentBgClass: 'bg-amber-600',
    accentLightBgClass: 'bg-amber-50 dark:bg-amber-950/60',
    accentBorderClass: 'border-amber-600',
    accentBorderLightClass: 'border-amber-200 dark:border-amber-800',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    scopeDescription: 'Strictly restricted to verified linked children records',
    navigation: [
      { id: 'overview', label: 'Family Overview', icon: LayoutDashboard },
      { id: 'children', label: 'Linked Children', icon: UserCheck },
      { id: 'results', label: 'Published Results', icon: Award },
      { id: 'attendance', label: 'Attendance History', icon: ClipboardCheck },
      { id: 'invoices', label: 'Fees & Invoices', icon: CreditCard },
      { id: 'messages', label: 'Teacher Messaging', icon: MessageSquare },
      { id: 'announcements', label: 'School Notices', icon: Bell },
    ],
  },

  STUDENT: {
    key: 'STUDENT',
    label: 'Enrolled Student',
    shortLabel: 'Student',
    accentColor: '#7c3aed', // Violet
    accentClass: 'text-violet-600 dark:text-violet-400',
    accentBgClass: 'bg-violet-600',
    accentLightBgClass: 'bg-violet-50 dark:bg-violet-950/60',
    accentBorderClass: 'border-violet-600',
    accentBorderLightClass: 'border-violet-200 dark:border-violet-800',
    badgeClass:
      'bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    scopeDescription: 'Read-only access to own profile, published results and notices',
    navigation: [
      { id: 'overview', label: 'Student Portal', icon: LayoutDashboard },
      { id: 'subjects', label: 'My Subjects', icon: BookOpen },
      { id: 'attendance', label: 'My Attendance', icon: ClipboardCheck },
      { id: 'report-cards', label: 'My Report Cards', icon: Award },
      { id: 'announcements', label: 'Notices', icon: Bell },
    ],
  },
};

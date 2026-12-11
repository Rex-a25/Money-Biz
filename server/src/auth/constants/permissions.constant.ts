import { SchoolRole } from '@prisma/client';

export enum Permission {
  // Platform Operations
  PLATFORM_SCHOOLS_READ = 'platform:schools:read',
  PLATFORM_SCHOOLS_CREATE = 'platform:schools:create',
  PLATFORM_SCHOOLS_UPDATE = 'platform:schools:update',
  PLATFORM_SCHOOLS_DELETE = 'platform:schools:delete',
  PLATFORM_USERS_READ = 'platform:users:read',
  PLATFORM_USERS_MANAGE = 'platform:users:manage',
  PLATFORM_AUDIT_READ = 'platform:audit:read',
  PLATFORM_SUPPORT_ACCESS = 'platform:support:access',

  // Tenant Administration & School Profile
  SCHOOLS_PROFILE_READ = 'schools:profile:read',
  SCHOOLS_PROFILE_UPDATE = 'schools:profile:update',
  STAFF_READ = 'staff:read',
  STAFF_INVITE = 'staff:invite',
  STAFF_UPDATE = 'staff:update',
  STAFF_REMOVE = 'staff:remove',

  // Student Roster
  STUDENTS_READ = 'students:read',
  STUDENTS_CREATE = 'students:create',
  STUDENTS_UPDATE = 'students:update',
  STUDENTS_DELETE = 'students:delete',
  STUDENTS_EXPORT = 'students:export',

  // Enrollment & Parent Relationships
  ENROLLMENTS_READ = 'enrollments:read',
  ENROLLMENTS_MANAGE = 'enrollments:manage',
  PARENTS_LINKS_READ = 'parents:links:read',
  PARENTS_LINKS_MANAGE = 'parents:links:manage',

  // Academic Structure & Classes
  CLASSES_READ = 'classes:read',
  CLASSES_CREATE = 'classes:create',
  CLASSES_UPDATE = 'classes:update',
  CLASSES_DELETE = 'classes:delete',
  SUBJECTS_READ = 'subjects:read',
  SUBJECTS_MANAGE = 'subjects:manage',
  ACADEMICS_SESSIONS_READ = 'academics:sessions:read',
  ACADEMICS_SESSIONS_MANAGE = 'academics:sessions:manage',

  // Attendance
  ATTENDANCE_READ = 'attendance:read',
  ATTENDANCE_RECORD = 'attendance:record',
  ATTENDANCE_UPDATE = 'attendance:update',
  ATTENDANCE_DELETE = 'attendance:delete',
  ATTENDANCE_EXPORT = 'attendance:export',

  // Assessment & Grading
  ASSESSMENTS_SCHEMES_READ = 'assessments:schemes:read',
  ASSESSMENTS_SCHEMES_MANAGE = 'assessments:schemes:manage',
  GRADES_READ = 'grades:read',
  GRADES_RECORD = 'grades:record',
  GRADES_UPDATE = 'grades:update',
  GRADES_PUBLISH = 'grades:publish',
  REPORT_CARDS_READ = 'report_cards:read',
  REPORT_CARDS_CREATE = 'report_cards:create',
  REPORT_CARDS_PUBLISH = 'report_cards:publish',
  REPORT_CARDS_EXPORT = 'report_cards:export',

  // Billing & Financials
  FEES_READ = 'fees:read',
  FEES_MANAGE = 'fees:manage',
  INVOICES_READ = 'invoices:read',
  INVOICES_CREATE = 'invoices:create',
  INVOICES_UPDATE = 'invoices:update',
  PAYMENTS_READ = 'payments:read',
  PAYMENTS_RECORD = 'payments:record',
  PAYMENTS_VOID = 'payments:void',
  PAYMENTS_REFUND = 'payments:refund',

  // Inventory & Stock
  INVENTORY_READ = 'inventory:read',
  INVENTORY_MANAGE = 'inventory:manage',
  INVENTORY_TRANSACT = 'inventory:transact',

  // Communications
  ANNOUNCEMENTS_READ = 'announcements:read',
  ANNOUNCEMENTS_PUBLISH = 'announcements:publish',
  MESSAGES_READ = 'messages:read',
  MESSAGES_SEND = 'messages:send',
  NOTIFICATIONS_READ = 'notifications:read',

  // Reports & Analytics
  REPORTS_ACADEMIC_READ = 'reports:academic:read',
  REPORTS_ACADEMIC_EXPORT = 'reports:academic:export',
  REPORTS_FINANCIAL_READ = 'reports:financial:read',
  REPORTS_FINANCIAL_EXPORT = 'reports:financial:export',
}

export const ROLE_PERMISSIONS: Record<SchoolRole, Permission[]> = {
  [SchoolRole.SCHOOL_ADMIN]: [
    Permission.SCHOOLS_PROFILE_READ,
    Permission.SCHOOLS_PROFILE_UPDATE,
    Permission.STAFF_READ,
    Permission.STAFF_INVITE,
    Permission.STAFF_UPDATE,
    Permission.STAFF_REMOVE,
    Permission.STUDENTS_READ,
    Permission.STUDENTS_CREATE,
    Permission.STUDENTS_UPDATE,
    Permission.STUDENTS_DELETE,
    Permission.STUDENTS_EXPORT,
    Permission.ENROLLMENTS_READ,
    Permission.ENROLLMENTS_MANAGE,
    Permission.PARENTS_LINKS_READ,
    Permission.PARENTS_LINKS_MANAGE,
    Permission.CLASSES_READ,
    Permission.CLASSES_CREATE,
    Permission.CLASSES_UPDATE,
    Permission.CLASSES_DELETE,
    Permission.SUBJECTS_READ,
    Permission.SUBJECTS_MANAGE,
    Permission.ACADEMICS_SESSIONS_READ,
    Permission.ACADEMICS_SESSIONS_MANAGE,
    Permission.ATTENDANCE_READ,
    Permission.ATTENDANCE_RECORD,
    Permission.ATTENDANCE_UPDATE,
    Permission.ATTENDANCE_DELETE,
    Permission.ATTENDANCE_EXPORT,
    Permission.ASSESSMENTS_SCHEMES_READ,
    Permission.ASSESSMENTS_SCHEMES_MANAGE,
    Permission.GRADES_READ,
    Permission.GRADES_RECORD,
    Permission.GRADES_UPDATE,
    Permission.GRADES_PUBLISH,
    Permission.REPORT_CARDS_READ,
    Permission.REPORT_CARDS_CREATE,
    Permission.REPORT_CARDS_PUBLISH,
    Permission.REPORT_CARDS_EXPORT,
    Permission.FEES_READ,
    Permission.FEES_MANAGE,
    Permission.INVOICES_READ,
    Permission.INVOICES_CREATE,
    Permission.INVOICES_UPDATE,
    Permission.PAYMENTS_READ,
    Permission.PAYMENTS_RECORD,
    Permission.PAYMENTS_VOID,
    Permission.PAYMENTS_REFUND,
    Permission.INVENTORY_READ,
    Permission.INVENTORY_MANAGE,
    Permission.INVENTORY_TRANSACT,
    Permission.ANNOUNCEMENTS_READ,
    Permission.ANNOUNCEMENTS_PUBLISH,
    Permission.MESSAGES_READ,
    Permission.MESSAGES_SEND,
    Permission.NOTIFICATIONS_READ,
    Permission.REPORTS_ACADEMIC_READ,
    Permission.REPORTS_ACADEMIC_EXPORT,
    Permission.REPORTS_FINANCIAL_READ,
    Permission.REPORTS_FINANCIAL_EXPORT,
  ],

  [SchoolRole.TEACHER]: [
    Permission.SCHOOLS_PROFILE_READ,
    Permission.STAFF_READ,
    Permission.STUDENTS_READ, // Scoped to assigned classes
    Permission.CLASSES_READ,
    Permission.SUBJECTS_READ,
    Permission.ACADEMICS_SESSIONS_READ,
    Permission.ATTENDANCE_READ, // Scoped to assigned classes
    Permission.ATTENDANCE_RECORD, // Scoped to assigned classes
    Permission.ATTENDANCE_UPDATE, // Scoped to assigned classes
    Permission.ASSESSMENTS_SCHEMES_READ,
    Permission.GRADES_READ, // Scoped to assigned subjects
    Permission.GRADES_RECORD, // Scoped to assigned subjects
    Permission.GRADES_UPDATE, // Scoped to assigned subjects
    Permission.REPORT_CARDS_READ, // Scoped to assigned classes
    Permission.ANNOUNCEMENTS_READ,
    Permission.MESSAGES_READ, // Scoped to parents of assigned students
    Permission.MESSAGES_SEND,
    Permission.NOTIFICATIONS_READ,
    Permission.REPORTS_ACADEMIC_READ, // Scoped to assigned classes
  ],

  [SchoolRole.PARENT]: [
    Permission.SCHOOLS_PROFILE_READ,
    Permission.STUDENTS_READ, // Scoped to linked children
    Permission.PARENTS_LINKS_READ, // Scoped to own links
    Permission.CLASSES_READ, // Scoped to linked children's classes
    Permission.ATTENDANCE_READ, // Scoped to linked children
    Permission.GRADES_READ, // Scoped to linked children, published results only
    Permission.REPORT_CARDS_READ, // Scoped to linked children, published only
    Permission.REPORT_CARDS_EXPORT,
    Permission.INVOICES_READ, // Scoped to linked children
    Permission.PAYMENTS_READ, // Scoped to linked children
    Permission.ANNOUNCEMENTS_READ, // Scoped by audience
    Permission.MESSAGES_READ, // Scoped to teachers of linked children
    Permission.MESSAGES_SEND,
    Permission.NOTIFICATIONS_READ,
  ],

  [SchoolRole.STUDENT]: [
    Permission.SCHOOLS_PROFILE_READ,
    Permission.STUDENTS_READ, // Scoped to own record
    Permission.ENROLLMENTS_READ, // Scoped to own record
    Permission.CLASSES_READ, // Scoped to own class
    Permission.ATTENDANCE_READ, // Scoped to own record
    Permission.GRADES_READ, // Scoped to own record, published results only
    Permission.REPORT_CARDS_READ, // Scoped to own record, published only
    Permission.REPORT_CARDS_EXPORT,
    Permission.INVOICES_READ, // Scoped to own fee invoices
    Permission.PAYMENTS_READ, // Scoped to own receipts
    Permission.ANNOUNCEMENTS_READ, // Scoped by audience
    Permission.NOTIFICATIONS_READ,
  ],
};

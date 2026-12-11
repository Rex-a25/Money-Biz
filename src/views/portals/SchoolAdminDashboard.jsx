import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  GraduationCap,
  Calendar,
  CreditCard,
  PlusCircle,
  ClipboardCheck,
  FileText,
  Package,
  Bell,
  Award,
  Loader2,
  Mail,
  CheckCircle2,
  AlertCircle,
  X,
  Building2,
  ShieldCheck,
  ArrowRight,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { EmptyState } from '../../Components/ui/EmptyState';
import { Button } from '../../Components/ui/Button';
import { membershipsApi } from '../../api/memberships';

// Phase 7 Domain Views
import { StudentManagement } from '../students/StudentManagement';
import { AcademicsManagement } from '../academics/AcademicsManagement';

// Reuse existing functional views where appropriate
import Transactions from '../Transactions';
import SchoolConfig from '../SchoolConfig';
import AttendanceRegister from '../AttendanceRegister';
import TeacherGradebook from '../TeacherGradebook';

export const SchoolAdminDashboard = ({
  activePage = 'overview',
  onSelectPage,
  schoolName = 'Apex Academy Lagos',
  schoolId,
}) => {
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(false);
  const [staffError, setStaffError] = useState(null);

  // Invite modal state
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('TEACHER');
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState(null);
  const [inviteSuccess, setInviteSuccess] = useState(false);

  const fetchStaffMembers = useCallback(async () => {
    if (!schoolId) return;
    setLoadingStaff(true);
    setStaffError(null);
    try {
      const data = await membershipsApi.getSchoolMemberships(schoolId);
      setStaffList(Array.isArray(data) ? data : []);
    } catch (err) {
      setStaffError(err?.data?.message || 'Unable to retrieve staff roster.');
    } finally {
      setLoadingStaff(false);
    }
  }, [schoolId]);

  useEffect(() => {
    if (activePage === 'staff' && schoolId) {
      fetchStaffMembers();
    }
  }, [activePage, schoolId, fetchStaffMembers]);

  const handleInviteStaff = async (e) => {
    e.preventDefault();
    if (!inviteEmail || !schoolId) return;

    setInviting(true);
    setInviteError(null);
    setInviteSuccess(false);

    try {
      await membershipsApi.inviteStaff(schoolId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteSuccess(true);
      setInviteEmail('');
      fetchStaffMembers();
    } catch (err) {
      setInviteError(err?.data?.message || err.message || 'Failed to dispatch staff invitation.');
    } finally {
      setInviting(false);
    }
  };

  // Render view-specific pages when navigated to
  if (activePage === 'students') {
    return <StudentManagement schoolId={schoolId} />;
  }

  if (activePage === 'academics') {
    return <AcademicsManagement schoolId={schoolId} />;
  }

  if (activePage === 'finance') {
    return <Transactions />;
  }

  if (activePage === 'settings') {
    return <SchoolConfig />;
  }

  if (activePage === 'attendance') {
    return <AttendanceRegister />;
  }

  if (activePage === 'assessments' || activePage === 'report-cards') {
    return <TeacherGradebook isAdmin={true} />;
  }

  return (
    <div className="space-y-6">
      {/* Akkhor-style Institutional Header (Reference 2) */}
      <div className="p-4 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-r from-blue-50/90 via-slate-50 to-indigo-50/50 dark:from-slate-900 dark:via-blue-950/30 dark:to-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0c1c36] dark:bg-amber-400 text-amber-400 dark:text-slate-950 flex items-center justify-center font-bold shrink-0 shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black tracking-tight text-slate-900 dark:text-white uppercase">
                {schoolName}
              </h2>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <Badge status="ACTIVE">TENANT OPERATIONAL</Badge>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-medium mt-0.5">
              Enterprise School Operating System • Tenant ID: <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300">{schoolId || 'Apex-Primary'}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="text-xs font-bold"
            icon={PlusCircle}
            onClick={() => {
              setShowInviteModal(true);
              setInviteSuccess(false);
              setInviteError(null);
            }}
          >
            Invite Staff
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="text-xs font-bold"
            icon={GraduationCap}
            onClick={() => onSelectPage && onSelectPage('students')}
          >
            Admit Student
          </Button>
        </div>
      </div>

      {/* 4 Akkhor Vibrant Solid KPI Tiles (Reference 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tile 1: Student Roster (Akkhor Solid Blue) */}
        <div
          onClick={() => onSelectPage && onSelectPage('students')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#1e88e5] to-[#1565c0] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              Student Roster
            </p>
            <h3 className="text-2xl font-black mt-1">
              Admissions
            </h3>
            <p className="text-xs text-blue-100 font-medium mt-1">
              Active Enrollments
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 2: Instructional Staff (Akkhor Solid Green) */}
        <div
          onClick={() => onSelectPage && onSelectPage('staff')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#43a047] to-[#2e7d32] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Instructional Staff
            </p>
            <h3 className="text-2xl font-black mt-1">
              Staff Directory
            </h3>
            <p className="text-xs text-emerald-100 font-medium mt-1">
              Teachers & Form Masters
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <Users className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 3: Daily Attendance (Akkhor Solid Cyan) */}
        <div
          onClick={() => onSelectPage && onSelectPage('attendance')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#00acc1] to-[#00838f] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">
              Daily Attendance
            </p>
            <h3 className="text-2xl font-black mt-1">
              Roll Call
            </h3>
            <p className="text-xs text-cyan-100 font-medium mt-1">
              Register & Audit Logs
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <ClipboardCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 4: Financial Ledger (Akkhor Solid Red/Crimson) */}
        <div
          onClick={() => onSelectPage && onSelectPage('finance')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#e53935] to-[#c62828] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-100">
              Financial Ledger
            </p>
            <h3 className="text-2xl font-black mt-1">
              Fee Billing
            </h3>
            <p className="text-xs text-rose-100 font-medium mt-1">
              Invoices & Receipts
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <CreditCard className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Staff Management Section */}
      {activePage === 'staff' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="w-5 h-5 text-blue-600" />
                Instructional Staff Directory
              </CardTitle>
              <CardDescription className="text-xs">
                Manage teachers, administrative staff, and onboarding invitations for {schoolName}
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              icon={PlusCircle}
              onClick={() => {
                setShowInviteModal(true);
                setInviteSuccess(false);
                setInviteError(null);
              }}
            >
              Invite Staff Member
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {loadingStaff ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400 flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <span className="text-xs">Loading verified school staff...</span>
              </div>
            ) : staffError ? (
              <div className="p-6">
                <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-xs text-rose-800 dark:text-rose-200">
                  {staffError}
                </div>
              </div>
            ) : staffList.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={Users}
                  title="No Staff Members Found"
                  description="Use the 'Invite Staff Member' button above to send a secure onboarding invitation to your teachers."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800 text-xs uppercase font-semibold">
                    <tr>
                      <th className="py-3.5 px-6">Name & Email</th>
                      <th className="py-3.5 px-6">Assigned Role</th>
                      <th className="py-3.5 px-6">Status</th>
                      <th className="py-3.5 px-6">Protection Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {staffList.map((member) => (
                      <tr key={member.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors">
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center shrink-0">
                              {(member.user?.fullName || member.invitedEmail || 'S').charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-slate-900 dark:text-white text-xs">
                                {member.user?.fullName || 'Invited Staff Member'}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {member.user?.email || member.invitedEmail || 'N/A'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <Badge role={member.role}>{member.role}</Badge>
                        </td>
                        <td className="py-4 px-6">
                          <Badge status={member.status}>{member.status}</Badge>
                        </td>
                        <td className="py-4 px-6 text-xs text-slate-500 font-mono">
                          {member.role === 'SCHOOL_ADMIN' ? (
                            <span className="text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Last Admin Guard
                            </span>
                          ) : (
                            'Standard Member'
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Staff Invitation Modal */}
      {showInviteModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600" />
                Invite Staff Member
              </h3>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inviteSuccess ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Invitation Dispatched
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  A secure invitation token has been generated and dispatched to the staff member's email address.
                </p>
                <Button variant="primary" onClick={() => setShowInviteModal(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <form onSubmit={handleInviteStaff} className="py-4 space-y-4">
                {inviteError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{inviteError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Staff Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
                    <input
                      type="email"
                      required
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="teacher@school.edu"
                      className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Staff Role
                  </label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="TEACHER">Instructional Staff (TEACHER)</option>
                    <option value="SCHOOL_ADMIN">Co-Administrator (SCHOOL_ADMIN)</option>
                  </select>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <Button variant="secondary" type="button" onClick={() => setShowInviteModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" disabled={inviting}>
                    {inviting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-1" />
                        <span>Sending...</span>
                      </>
                    ) : (
                      <span>Send Invitation</span>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Assessments & Grading Placeholder */}
      {activePage === 'assessments' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Assessment Schemes & Weightings</CardTitle>
              <CardDescription>
                Continuous assessment components, exam weighting, and grade boundaries
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Award}
              title="Assessment Module (Phase 7+)"
              description="Grading schemes (CA weights, exams, grade boundaries) will connect to the PostgreSQL assessment engine in Phase 7."
              badgeText="Upcoming Feature"
            />
          </CardContent>
        </Card>
      )}

      {/* Report Cards Placeholder */}
      {activePage === 'report-cards' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Term Report Cards</CardTitle>
              <CardDescription>
                Compile, preview, approve and publish end-of-term student report cards
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={FileText}
              title="Report Card Compilation Engine (Phase 7+)"
              description="Automated term report compilation with teacher comments, exam scores, and principal endorsement will be integrated in Phase 7."
              badgeText="Upcoming Feature"
            />
          </CardContent>
        </Card>
      )}

      {/* Inventory & Sales Placeholder */}
      {activePage === 'inventory' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>School Inventory & Items</CardTitle>
              <CardDescription>
                Uniforms, books, stationery tracking and direct sales records
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Package}
              title="Inventory Module (Phase 8+)"
              description="Stock management and institutional inventory tracking will be connected to the inventory ledger service."
              badgeText="Upcoming Feature"
            />
          </CardContent>
        </Card>
      )}

      {/* Announcements Placeholder */}
      {activePage === 'announcements' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>School Notices & Announcements</CardTitle>
              <CardDescription>
                Publish targeted announcements to staff, parents, or students
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Bell}
              title="Announcements Engine (Phase 8+)"
              description="Role-targeted school bulletin board with automated notifications."
              badgeText="Upcoming Feature"
            />
          </CardContent>
        </Card>
      )}

      {/* Default Overview Section (Akkhor 3-Column Institutional Layout) */}
      {activePage === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): School Operating Status & Module Launchpad */}
          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Institutional Operations Status
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Tenant health, identity verification, and multi-tenant security guarantees
                    </CardDescription>
                  </div>
                  <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800">
                    Live Session
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">School Institution:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{schoolName}</span>
                  </div>
                  {schoolId && (
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-slate-600 dark:text-slate-400">Tenant UUID:</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 text-[11px]">{schoolId}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Primary Administrator:</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified Active
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Database Tenant Model:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                      Composite Tenant Foreign Keys Active
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">Session Security:</span>
                    <span className="text-blue-600 dark:text-blue-400 font-semibold">
                      NestJS JWT + HTTP-Only Session Cookies
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Akkhor Module Launchpad */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-blue-600" />
                  Administrative Action Launchpad
                </CardTitle>
                <CardDescription className="text-xs">
                  Direct navigation to key school management modules
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => onSelectPage && onSelectPage('students')}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-white dark:bg-slate-900 cursor-pointer transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold">
                        <GraduationCap className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Student Admissions</p>
                        <p className="text-[11px] text-slate-500">Admissions & classes</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600 group-hover:translate-x-1 transition-all" />
                  </div>

                  <div
                    onClick={() => onSelectPage && onSelectPage('staff')}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-600 bg-white dark:bg-slate-900 cursor-pointer transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Staff Management</p>
                        <p className="text-[11px] text-slate-500">Directory & invitations</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
                  </div>

                  <div
                    onClick={() => onSelectPage && onSelectPage('attendance')}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-600 bg-white dark:bg-slate-900 cursor-pointer transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 flex items-center justify-center font-bold">
                        <ClipboardCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Attendance Register</p>
                        <p className="text-[11px] text-slate-500">Daily morning roll call</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-600 group-hover:translate-x-1 transition-all" />
                  </div>

                  <div
                    onClick={() => onSelectPage && onSelectPage('finance')}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-600 bg-white dark:bg-slate-900 cursor-pointer transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-rose-50 dark:bg-rose-950 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 dark:text-white">Fee Ledger & Billing</p>
                        <p className="text-[11px] text-slate-500">Invoices & receipts</p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600 group-hover:translate-x-1 transition-all" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column (1 Col): Akkhor Notice Board & Fast Staff Invite */}
          <div className="space-y-6">
            {/* Akkhor Notice Board Bulletin (Reference 2) */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-500" />
                    Notice Board
                  </CardTitle>
                  <span className="text-[11px] font-bold text-slate-400">Institutional Bulletin</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      Academic Year Active
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Term 1 Ongoing
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    2026/2027 Academic Session
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Apex Academy curriculum structures, term calendars, and continuous assessment schemes are configured.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      System Security
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Neon Postgres
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Tenant Isolation Verified
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Row-level school membership boundaries enforce strict segregation across administrative and parent accounts.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Quick Action Button Box */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-blue-600" />
                  Academics & Configuration
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button
                  variant="outline"
                  className="w-full justify-start text-xs font-semibold"
                  icon={Calendar}
                  onClick={() => onSelectPage && onSelectPage('academics')}
                >
                  Academics & Curriculum
                </Button>
                <Button
                  variant="outline"
                  className="w-full justify-start text-xs font-semibold"
                  icon={FileText}
                  onClick={() => onSelectPage && onSelectPage('settings')}
                >
                  School System Configuration
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

export default SchoolAdminDashboard;

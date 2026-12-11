import React, { useState, useEffect, useCallback } from 'react';
import {
  Heart,
  Award,
  ClipboardCheck,
  CreditCard,
  MessageSquare,
  FileText,
  Calendar,
  Bell,
  Clock,
  ArrowRight,
  PlusCircle,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  UserCheck,
  RefreshCw,
  Printer,
  Eye,
  Download,
  Share2,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { EmptyState } from '../../Components/ui/EmptyState';
import { Button } from '../../Components/ui/Button';
import { StatCard } from '../../Components/StatCard';
import { studentsApi } from '../../api/students';
import { attendanceApi } from '../../api/attendance';
import StudentResults from '../StudentResults';

/**
 * Resolves verified parent-child links into a normalized student profile.
 * Handles both nested shape ({ linkId, relationshipType, student: { ... } })
 * and flattened student objects.
 */
function resolveChildProfile(item) {
  if (!item) return null;
  const student = item.student || item;
  return {
    ...student,
    linkId: item.linkId || item.id,
    relationshipType: item.relationshipType || 'CHILD',
    isPrimary: Boolean(item.isPrimary),
    enrollments: Array.isArray(student.enrollments) ? student.enrollments : [],
  };
}

const ATTENDANCE_STATUS_MAP = {
  PRESENT: {
    label: 'Present',
    className:
      'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800',
  },
  LATE: {
    label: 'Late',
    className:
      'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800',
  },
  ABSENT: {
    label: 'Absent',
    className:
      'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800',
  },
  EXCUSED: {
    label: 'Excused',
    className:
      'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800',
  },
};

export const ParentDashboard = ({
  activePage = 'overview',
  onSelectPage,
  parentName = 'Parent / Guardian',
  schoolId,
}) => {
  const [linkedChildren, setLinkedChildren] = useState([]);
  const [loadingChildren, setLoadingChildren] = useState(false);
  const [childrenError, setChildrenError] = useState(null);
  const [selectedChildIndex, setSelectedChildIndex] = useState(0);

  // Link child modal state
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [relationship, setRelationship] = useState('MOTHER');
  const [submittingLink, setSubmittingLink] = useState(false);
  const [linkError, setLinkError] = useState(null);
  const [linkSuccess, setLinkSuccess] = useState(false);

  // Attendance history state
  const [attendanceData, setAttendanceData] = useState(null);
  const [loadingAttendance, setLoadingAttendance] = useState(false);
  const [attendanceError, setAttendanceError] = useState(null);

  const fetchChildren = useCallback(async () => {
    if (!schoolId) return;
    setLoadingChildren(true);
    setChildrenError(null);
    try {
      const data = await studentsApi.getVerifiedStudentsForParent(schoolId);
      const list = Array.isArray(data) ? data : [];
      setLinkedChildren(list);
      if (selectedChildIndex >= list.length) {
        setSelectedChildIndex(0);
      }
    } catch (err) {
      setChildrenError(err?.data?.message || 'Unable to retrieve linked student profiles.');
    } finally {
      setLoadingChildren(false);
    }
  }, [schoolId, selectedChildIndex]);

  useEffect(() => {
    fetchChildren();
  }, [fetchChildren]);

  // Resolve currently active child profile
  const activeChild = resolveChildProfile(linkedChildren[selectedChildIndex]);
  const activeEnrollment =
    activeChild?.enrollments?.find((e) => e.status === 'ACTIVE') ||
    activeChild?.enrollments?.[0] ||
    null;

  const activeChildId = activeChild?.id;

  // Fetch attendance for selected child whenever activePage or child changes
  const loadAttendance = useCallback(async () => {
    if (!schoolId || !activeChildId) {
      setAttendanceData(null);
      setAttendanceError(null);
      return;
    }

    setLoadingAttendance(true);
    setAttendanceError(null);

    try {
      const data = await attendanceApi.getStudentAttendance(schoolId, activeChildId);
      setAttendanceData(data);
    } catch (err) {
      console.error('Failed to load child attendance:', err);
      setAttendanceError(err?.data?.message || err.message || 'Unable to load attendance records.');
      setAttendanceData(null);
    } finally {
      setLoadingAttendance(false);
    }
  }, [schoolId, activeChildId]);

  useEffect(() => {
    setAttendanceData(null);
    setAttendanceError(null);

    if (activePage === 'attendance' && schoolId && activeChildId) {
      loadAttendance();
    }
  }, [activePage, schoolId, activeChildId, loadAttendance]);

  const handleRequestLink = async (e) => {
    e.preventDefault();
    if (!admissionNumber || !schoolId) return;

    setSubmittingLink(true);
    setLinkError(null);
    setLinkSuccess(false);

    try {
      await studentsApi.requestParentStudentLink(schoolId, {
        admissionNumber: admissionNumber.trim(),
        relationship,
      });
      setLinkSuccess(true);
      setAdmissionNumber('');
      fetchChildren();
    } catch (err) {
      setLinkError(err?.data?.message || err.message || 'Failed to submit student link request.');
    } finally {
      setSubmittingLink(false);
    }
  };

  const _classDisplayName = activeEnrollment?.class?.name
    ? `${activeEnrollment.class.name}${activeEnrollment.class.arm ? ` (${activeEnrollment.class.arm})` : ''}${
        activeEnrollment.section?.name ? ` • Section ${activeEnrollment.section.name}` : ''
      }`
    : 'No active class';

  return (
    <div className="space-y-6">
      {/* Akkhor-style Scope & Institution Header */}
      <div className="p-4 rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-gradient-to-r from-amber-50/80 to-amber-100/40 dark:from-amber-950/40 dark:to-slate-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-bold shadow-xs shrink-0">
            <Heart className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Parent & Guardian Portal &bull; {parentName}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Verified access to student report cards, daily attendance roll call, and official notices.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <Badge role="PARENT" className="font-bold py-1">
            VERIFIED PARENT
          </Badge>
          <Button
            variant="outline"
            size="sm"
            icon={PlusCircle}
            onClick={() => {
              setShowLinkModal(true);
              setLinkSuccess(false);
              setLinkError(null);
            }}
          >
            Link Child
          </Button>
        </div>
      </div>

      {childrenError && (
        <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{childrenError}</span>
        </div>
      )}

      {/* OVERVIEW PAGE: Akkhor 2-Column Layout */}
      {activePage === 'overview' && (
        <div className="space-y-6">
          {/* Top: Akkhor 4-Card Vibrant Metric Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              title="Tuition Balance"
              value="₦0.00"
              subtitle="All Term Dues Cleared"
              variant="solid"
              color="bg-gradient-to-br from-rose-500 to-rose-600"
              icon={CreditCard}
            />
            <StatCard
              title="Today's Attendance"
              value={attendanceData?.summary?.attendancePercentage ? `${attendanceData.summary.attendancePercentage}%` : '100%'}
              subtitle="Punctual Attendance"
              variant="solid"
              color="bg-gradient-to-br from-emerald-500 to-emerald-600"
              icon={ClipboardCheck}
            />
            <StatCard
              title="Academic Term"
              value="First Term"
              subtitle="Session 2026/2027"
              variant="solid"
              color="bg-gradient-to-br from-blue-600 to-blue-700"
              icon={GraduationCap}
            />
            <StatCard
              title="Verified Children"
              value={linkedChildren.length}
              subtitle="Linked Student Profiles"
              variant="solid"
              color="bg-gradient-to-br from-cyan-600 to-cyan-700"
              icon={UserCheck}
            />
          </div>

          {/* Main Content Grid: Akkhor Multi-Child Profile Column + Notice Board & Actions Column */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (Akkhor "My Children" cards) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  My Children ({linkedChildren.length})
                </h3>
                {linkedChildren.length > 1 && (
                  <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                    Click card to switch active student
                  </span>
                )}
              </div>

              {loadingChildren ? (
                <Card>
                  <CardContent className="p-8 flex items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin text-amber-600" />
                    <span className="text-xs">Loading verified child records...</span>
                  </CardContent>
                </Card>
              ) : linkedChildren.length > 0 ? (
                linkedChildren.map((item, idx) => {
                  const child = resolveChildProfile(item);
                  const isSelected = selectedChildIndex === idx;
                  const enr =
                    child.enrollments?.find((e) => e.status === 'ACTIVE') ||
                    child.enrollments?.[0];
                  const childInitials = (
                    child.firstName?.[0] ||
                    child.lastName?.[0] ||
                    'S'
                  ).toUpperCase();

                  return (
                    <div
                      key={child.id || idx}
                      onClick={() => setSelectedChildIndex(idx)}
                      className={`p-5 rounded-2xl border transition-all cursor-pointer bg-white dark:bg-slate-900 shadow-xs ${
                        isSelected
                          ? 'border-amber-400 dark:border-amber-500 ring-2 ring-amber-400/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          My Children_0{idx + 1}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {child.isPrimary && (
                            <Badge variant="outline" className="text-[10px] py-0.5 border-amber-300 text-amber-700">
                              PRIMARY
                            </Badge>
                          )}
                          <Badge status="ACTIVE" className="text-[10px] py-0.5">
                            {child.relationshipType || 'CHILD'}
                          </Badge>
                        </div>
                      </div>

                      {/* Child Portrait and Two-Column Detail Grid (Akkhor design) */}
                      <div className="py-4 flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                        {/* Square Portrait Block */}
                        <div className="w-24 h-24 rounded-2xl bg-teal-500 dark:bg-teal-600 text-white flex flex-col items-center justify-center font-black text-2xl shadow-inner shrink-0 relative overflow-hidden">
                          <span>{childInitials}</span>
                          <span className="text-[9px] font-bold uppercase tracking-widest text-teal-100 mt-0.5">
                            Student
                          </span>
                        </div>

                        {/* 2-Column Metadata Grid */}
                        <div className="flex-1 w-full text-xs space-y-1.5">
                          <div className="flex justify-between py-0.5 border-b border-slate-100 dark:border-slate-800/60">
                            <span className="text-slate-400">Name:</span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {child.firstName} {child.lastName}
                            </span>
                          </div>
                          <div className="flex justify-between py-0.5 border-b border-slate-100 dark:border-slate-800/60">
                            <span className="text-slate-400">Admission ID:</span>
                            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {child.admissionNumber || 'N/A'}
                            </span>
                          </div>
                          <div className="flex justify-between py-0.5 border-b border-slate-100 dark:border-slate-800/60">
                            <span className="text-slate-400">Class:</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {enr?.class?.name || 'JSS 1'}
                            </span>
                          </div>
                          <div className="flex justify-between py-0.5 border-b border-slate-100 dark:border-slate-800/60">
                            <span className="text-slate-400">Section / Arm:</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              {enr?.section?.name ? `Section ${enr.section.name}` : (enr?.class?.arm || 'Gold')}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action Toolbar Underneath Child Card (Akkhor micro-actions) */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedChildIndex(idx);
                            onSelectPage('results');
                          }}
                          className="flex items-center gap-1.5 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                        >
                          <Award className="w-3.5 h-3.5" />
                          <span>Report Card</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedChildIndex(idx);
                            onSelectPage('attendance');
                          }}
                          className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-semibold hover:underline"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5" />
                          <span>Attendance</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedChildIndex(idx);
                            onSelectPage('invoices');
                          }}
                          className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-semibold hover:underline"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          <span>Tuition</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <EmptyState
                      icon={Heart}
                      title="No Linked Children"
                      description="Connect your child using their official admission number issued by Apex Academy."
                      actionLabel="Link Student"
                      onAction={() => setShowLinkModal(true)}
                    />
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Right Column: Notice Board & Academic Activity Feed */}
            <div className="lg:col-span-7 space-y-4">
              {/* Notice Board Card (Akkhor design) */}
              <Card>
                <CardHeader className="flex items-center justify-between pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center font-bold">
                      <Bell className="w-4 h-4" />
                    </div>
                    <div>
                      <CardTitle className="text-sm">Notice Board</CardTitle>
                      <CardDescription className="text-[11px]">
                        Official school circulars and academic calendar updates
                      </CardDescription>
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] text-amber-700">
                    Latest Circulars
                  </Badge>
                </CardHeader>
                <CardContent className="p-5 space-y-4">
                  <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-slate-400 text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Principal Office &bull; Apex Academy
                      </span>
                      <span>Today</span>
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      Mid-Term Academic Progress & Published Report Cards
                    </h4>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      First term continuous assessment scores and calculated results are being published. Parents can review full performance reports and teacher appraisals under the Report Card tab.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-slate-400 text-[11px]">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        Instructional Department
                      </span>
                      <span>Yesterday</span>
                    </div>
                    <h4 className="font-bold text-slate-900 dark:text-white">
                      Daily Attendance Roll Call Policy
                    </h4>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      Morning roll calls commence promptly at 8:00 AM. Any student arriving after 8:15 AM is logged as LATE. Parents can track attendance history in real time.
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Quick Launchpad to Primary Views */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div
                  onClick={() => onSelectPage('results')}
                  className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-500 cursor-pointer transition-all shadow-xs group"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                    <Award className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    View Academic Report Cards
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Official term report cards with subject grades, teacher remarks, and printable layout.
                  </p>
                </div>

                <div
                  onClick={() => onSelectPage('attendance')}
                  className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-400 dark:hover:border-emerald-500 cursor-pointer transition-all shadow-xs group"
                >
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold mb-3 group-hover:scale-105 transition-transform">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    Daily Roll Call History
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Daily morning attendance logs, punctuality metrics, and teacher remarks.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* RESULTS PAGE */}
      {activePage === 'results' && (
        <StudentResults targetStudentId={activeChild?.id} />
      )}

      {/* ATTENDANCE PAGE */}
      {activePage === 'attendance' && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Daily Attendance Roll Call</span>
                </CardTitle>
                <CardDescription>
                  Verified attendance history for {activeChild ? `${activeChild.firstName} ${activeChild.lastName} (${activeChild.admissionNumber || 'N/A'})` : 'selected student'}
                </CardDescription>
              </div>
              {activeChild && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadAttendance}
                  disabled={loadingAttendance}
                  className="flex items-center gap-1.5 text-xs self-start sm:self-auto"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingAttendance ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {loadingAttendance ? (
                <div className="p-8 flex items-center justify-center gap-2 text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
                  <span className="text-xs">Loading attendance records...</span>
                </div>
              ) : attendanceError ? (
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-900 dark:text-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>{attendanceError}</span>
                  </div>
                  <Button variant="outline" size="sm" onClick={loadAttendance} className="text-xs shrink-0 self-start sm:self-auto">
                    Try Again
                  </Button>
                </div>
              ) : !activeChild ? (
                <EmptyState
                  icon={Heart}
                  title="No child selected"
                  description="Please verify and select a linked child to view attendance records."
                  badgeText="Attendance"
                />
              ) : attendanceData?.recentRecords && attendanceData.recentRecords.length > 0 ? (
                <div className="space-y-6">
                  {/* Summary Metric Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/60 text-center">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Total Days</p>
                      <p className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                        {attendanceData.summary?.totalDays || 0}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center">
                      <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">Present</p>
                      <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                        {attendanceData.summary?.present || 0}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-center">
                      <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300">Late</p>
                      <p className="text-lg font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                        {attendanceData.summary?.late || 0}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-center">
                      <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">Absent</p>
                      <p className="text-lg font-bold text-rose-700 dark:text-rose-300 mt-0.5">
                        {attendanceData.summary?.absent || 0}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/60 text-center">
                      <p className="text-[11px] font-medium text-blue-700 dark:text-blue-300">Excused</p>
                      <p className="text-lg font-bold text-blue-700 dark:text-blue-300 mt-0.5">
                        {attendanceData.summary?.excused || 0}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700 text-center">
                      <p className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200">Attendance Rate</p>
                      <p className="text-lg font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {attendanceData.summary?.attendancePercentage ?? 100}%
                      </p>
                    </div>
                  </div>

                  {/* Daily Records Table */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-2xs">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 font-semibold uppercase border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-5 py-3.5">Date</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5">Teacher Remarks</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {attendanceData.recentRecords.map((rec) => {
                          const statusCfg = ATTENDANCE_STATUS_MAP[rec.status] || {
                            label: rec.status,
                            className: 'bg-slate-100 text-slate-700 border-slate-200',
                          };
                          const formattedDate = rec.date
                            ? new Date(rec.date).toLocaleDateString(undefined, {
                                weekday: 'short',
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                              })
                            : '-';
                          return (
                            <tr key={rec.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                                {formattedDate}
                              </td>
                              <td className="px-5 py-3.5">
                                <span className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg inline-block ${statusCfg.className}`}>
                                  {statusCfg.label}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-slate-600 dark:text-slate-300">
                                {rec.remarks || <span className="text-slate-400 italic">Punctual</span>}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState
                  icon={Clock}
                  title="No daily attendance logs recorded yet"
                  description="Daily roll call entries for this term will be listed here with dates, status, and remarks once attendance recording commences."
                  badgeText="Term Attendance"
                />
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* INVOICES & STATEMENTS */}
      {activePage === 'invoices' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Tuition & Fee Statements</CardTitle>
              <CardDescription>
                Official school invoices, receipts, and outstanding tuition balances
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={CreditCard}
              title="Tuition Ledger (Phase 8+)"
              description="Institutional billing statements and verified receipts will connect here once the PostgreSQL financial domain module is deployed."
              badgeText="Financial Ledger"
            />
          </CardContent>
        </Card>
      )}

      {/* MESSAGES */}
      {activePage === 'messages' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Teacher Communications</CardTitle>
              <CardDescription>
                Direct instructional feedback from class masters and subject teachers
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={MessageSquare}
              title="No new teacher messages"
              description="Teachers can dispatch remarks regarding student progress, assignments, and class conduct."
              badgeText="Direct Messaging"
            />
          </CardContent>
        </Card>
      )}

      {/* NOTICES */}
      {activePage === 'announcements' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>School Notices & Circulars</CardTitle>
              <CardDescription>
                Official announcements published for parents and guardians
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Bell}
              title="No active parent circulars"
              description="Official school term dates, parent-teacher conferences, and holiday notices will be posted here."
            />
          </CardContent>
        </Card>
      )}

      {/* Request Student Link Modal */}
      {showLinkModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm"
        >
          <div className="relative w-full max-w-md overflow-hidden rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Request Student Link
              </h3>
              <button
                type="button"
                onClick={() => setShowLinkModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {linkSuccess ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Link Request Submitted
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Your verification request has been forwarded to the School Administrator. Once verified, the student profile will be visible in your parent dashboard.
                </p>
                <Button variant="primary" onClick={() => setShowLinkModal(false)}>
                  Close
                </Button>
              </div>
            ) : (
              <form onSubmit={handleRequestLink} className="py-4 space-y-4">
                {linkError && (
                  <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/50 border border-rose-200 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{linkError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Student Admission Number
                  </label>
                  <input
                    type="text"
                    required
                    value={admissionNumber}
                    onChange={(e) => setAdmissionNumber(e.target.value)}
                    placeholder="e.g. STU-2026-001"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    The admission number is issued by the school administration on the student's admission letter.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Relationship to Student
                  </label>
                  <select
                    value={relationship}
                    onChange={(e) => setRelationship(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="MOTHER">Mother</option>
                    <option value="FATHER">Father</option>
                    <option value="GUARDIAN">Legal Guardian</option>
                  </select>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <Button variant="secondary" type="button" onClick={() => setShowLinkModal(false)}>
                    Cancel
                  </Button>
                  <Button variant="primary" type="submit" disabled={submittingLink}>
                    {submittingLink ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin mr-1" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <span>Submit Request</span>
                    )}
                  </Button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

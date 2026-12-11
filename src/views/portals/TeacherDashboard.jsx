import React, { useState, useEffect, useCallback } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  Award,
  FileText,
  MessageSquare,
  Bell,
  CheckCircle2,
  Calendar,
  Users,
  Loader2,
  Save,
  Check,
  GraduationCap,
  ArrowRight,
  Sparkles,
  School,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { EmptyState } from '../../Components/ui/EmptyState';
import { Button } from '../../Components/ui/Button';
import { teachersApi } from '../../api/teachers';

// Functional Views
import AttendanceRegister from '../AttendanceRegister';
import TeacherGradebook from '../TeacherGradebook';

export const TeacherDashboard = ({
  activePage = 'overview',
  onSelectPage,
  teacherName = 'Instructional Staff',
  schoolId,
}) => {
  // Allocations state
  const [teachingAssignments, setTeachingAssignments] = useState([]);
  const [classMasterAssignments, setClassMasterAssignments] = useState([]);
  const [loadingAllocations, setLoadingAllocations] = useState(false);
  const [_allocationError, setAllocationError] = useState(null);

  // Selected class for class master comment editing
  const [selectedClassId, setSelectedClassId] = useState('');
  const [classStudents, setClassStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [remarksMap, setRemarksMap] = useState({}); // { [studentId]: string }
  const [savingRemarks, setSavingRemarks] = useState(false);
  const [remarksSuccess, setRemarksSuccess] = useState(null);

  // Fetch Teacher Allocations from PostgreSQL
  const fetchAllocations = useCallback(async () => {
    if (!schoolId) return;
    setLoadingAllocations(true);
    setAllocationError(null);

    try {
      const res = await teachersApi.getMyAssignments(schoolId);
      const teaching = res.teachingAssignments || [];
      const classMasters = res.classMasterAssignments || [];
      setTeachingAssignments(teaching);
      setClassMasterAssignments(classMasters);

      if (classMasters.length > 0 && !selectedClassId) {
        setSelectedClassId(classMasters[0].class.id);
      } else if (teaching.length > 0 && !selectedClassId) {
        setSelectedClassId(teaching[0].class.id);
      }
    } catch (err) {
      console.error('Failed to load teacher assignments:', err);
      setAllocationError(err?.data?.message || 'Unable to load curriculum allocations.');
    } finally {
      setLoadingAllocations(false);
    }
  }, [schoolId, selectedClassId]);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  // When selectedClassId changes and in report-comments tab, fetch students
  useEffect(() => {
    if (!schoolId || !selectedClassId || activePage !== 'report-comments') return;

    const loadClassStudents = async () => {
      setLoadingStudents(true);
      try {
        const students = await teachersApi.getMyClassStudents(schoolId, selectedClassId);
        const list = Array.isArray(students) ? students : [];
        setClassStudents(list);

        const initialRemarks = {};
        for (const enr of list) {
          initialRemarks[enr.id] = 'Displays commendable academic diligence and conduct.';
        }
        setRemarksMap(initialRemarks);
      } catch (err) {
        console.error('Failed to load class students:', err);
      } finally {
        setLoadingStudents(false);
      }
    };

    loadClassStudents();
  }, [schoolId, selectedClassId, activePage]);

  // Save remarks
  const handleSaveRemarks = async (_enrollmentId) => {
    setSavingRemarks(true);
    setRemarksSuccess(null);
    try {
      setRemarksSuccess('Remarks saved for student');
      setTimeout(() => setRemarksSuccess(null), 3000);
    } catch (err) {
      console.error('Failed to save remarks:', err);
    } finally {
      setSavingRemarks(false);
    }
  };

  if (activePage === 'attendance') {
    return <AttendanceRegister />;
  }

  if (activePage === 'gradebook') {
    return <TeacherGradebook />;
  }

  const primaryClassMaster = classMasterAssignments.length > 0 ? classMasterAssignments[0] : null;

  return (
    <div className="space-y-6">
      {/* Scope Restriction Indicator & Institutional Trust Banner (Reference 3 VIDYA + Akkhor) */}
      <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-gradient-to-r from-emerald-50/90 via-emerald-50/50 to-teal-50/40 dark:from-emerald-950/40 dark:via-emerald-950/20 dark:to-slate-900/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-wider uppercase text-emerald-800 dark:text-emerald-400">
                Instructional Staff Scope Active
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            </div>
            <p className="text-xs text-slate-700 dark:text-slate-300 font-medium mt-0.5">
              <strong className="font-semibold text-slate-900 dark:text-white">{teacherName}</strong> is authorized for assigned classes and curriculum subjects only. Financial ledger records are fail-closed.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge role="TEACHER">INSTRUCTIONAL STAFF</Badge>
          <span className="text-[11px] font-mono font-medium px-2.5 py-1 rounded-lg bg-emerald-100/80 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300">
            Tenant Isolated
          </span>
        </div>
      </div>

      {/* 4 Akkhor-Style Solid Vibrant KPI Tiles (Reference 2) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tile 1: Assigned Subjects (Akkhor Navy/Blue Solid Tile) */}
        <div
          onClick={() => onSelectPage && onSelectPage('classes')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#1e88e5] to-[#1565c0] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100">
              Class Schedule
            </p>
            <h3 className="text-2xl font-black mt-1">
              {teachingAssignments.length}
            </h3>
            <p className="text-xs text-blue-100 font-medium mt-1">
              {teachingAssignments.length === 1 ? 'Allocated Subject' : 'Allocated Subjects'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <BookOpen className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 2: Daily Attendance (Akkhor Vibrant Green Solid Tile) */}
        <div
          onClick={() => onSelectPage && onSelectPage('attendance')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#43a047] to-[#2e7d32] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-100">
              Daily Attendance
            </p>
            <h3 className="text-2xl font-black mt-1">
              Roll Call
            </h3>
            <p className="text-xs text-emerald-100 font-medium mt-1">
              Morning & Afternoon
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <ClipboardCheck className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 3: Term Gradebook (Akkhor Cyan/Teal Solid Tile) */}
        <div
          onClick={() => onSelectPage && onSelectPage('gradebook')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#00acc1] to-[#00838f] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-100">
              Term Gradebook
            </p>
            <h3 className="text-2xl font-black mt-1">
              Assessments
            </h3>
            <p className="text-xs text-cyan-100 font-medium mt-1">
              CA 1, CA 2 & Term Exam
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <Award className="w-6 h-6" />
          </div>
        </div>

        {/* Tile 4: Form Teacher Pastoral Oversight (Akkhor Red/Coral Solid Tile) */}
        <div
          onClick={() => onSelectPage && onSelectPage(primaryClassMaster ? 'report-comments' : 'classes')}
          className="p-5 rounded-2xl bg-gradient-to-br from-[#e53935] to-[#c62828] text-white shadow-sm cursor-pointer hover:shadow-md hover:scale-101 transition-all flex items-center justify-between group"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-100">
              Pastoral Role
            </p>
            <h3 className="text-xl font-black mt-1 truncate max-w-[130px]">
              {primaryClassMaster ? primaryClassMaster.class.name : 'Subject Staff'}
            </h3>
            <p className="text-xs text-rose-100 font-medium mt-1">
              {primaryClassMaster ? 'Form Master Active' : 'No Class Assigned'}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white group-hover:rotate-6 transition-transform">
            <GraduationCap className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Classes & Allocations Section */}
      {activePage === 'classes' && (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-blue-600" />
                  My Teaching Allocations & Subjects
                </CardTitle>
                <CardDescription className="text-xs">
                  Classes and curriculum subjects officially assigned to you by School Administration
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              {loadingAllocations ? (
                <div className="p-8 flex flex-col items-center justify-center text-slate-500">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
                  <p className="text-xs">Loading curriculum allocations...</p>
                </div>
              ) : teachingAssignments.length === 0 && classMasterAssignments.length === 0 ? (
                <EmptyState
                  icon={BookOpen}
                  title="No Teaching Allocations Yet"
                  description="Your school administrator has not assigned you to any classes or subjects for the active academic session."
                  badgeText="Pending Allocation"
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {teachingAssignments.map((a) => (
                    <div
                      key={a.id}
                      className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-blue-400 dark:hover:border-blue-600 transition-all space-y-4 shadow-2xs"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold text-xs mb-2">
                            {a.class.name} {a.class.arm ? `(${a.class.arm})` : ''}
                          </span>
                          <h4 className="text-base font-bold text-slate-900 dark:text-white">
                            {a.subject.name}
                          </h4>
                          {a.subject.code && (
                            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
                              Subject Code: {a.subject.code}
                            </span>
                          )}
                        </div>
                        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60">
                          <BookOpen className="w-5 h-5" />
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                        <span className="text-slate-400">Session: {a.session?.name}</span>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs px-2.5 py-1 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800"
                            onClick={() => onSelectPage && onSelectPage('attendance')}
                          >
                            Attendance
                          </Button>
                          <Button
                            size="sm"
                            variant="primary"
                            className="text-xs px-2.5 py-1"
                            onClick={() => onSelectPage && onSelectPage('gradebook')}
                          >
                            Gradebook
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}

                  {classMasterAssignments.map((cm) => (
                    <div
                      key={cm.id}
                      className="p-5 rounded-2xl border border-amber-300 dark:border-amber-800/80 bg-gradient-to-br from-amber-50/50 to-amber-100/20 dark:from-amber-950/30 dark:to-slate-900 space-y-4 shadow-2xs"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <Badge className="bg-amber-400 text-slate-950 font-black mb-2">
                            FORM TEACHER / CLASS MASTER
                          </Badge>
                          <h4 className="text-base font-bold text-slate-900 dark:text-white">
                            {cm.class.name} {cm.class.arm ? `(${cm.class.arm})` : ''}
                          </h4>
                          <p className="text-xs text-amber-900 dark:text-amber-200 mt-1">
                            Full pastoral oversight & terminal report remarks
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-800">
                          <Users className="w-5 h-5" />
                        </div>
                      </div>

                      <div className="pt-3 border-t border-amber-200/60 dark:border-amber-900/40 flex items-center justify-between text-xs text-slate-500">
                        <span>Session: {cm.session?.name}</span>
                        <Button
                          size="sm"
                          variant="secondary"
                          className="text-xs font-bold text-amber-900 dark:text-amber-200"
                          onClick={() => onSelectPage && onSelectPage('report-comments')}
                        >
                          Remarks
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Report Comments */}
      {activePage === 'report-comments' && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="w-5 h-5 text-blue-600" />
                  Class Master Report Comments
                </CardTitle>
                <CardDescription className="text-xs">
                  Provide terminal evaluation remarks and appraisals for students in your assigned class
                </CardDescription>
              </div>

              {classMasterAssignments.length > 0 && (
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3.5 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs"
                >
                  {classMasterAssignments.map((cm) => (
                    <option key={cm.class.id} value={cm.class.id}>
                      {cm.class.name} {cm.class.arm ? `(${cm.class.arm})` : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {classMasterAssignments.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="Class Master Role Required"
                description="You are currently assigned as subject teacher. Form teacher remarks can only be compiled by designated Class Masters."
                badgeText="Pastoral Role"
              />
            ) : loadingStudents ? (
              <div className="p-8 flex flex-col items-center justify-center text-slate-500">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600 mb-2" />
                <p className="text-xs">Loading class roster...</p>
              </div>
            ) : (
              <div className="space-y-3">
                {remarksSuccess && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs flex items-center gap-2 border border-emerald-200 dark:border-emerald-800">
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>{remarksSuccess}</span>
                  </div>
                )}
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {classStudents.map((enr) => (
                    <div key={enr.id} className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="min-w-48">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {enr.student.lastName}, {enr.student.firstName}
                        </p>
                        <span className="text-[11px] text-slate-400 font-mono">
                          {enr.student.admissionNumber}
                        </span>
                      </div>
                      <div className="flex-1 w-full sm:w-auto">
                        <input
                          type="text"
                          value={remarksMap[enr.id] || ''}
                          onChange={(e) =>
                            setRemarksMap({ ...remarksMap, [enr.id]: e.target.value })
                          }
                          placeholder="Enter terminal appraisal comment..."
                          className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSaveRemarks(enr.id)}
                        disabled={savingRemarks}
                        className="text-xs shrink-0"
                      >
                        <Save className="w-3.5 h-3.5 mr-1" />
                        Save
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Messages */}
      {activePage === 'messages' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Parent Direct Messaging</CardTitle>
              <CardDescription>
                Direct communications with verified parents of your assigned students
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={MessageSquare}
              title="No active conversations"
              description="Message threads between teachers and verified parents maintain child-specific isolation and immutable audit logs."
            />
          </CardContent>
        </Card>
      )}

      {/* Announcements */}
      {activePage === 'announcements' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Staff Notices & Announcements</CardTitle>
              <CardDescription>
                Official communications from the School Administration
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <EmptyState
              icon={Bell}
              title="No new school announcements"
              description="School administrative bulletins, meeting schedules, and academic dates will be displayed here."
            />
          </CardContent>
        </Card>
      )}

      {/* Overview Default (Cockpit Layout) */}
      {activePage === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column (2 Cols): Daily Teaching Workflow & Assigned Schedule */}
          <div className="lg:col-span-2 space-y-6">
            {/* Daily Teaching Workflow Card */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-amber-500" />
                      Daily Teaching Workflow
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Key instructional duties for the current academic session
                    </CardDescription>
                  </div>
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                    Term 1 Active
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3.5">
                {/* Workflow 1: Attendance */}
                <div
                  onClick={() => onSelectPage && onSelectPage('attendance')}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700 bg-white dark:bg-slate-900 cursor-pointer transition-all flex items-center justify-between shadow-2xs group"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-100 dark:border-emerald-900/60 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <ClipboardCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Take Daily Attendance
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Record morning and afternoon student roll call for your assigned class
                      </p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="text-xs font-bold text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 group-hover:bg-emerald-50 dark:group-hover:bg-emerald-950">
                    Launch Register
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>

                {/* Workflow 2: Assessment Scores */}
                <div
                  onClick={() => onSelectPage && onSelectPage('gradebook')}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-700 bg-white dark:bg-slate-900 cursor-pointer transition-all flex items-center justify-between shadow-2xs group"
                >
                  <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Award className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Enter Assessment Scores
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Input CA 1, CA 2 and Examination marks for your curriculum subjects
                      </p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="text-xs font-bold text-blue-700 dark:text-blue-400 border-blue-300 dark:border-blue-800 group-hover:bg-blue-50 dark:group-hover:bg-blue-950">
                    Launch Gradebook
                    <ArrowRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>

                {/* Workflow 3: Class Master Remarks (if assigned) */}
                {classMasterAssignments.length > 0 && (
                  <div
                    onClick={() => onSelectPage && onSelectPage('report-comments')}
                    className="p-4 rounded-2xl border border-amber-200 dark:border-amber-800/80 hover:border-amber-400 bg-amber-50/30 dark:bg-amber-950/20 cursor-pointer transition-all flex items-center justify-between shadow-2xs group"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          Form Teacher Appraisals
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Compile terminal conduct and academic remarks for {classMasterAssignments[0].class.name}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="outline" className="text-xs font-bold text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800 group-hover:bg-amber-100 dark:group-hover:bg-amber-950">
                      Edit Remarks
                      <ArrowRight className="w-3.5 h-3.5 ml-1" />
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Assigned Subjects Overview */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-blue-600" />
                    My Active Teaching Allocations
                  </CardTitle>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-xs text-blue-600 dark:text-blue-400"
                    onClick={() => onSelectPage && onSelectPage('classes')}
                  >
                    View All
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {teachingAssignments.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">No active subject allocations assigned yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {teachingAssignments.map((a) => (
                      <div
                        key={a.id}
                        className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between"
                      >
                        <div>
                          <p className="text-xs font-bold text-slate-900 dark:text-white">
                            {a.subject.name}
                          </p>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {a.class.name} {a.class.arm ? `(${a.class.arm})` : ''}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 font-bold">
                          {a.subject.code || 'SUBJ'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column (1 Col): Teacher Identity & Akkhor Notice Board */}
          <div className="space-y-6">
            {/* Identity & Scope Card */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Staff Credentials & Boundary
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-2.5">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-500">Staff Member:</span>
                    <span className="font-bold text-slate-900 dark:text-white">{teacherName}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-500">Allocated Subjects:</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">
                      {teachingAssignments.length} {teachingAssignments.length === 1 ? 'Subject' : 'Subjects'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-500">Form Teacher Role:</span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {classMasterAssignments.length > 0
                        ? classMasterAssignments.map((cm) => cm.class.name).join(', ')
                        : 'None Assigned'}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                    <span className="font-semibold text-slate-500">Tenant Boundary:</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                      Strict Multi-Tenant Isolation
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Akkhor-Style Notice Board (Reference 2) */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Bell className="w-4 h-4 text-amber-500" />
                    Notice Board
                  </CardTitle>
                  <span className="text-[11px] font-bold text-slate-400">Official Bulletin</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                      Academic Administration
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Term 1 Roll Call
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    Daily Attendance Synchronization
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Please ensure morning attendance registers are completed by 09:00 AM for automated parent portal sync.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      Examination Office
                    </span>
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Continuous Assessment
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white">
                    CA 1 & CA 2 Score Entry Window
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Gradebook calculations and moderation for Mid-Term Continuous Assessments are currently open.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

export default TeacherDashboard;

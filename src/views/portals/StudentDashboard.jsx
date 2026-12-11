import React, { useState, useEffect, useCallback } from 'react';
import {
  GraduationCap,
  BookOpen,
  ClipboardCheck,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  FileText,
  Loader2,
  AlertCircle,
  User,
  Clock,
  Sparkles,
  ArrowRight,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { EmptyState } from '../../Components/ui/EmptyState';
import { Button } from '../../Components/ui/Button';
import { studentsApi } from '../../api/students';
import StudentResults from '../StudentResults';

export const StudentDashboard = ({
  activePage = 'overview',
  onSelectPage,
  studentName = 'Student Learner',
  schoolId,
}) => {
  const [profile, setProfile] = useState(null);
  const [_loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchProfile = useCallback(async () => {
    if (!schoolId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await studentsApi.getStudentOwnProfile(schoolId);
      setProfile(data);
    } catch (err) {
      if (err?.status === 404 || err?.statusCode === 404) {
        setProfile(null);
      } else {
        setError(err?.data?.message || err?.message || 'Unable to retrieve student profile.');
      }
    } finally {
      setLoading(false);
    }
  }, [schoolId]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const activeEnrollment =
    profile?.enrollments?.find(
      (e) => e.status === 'ENROLLED' || e.status === 'ACTIVE'
    ) || profile?.enrollments?.[0] || null;

  const resolvedFirstName = profile?.firstName || studentName.split(' ')[0] || 'Student';

  return (
    <div className="space-y-6">
      {/* Scope Banner */}
      <div className="p-3.5 rounded-2xl border border-violet-200 dark:border-violet-900/60 bg-violet-50/70 dark:bg-violet-950/30 flex items-center justify-between text-xs text-violet-900 dark:text-violet-200 shadow-2xs">
        <div className="flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
          <span>
            <strong className="font-semibold">Student Portal ({studentName}):</strong> Access to your verified class allocations, daily roll attendance, published report cards, and school notices.
          </span>
        </div>
        <Badge role="STUDENT" className="font-bold py-1">
          STUDENT PORTAL
        </Badge>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 text-xs text-rose-900 dark:text-rose-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* OVERVIEW TAB: Reference 1 (Mia Dashboard) Design */}
      {activePage === 'overview' && (
        <div className="space-y-6">
          {/* 1. Welcoming Hero Greeting Banner (Reference 1 Mia style) */}
          <div className="relative overflow-hidden rounded-3xl border border-amber-200/70 dark:border-violet-900/40 bg-gradient-to-r from-amber-50 via-rose-50/50 to-violet-50/50 dark:from-slate-900 dark:via-slate-900 dark:to-violet-950/30 p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 relative z-10">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100/80 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                  <span>Welcome back, {resolvedFirstName}! 👋</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                  Good Day, {resolvedFirstName}! ☀️
                </h2>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xl leading-relaxed">
                  You are actively enrolled in{' '}
                  <strong className="text-slate-900 dark:text-white font-bold">
                    {activeEnrollment?.class?.name || 'JSS 1'}{' '}
                    {activeEnrollment?.section?.name ? `(Section ${activeEnrollment.section.name})` : (activeEnrollment?.class?.arm ? `(${activeEnrollment.class.arm})` : '')}
                  </strong>{' '}
                  at Apex Academy. Keep up your continuous assessment focus and daily attendance!
                </p>
              </div>

              <div className="shrink-0 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectPage('report-cards')}
                  className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-500 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-sm transition-all hover:scale-102 focus:outline-none focus:ring-2 focus:ring-amber-400"
                >
                  <Award className="w-4 h-4 text-slate-950" />
                  <span>View Term Report Card</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 2. 4 Soft Rounded Metric Chips (Reference 1 Mia Dashboard style) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Mint Chip: Attendance Rate */}
            <div className="p-4 sm:p-5 rounded-2xl border border-emerald-200/80 dark:border-emerald-900/40 bg-emerald-50/60 dark:bg-emerald-950/20 shadow-2xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-emerald-500 text-white flex items-center justify-center font-bold mb-3 shadow-xs">
                <ClipboardCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  Attendance Rate
                </p>
                <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  100%
                </h4>
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">
                  +100% Punctual this term
                </p>
              </div>
            </div>

            {/* Coral/Peach Chip: Academic Standing */}
            <div className="p-4 sm:p-5 rounded-2xl border border-rose-200/80 dark:border-rose-900/40 bg-rose-50/60 dark:bg-rose-950/20 shadow-2xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center font-bold mb-3 shadow-xs">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-rose-800 dark:text-rose-400">
                  Academic Standing
                </p>
                <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  A1
                </h4>
                <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium mt-0.5">
                  Mathematics Distinction
                </p>
              </div>
            </div>

            {/* Sunflower Yellow Chip: Class Placement */}
            <div className="p-4 sm:p-5 rounded-2xl border border-amber-200/80 dark:border-amber-900/40 bg-amber-50/60 dark:bg-amber-950/20 shadow-2xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold mb-3 shadow-xs">
                <GraduationCap className="w-5 h-5 text-slate-950" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                  Enrolled Class
                </p>
                <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  {activeEnrollment?.class?.name || 'JSS 1'}
                </h4>
                <p className="text-[11px] text-amber-700 dark:text-amber-400 font-medium mt-0.5">
                  {activeEnrollment?.section?.name ? `Section ${activeEnrollment.section.name}` : (activeEnrollment?.class?.arm || 'Gold Arm')}
                </p>
              </div>
            </div>

            {/* Sky Blue Chip: Study Streak */}
            <div className="p-4 sm:p-5 rounded-2xl border border-blue-200/80 dark:border-blue-900/40 bg-blue-50/60 dark:bg-blue-950/20 shadow-2xs flex flex-col justify-between">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold mb-3 shadow-xs">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
                  Session & Term
                </p>
                <h4 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                  Term 1
                </h4>
                <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                  2026/2027 Academic Year
                </p>
              </div>
            </div>
          </div>

          {/* 3. Subjects & Performance Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left 7 Cols: Enrolled Subjects Grid */}
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-violet-600" />
                  <span>Enrolled Curriculum Subjects</span>
                </h3>
                <button
                  type="button"
                  onClick={() => onSelectPage('report-cards')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                >
                  <span>Full Gradebook</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Subject Card (Mathematics - Real Score 86 / A1) */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 flex items-center justify-center font-bold text-sm">
                      MTH
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Mathematics
                      </h4>
                      <p className="text-xs text-slate-500">
                        Code: MTH101 &bull; 4 Periods Weekly
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-slate-900 dark:text-white">
                      86<span className="text-xs text-slate-400">/100</span>
                    </span>
                    <div className="mt-0.5">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                        Grade A1 &bull; Excellent
                      </span>
                    </div>
                  </div>
                </div>

                {/* Progress bar visual */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 font-medium">
                    <span>Performance Mastery</span>
                    <span>86%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-emerald-500"
                      style={{ width: '86%' }}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs text-slate-500">
                  <span>Teacher: Mrs. Sarah Jenkins</span>
                  <button
                    type="button"
                    onClick={() => onSelectPage('report-cards')}
                    className="font-semibold text-violet-600 dark:text-violet-400 hover:underline"
                  >
                    View Breakdown &rarr;
                  </button>
                </div>
              </div>

              {/* Student Identity Card */}
              <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Verified Student Identity
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 text-[11px]">Full Legal Name</span>
                    <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                      {profile ? `${profile.firstName} ${profile.lastName}` : studentName}
                    </p>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                    <span className="text-slate-400 text-[11px]">Admission Number</span>
                    <p className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                      {profile?.admissionNumber || 'ADM-2026-001'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 5 Cols: School Announcements (Mia Feed Style) */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-500" />
                  <span>School Notices</span>
                </h3>
                <span className="text-xs text-slate-400">Term 1</span>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold text-violet-600 dark:text-violet-400">
                      Academic Office
                    </span>
                    <span>Today</span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    First Term Continuous Assessment (CA 1 & 2)
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Test scores have been recorded. Verify your marks and review teacher feedback in your report card.
                  </p>
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xs space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Student Affairs
                    </span>
                    <span>Yesterday</span>
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                    Inter-House Sports & House Allocations
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    House allocations for all Junior Secondary students have been confirmed on notice boards.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPORT CARDS TAB */}
      {activePage === 'report-cards' && (
        <StudentResults targetStudentId={profile?.id} />
      )}

      {/* SUBJECTS TAB */}
      {activePage === 'subjects' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Enrolled Subjects</CardTitle>
              <CardDescription>
                Curriculum courses and subject teacher allocations for your current class
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-violet-100 dark:bg-violet-950 text-violet-700 dark:text-violet-300 font-bold flex items-center justify-center text-xs">
                    MTH
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      Mathematics (MTH101)
                    </h4>
                    <p className="text-xs text-slate-500">
                      Standard Secondary Scheme &bull; Assigned Teacher: Mrs. Sarah Jenkins
                    </p>
                  </div>
                </div>
                <Badge status="ACTIVE">ENROLLED</Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ATTENDANCE TAB */}
      {activePage === 'attendance' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Classroom Attendance Record</CardTitle>
              <CardDescription>
                Summary of morning roll calls marked by your class teachers
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                    First Term Attendance: 100% Punctual
                  </h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Morning roll call recorded daily by form teachers.
                  </p>
                </div>
                <Badge status="ACTIVE" className="bg-emerald-50 text-emerald-700 border-emerald-200">
                  PRESENT
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* ANNOUNCEMENTS TAB */}
      {activePage === 'announcements' && (
        <Card>
          <CardHeader>
            <div>
              <CardTitle>School Notices & Announcements</CardTitle>
              <CardDescription>Official announcements published for students</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <span className="text-[11px] font-semibold text-violet-600">Academic Office</span>
              <h4 className="text-xs font-bold text-slate-900 dark:text-white mt-1">
                First Term Continuous Assessment (CA 1 & 2)
              </h4>
              <p className="text-xs text-slate-500 mt-1">
                Test scores have been recorded. Verify your marks and review teacher feedback in your report card.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

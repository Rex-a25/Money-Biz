import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  CheckCircle2,
  XCircle,
  Clock,
  HelpCircle,
  Save,
  Loader2,
  BarChart2,
  Users,
  AlertCircle,
  Check,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { attendanceApi } from '../api/attendance';
import { classesApi } from '../api/classes';
import { teachersApi } from '../api/teachers';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../Components/ui/Card';
import { Button } from '../Components/ui/Button';
import { Badge } from '../Components/ui/Badge';

const STATUS_CONFIGS = {
  PRESENT: {
    label: 'Present',
    icon: CheckCircle2,
    bg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    activeBg: 'bg-emerald-600 text-white border-emerald-600',
  },
  LATE: {
    label: 'Late',
    icon: Clock,
    bg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    activeBg: 'bg-amber-600 text-white border-amber-600',
  },
  ABSENT: {
    label: 'Absent',
    icon: XCircle,
    bg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    activeBg: 'bg-rose-600 text-white border-rose-600',
  },
  EXCUSED: {
    label: 'Excused',
    icon: HelpCircle,
    bg: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    activeBg: 'bg-blue-600 text-white border-blue-600',
  },
};

const AttendanceRegister = () => {
  const { activeSchool, activeRole } = useAuth();
  const schoolId = activeSchool?.schoolId;

  // Selection state
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [viewMode, setViewMode] = useState('daily'); // 'daily' | 'summary'

  // Data state
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({}); // { [enrollmentId]: { status: 'PRESENT', remarks: '' } }
  const [summaryReport, setSummaryReport] = useState(null);

  // Status state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // 1. Fetch accessible classes for this school
  useEffect(() => {
    if (!schoolId) return;

    const loadInitialClasses = async () => {
      try {
        if (activeRole === 'TEACHER') {
          // If teacher, query self-scoped allocations
          const myAssignments = await teachersApi.getMyAssignments(schoolId);
          const assignedClasses = [];
          const seen = new Set();

          for (const item of [...(myAssignments.teachingAssignments || []), ...(myAssignments.classMasterAssignments || [])]) {
            if (item.class && !seen.has(item.class.id)) {
              seen.add(item.class.id);
              assignedClasses.push(item.class);
            }
          }

          setClasses(assignedClasses);
          if (assignedClasses.length > 0) {
            setSelectedClassId(assignedClasses[0].id);
          }
        } else {
          // If school admin, query all school classes
          const schoolClasses = await classesApi.getClasses(schoolId);
          const list = Array.isArray(schoolClasses) ? schoolClasses : [];
          setClasses(list);
          if (list.length > 0) {
            setSelectedClassId(list[0].id);
          }
        }
      } catch (err) {
        console.error('Failed to load classes for attendance:', err);
        setError('Unable to load classes.');
      }
    };

    loadInitialClasses();
  }, [schoolId, activeRole]);

  // 2. Fetch students and existing records when class or date changes
  const loadClassAttendanceData = useCallback(async () => {
    if (!schoolId || !selectedClassId) return;

    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      // 1. Fetch active students in class
      const enrollments = await teachersApi.getMyClassStudents(schoolId, selectedClassId);
      const studentList = Array.isArray(enrollments) ? enrollments : [];
      setStudents(studentList);

      // 2. Fetch existing attendance records on selectedDate
      const existingRecords = await attendanceApi.getClassAttendance(
        schoolId,
        selectedClassId,
        selectedDate,
      );

      // Initialize map
      const initialMap = {};
      const recordMap = new Map();
      if (Array.isArray(existingRecords)) {
        for (const r of existingRecords) {
          recordMap.set(r.enrollmentId, r);
        }
      }

      for (const enr of studentList) {
        const existing = recordMap.get(enr.id);
        initialMap[enr.id] = {
          status: existing ? existing.status : 'PRESENT',
          remarks: existing?.remarks || '',
        };
      }

      setAttendanceMap(initialMap);

      // 3. If in summary mode, fetch summary report
      if (viewMode === 'summary') {
        const report = await attendanceApi.getClassAttendanceSummary(schoolId, selectedClassId);
        setSummaryReport(report);
      }
    } catch (err) {
      console.error('Failed to load class attendance:', err);
      setError(err?.data?.message || 'Failed to retrieve attendance roster.');
    } finally {
      setLoading(false);
    }
  }, [schoolId, selectedClassId, selectedDate, viewMode]);

  useEffect(() => {
    loadClassAttendanceData();
  }, [loadClassAttendanceData]);

  // Status toggle handler
  const setStudentStatus = (enrollmentId, status) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [enrollmentId]: {
        ...(prev[enrollmentId] || {}),
        status,
      },
    }));
  };

  const setStudentRemarks = (enrollmentId, remarks) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [enrollmentId]: {
        ...(prev[enrollmentId] || {}),
        remarks,
      },
    }));
  };

  const markAll = (status) => {
    setAttendanceMap((prev) => {
      const next = { ...prev };
      for (const enr of students) {
        next[enr.id] = {
          ...(next[enr.id] || {}),
          status,
        };
      }
      return next;
    });
  };

  // Save attendance
  const handleSaveAttendance = async () => {
    if (!schoolId || !selectedClassId || students.length === 0) return;

    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const records = students.map((enr) => ({
        enrollmentId: enr.id,
        status: attendanceMap[enr.id]?.status || 'PRESENT',
        remarks: attendanceMap[enr.id]?.remarks || undefined,
      }));

      const res = await attendanceApi.recordBatchAttendance(schoolId, {
        classId: selectedClassId,
        date: selectedDate,
        records,
      });

      setSuccessMessage(res.message || 'Attendance saved successfully!');
    } catch (err) {
      console.error('Failed to save attendance:', err);
      setError(err?.data?.message || 'Error recording attendance.');
    } finally {
      setSaving(false);
    }
  };

  // Quick statistics
  const totalCount = students.length;
  const presentCount = Object.values(attendanceMap).filter((v) => v.status === 'PRESENT').length;
  const lateCount = Object.values(attendanceMap).filter((v) => v.status === 'LATE').length;
  const absentCount = Object.values(attendanceMap).filter((v) => v.status === 'ABSENT').length;
  const excusedCount = Object.values(attendanceMap).filter((v) => v.status === 'EXCUSED').length;
  const attendanceRate = totalCount > 0 ? Math.round(((presentCount + lateCount) / totalCount) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* Top Controls Bar */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Class Attendance Register
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Record daily roll calls and generate term attendance reports
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              {/* Class Selector */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Class
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-medium"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.arm ? `(${c.arm})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date Selector */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500 font-medium"
                />
              </div>

              {/* View Mode Toggle */}
              <div className="pt-5 flex gap-1">
                <Button
                  variant={viewMode === 'daily' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('daily')}
                  className={viewMode === 'daily' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}
                >
                  Roll Call
                </Button>
                <Button
                  variant={viewMode === 'summary' ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setViewMode('summary')}
                  className={viewMode === 'summary' ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''}
                >
                  <BarChart2 className="w-3.5 h-3.5 mr-1" />
                  Term Report
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Alerts */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-200 text-sm flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* DAILY ROLL CALL VIEW */}
      {viewMode === 'daily' && (
        <>
          {/* Quick Metrics & Actions Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Rate</span>
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{attendanceRate}%</p>
            </div>
            <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-center">
              <span className="text-[11px] font-semibold uppercase text-emerald-700 dark:text-emerald-300">Present</span>
              <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">{presentCount}</p>
            </div>
            <div className="p-3.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 text-center">
              <span className="text-[11px] font-semibold uppercase text-amber-700 dark:text-amber-300">Late</span>
              <p className="text-xl font-bold text-amber-700 dark:text-amber-300 mt-0.5">{lateCount}</p>
            </div>
            <div className="p-3.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 text-center">
              <span className="text-[11px] font-semibold uppercase text-rose-700 dark:text-rose-300">Absent</span>
              <p className="text-xl font-bold text-rose-700 dark:text-rose-300 mt-0.5">{absentCount}</p>
            </div>
            <div className="p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 text-center">
              <span className="text-[11px] font-semibold uppercase text-blue-700 dark:text-blue-300">Excused</span>
              <p className="text-xl font-bold text-blue-700 dark:text-blue-300 mt-0.5">{excusedCount}</p>
            </div>
          </div>

          {/* Quick Mark Shortcuts */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">Quick Mark:</span>
              <Button size="sm" variant="outline" onClick={() => markAll('PRESENT')} className="text-xs">
                All Present
              </Button>
              <Button size="sm" variant="outline" onClick={() => markAll('ABSENT')} className="text-xs">
                All Absent
              </Button>
            </div>

            <Button
              onClick={handleSaveAttendance}
              disabled={saving || loading || students.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 text-xs"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Register ({selectedDate})</span>
            </Button>
          </div>

          {/* Student Roster Table */}
          <Card>
            <CardContent className="p-0">
              {loading ? (
                <div className="p-12 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mb-2" />
                  <p className="text-xs font-medium">Loading class roster & roll call...</p>
                </div>
              ) : students.length === 0 ? (
                <div className="p-12 text-center text-slate-500 dark:text-slate-400">
                  <Users className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                  <p className="font-semibold text-sm">No active students enrolled in this class.</p>
                  <p className="text-xs text-slate-400 mt-1">Select a class with active enrollments.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 dark:bg-slate-950/70 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-5 py-3">#</th>
                        <th className="px-5 py-3">Student Name</th>
                        <th className="px-5 py-3">Admission No.</th>
                        <th className="px-5 py-3">Section</th>
                        <th className="px-5 py-3 text-center">Status</th>
                        <th className="px-5 py-3">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {students.map((enr, idx) => {
                        const currentStatus = attendanceMap[enr.id]?.status || 'PRESENT';
                        const currentRemarks = attendanceMap[enr.id]?.remarks || '';

                        return (
                          <tr key={enr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="px-5 py-3 text-xs text-slate-400 font-mono">{idx + 1}</td>
                            <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                              {enr.student.lastName}, {enr.student.firstName} {enr.student.middleName || ''}
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400 font-mono">
                              {enr.student.admissionNumber}
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                              {enr.section?.name || 'Main'}
                            </td>
                            <td className="px-5 py-3">
                              <div className="flex items-center justify-center gap-1.5">
                                {Object.entries(STATUS_CONFIGS).map(([key, cfg]) => {
                                  const isActive = currentStatus === key;
                                  const Icon = cfg.icon;
                                  return (
                                    <button
                                      key={key}
                                      type="button"
                                      onClick={() => setStudentStatus(enr.id, key)}
                                      className={`px-2 py-1 text-xs font-semibold rounded-md flex items-center gap-1 border transition-all ${
                                        isActive ? cfg.activeBg : `${cfg.bg} opacity-70 hover:opacity-100`
                                      }`}
                                    >
                                      <Icon className="w-3 h-3" />
                                      <span className="hidden sm:inline">{cfg.label}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-5 py-3">
                              <input
                                type="text"
                                placeholder="Optional note..."
                                value={currentRemarks}
                                onChange={(e) => setStudentRemarks(enr.id, e.target.value)}
                                className="w-full px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* TERM SUMMARY REPORT VIEW */}
      {viewMode === 'summary' && summaryReport && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>Term Attendance Overview</span>
              <Badge variant="outline" className="text-emerald-600 border-emerald-300">
                Class Average: {summaryReport.classAverageAttendance}%
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Recorded across {summaryReport.distinctSessionDays} distinct school days for {summaryReport.totalStudents} enrolled students.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/70 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-5 py-3">Student</th>
                    <th className="px-5 py-3">Admission #</th>
                    <th className="px-5 py-3 text-center text-emerald-600">Present</th>
                    <th className="px-5 py-3 text-center text-amber-600">Late</th>
                    <th className="px-5 py-3 text-center text-rose-600">Absent</th>
                    <th className="px-5 py-3 text-center text-blue-600">Excused</th>
                    <th className="px-5 py-3 text-right">Attendance %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {summaryReport.students.map((st) => (
                    <tr key={st.enrollmentId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                        {st.student.lastName}, {st.student.firstName}
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400 font-mono">
                        {st.student.admissionNumber}
                      </td>
                      <td className="px-5 py-3 text-center font-medium text-emerald-700 dark:text-emerald-400">{st.present}</td>
                      <td className="px-5 py-3 text-center font-medium text-amber-700 dark:text-amber-400">{st.late}</td>
                      <td className="px-5 py-3 text-center font-medium text-rose-700 dark:text-rose-400">{st.absent}</td>
                      <td className="px-5 py-3 text-center font-medium text-blue-700 dark:text-blue-400">{st.excused}</td>
                      <td className="px-5 py-3 text-right font-bold text-slate-900 dark:text-white">
                        {st.attendancePercentage}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AttendanceRegister;

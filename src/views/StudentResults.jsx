import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  Printer,
  Calendar,
  User,
  GraduationCap,
  ClipboardCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileText,
  School,
  Lock,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { assessmentsApi } from '../api/assessments';
import { studentsApi } from '../api/students';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../Components/ui/Card';
import { Button } from '../Components/ui/Button';
import { Badge } from '../Components/ui/Badge';

const StudentResults = ({ targetStudentId = null }) => {
  const { activeSchool, activeRole } = useAuth();
  const schoolId = activeSchool?.schoolId;

  // Selected student state (for parents with multiple children or admin)
  const [children, setChildren] = useState([]);
  const [selectedStudentId, setSelectedStudentId] = useState(targetStudentId || '');

  // Report card state
  const [reportData, setReportData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Sync targetStudentId prop changes
  useEffect(() => {
    if (targetStudentId) {
      setSelectedStudentId(targetStudentId);
    }
  }, [targetStudentId]);

  // 1. If Parent role, fetch verified linked children
  useEffect(() => {
    if (!schoolId) return;

    const resolveStudentId = async () => {
      try {
        if (activeRole === 'PARENT') {
          const verifiedStudents = await studentsApi.getVerifiedStudentsForParent(schoolId);
          const list = Array.isArray(verifiedStudents) ? verifiedStudents : [];
          setChildren(list);
          if (list.length > 0 && !selectedStudentId && !targetStudentId) {
            const firstStudent = list[0].student || list[0];
            setSelectedStudentId(firstStudent.id);
          }
        } else if (activeRole === 'STUDENT') {
          const ownProfile = await studentsApi.getStudentOwnProfile(schoolId);
          if (ownProfile?.id) {
            setSelectedStudentId(ownProfile.id);
          }
        }
      } catch (err) {
        console.error('Failed to resolve student profile:', err);
      }
    };

    resolveStudentId();
  }, [schoolId, activeRole, selectedStudentId, targetStudentId]);

  // 2. Fetch report card for selected student
  const fetchReportCard = useCallback(async () => {
    if (!schoolId || !selectedStudentId) return;

    setLoading(true);
    setError(null);

    try {
      const data = await assessmentsApi.getStudentReportCard(schoolId, selectedStudentId);
      setReportData(data);
    } catch (err) {
      console.error('Failed to load report card:', err);
      setError(
        err?.data?.message ||
          'Term report card is currently in draft and has not yet been published by administration.',
      );
      setReportData(null);
    } finally {
      setLoading(false);
    }
  }, [schoolId, selectedStudentId]);

  useEffect(() => {
    fetchReportCard();
  }, [fetchReportCard]);

  // Print function
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Selector */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            Official Academic Report Card
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Verified term grades, continuous assessments and evaluation remarks
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Linked Children Selector for Parents */}
          {activeRole === 'PARENT' && children.length > 1 && (
            <select
              value={selectedStudentId}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
            >
              {children.map((item) => {
                const c = item.student || item;
                return (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName} ({c.admissionNumber})
                  </option>
                );
              })}
            </select>
          )}

          {reportData && (
            <Button
              onClick={handlePrint}
              variant="outline"
              size="sm"
              className="flex items-center gap-2 text-xs"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Official Copy</span>
            </Button>
          )}
        </div>
      </div>

      {/* Loading state */}
      {loading && (
        <Card className="p-12 text-center text-slate-500 dark:text-slate-400">
          <Loader2 className="w-8 h-8 animate-spin mx-auto text-emerald-600 mb-2" />
          <p className="text-sm font-semibold">Retrieving verified academic report card...</p>
        </Card>
      )}

      {/* Error / Draft Notice */}
      {!loading && error && (
        <Card className="p-8 text-center border-amber-200 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20">
          <Lock className="w-10 h-10 mx-auto text-amber-600 dark:text-amber-400 mb-2" />
          <h3 className="text-base font-bold text-amber-900 dark:text-amber-200">
            Results Pending Publication
          </h3>
          <p className="text-xs text-amber-800 dark:text-amber-300 max-w-md mx-auto mt-1">
            {error}
          </p>
        </Card>
      )}

      {/* REPORT CARD DOCUMENT */}
      {!loading && reportData && reportData.reportCard && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden print:border-none print:shadow-none print:m-0">
          {/* Header Banner */}
          <div className="p-6 border-b border-slate-200 dark:border-slate-800 text-center relative bg-gradient-to-b from-slate-50 to-white dark:from-slate-950 dark:to-slate-900">
            <div className="flex items-center justify-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                <School className="w-6 h-6" />
              </div>
              <div className="text-left">
                <h1 className="text-xl font-black text-slate-900 dark:text-white tracking-tight uppercase">
                  {reportData.student.school?.name || activeSchool?.schoolName || 'Apex Academy Lagos'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {reportData.student.school?.address || '12 Victoria Island Road, Lagos, Nigeria'} • Tel: {reportData.student.school?.phone || '+234 1 234 5678'}
                </p>
              </div>
            </div>

            <div className="mt-3 inline-block px-4 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold tracking-wider uppercase border border-slate-200 dark:border-slate-700">
              Terminal Academic Performance Report
            </div>

            <div className="absolute top-6 right-6">
              <Badge
                variant={reportData.reportCard.status === 'PUBLISHED' ? 'success' : 'outline'}
                className="text-xs"
              >
                {reportData.reportCard.status}
              </Badge>
            </div>
          </div>

          {/* Student Profile & Meta Information */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <span className="text-slate-400 dark:text-slate-500 uppercase font-semibold">Student Name:</span>
              <p className="text-slate-900 dark:text-white font-bold text-sm mt-0.5">
                {reportData.student.lastName}, {reportData.student.firstName} {reportData.student.middleName || ''}
              </p>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-500 uppercase font-semibold">Admission Number:</span>
              <p className="text-slate-900 dark:text-white font-mono font-bold mt-0.5">
                {reportData.student.admissionNumber}
              </p>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-500 uppercase font-semibold">Class & Arm:</span>
              <p className="text-slate-900 dark:text-white font-bold mt-0.5">
                {reportData.reportCard.enrollment?.class?.name} {reportData.reportCard.enrollment?.class?.arm ? `(${reportData.reportCard.enrollment.class.arm})` : ''} - {reportData.reportCard.enrollment?.section?.name || 'Main'}
              </p>
            </div>
            <div>
              <span className="text-slate-400 dark:text-slate-500 uppercase font-semibold">Academic Session & Term:</span>
              <p className="text-slate-900 dark:text-white font-bold mt-0.5">
                {reportData.reportCard.enrollment?.session?.name} • {reportData.reportCard.enrollment?.term?.name || 'Term'}
              </p>
            </div>
          </div>

          {/* Subject Performance Table */}
          <div className="p-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
              Curriculum Subject Evaluations
            </h3>
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3 text-center">Score (100%)</th>
                    <th className="px-4 py-3 text-center">Letter Grade</th>
                    <th className="px-4 py-3">Teacher Appraisal / Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportData.reportCard.subjectResults?.map((sr) => (
                    <tr key={sr.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                        {sr.subject?.name} {sr.subject?.code ? `(${sr.subject.code})` : ''}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-slate-900 dark:text-white">
                        {sr.totalScore}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2.5 py-0.5 text-xs font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700">
                          {sr.gradeLetter}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                        {sr.teacherRemarks || 'Satisfactory academic performance'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Cumulative Performance Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 px-6 pb-6">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Total Marks</span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1">{reportData.reportCard.totalScore}</p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Student Average</span>
              <p className="text-xl font-black text-blue-600 dark:text-blue-400 mt-1">{reportData.reportCard.averageScore}%</p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Attendance Rate</span>
              <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">{reportData.reportCard.attendancePercentage}%</p>
            </div>
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30 text-center">
              <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">Overall Status</span>
              <p className="text-xl font-black text-slate-900 dark:text-white mt-1">PASSED</p>
            </div>
          </div>

          {/* Official Remarks Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 px-6 pb-6 text-xs">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Form Teacher (Class Master) Remarks:
              </span>
              <p className="text-slate-800 dark:text-slate-200 mt-1.5 italic">
                "{reportData.reportCard.teacherRemarks || 'Consistent effort. Displays keen interest in class discussions.'}"
              </p>
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between text-[11px] text-slate-400">
                <span>Signature: __________________</span>
                <span>Date: {new Date().toLocaleDateString()}</span>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40">
              <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Principal / Head of School Appraisal:
              </span>
              <p className="text-slate-800 dark:text-slate-200 mt-1.5 italic">
                "{reportData.reportCard.principalRemarks || 'Commendable result. Maintain this focus and rigor.'}"
              </p>
              <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 flex justify-between text-[11px] text-slate-400">
                <span>Official Stamp & Seal</span>
                <span>Date: {new Date().toLocaleDateString()}</span>
              </div>
            </div>
          </div>

          {/* Grading Legend Bar */}
          {reportData.gradeScale && reportData.gradeScale.bands && (
            <div className="px-6 py-3 bg-slate-100/70 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold uppercase tracking-wider">
                Grading Standard ({reportData.gradeScale.name}):
              </span>
              <div className="flex flex-wrap gap-3 font-mono">
                {reportData.gradeScale.bands.map((b) => (
                  <span key={b.id}>
                    <strong>{b.gradeLetter}</strong>: {b.minScore}-{b.maxScore}% ({b.remarks})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default StudentResults;

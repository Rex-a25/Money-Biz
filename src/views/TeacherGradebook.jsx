import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  BookOpen,
  Calculator,
  Save,
  Check,
  AlertCircle,
  Loader2,
  FileText,
  Share2,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { assessmentsApi } from '../api/assessments';
import { teachersApi } from '../api/teachers';
import { classesApi } from '../api/classes';
import { academicsApi } from '../api/academics';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../Components/ui/Card';
import { Button } from '../Components/ui/Button';
import { Badge } from '../Components/ui/Badge';

const TeacherGradebook = ({ isAdmin = false }) => {
  const { activeSchool, activeRole } = useAuth();
  const schoolId = activeSchool?.schoolId;

  // Filter selections
  const [classes, setClasses] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [subjects, setSubjects] = useState([]);
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [_sessions, setSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [_terms, setTerms] = useState([]);
  const [selectedTermId, setSelectedTermId] = useState('');

  // Assessment Scheme & Components
  const [_schemes, setSchemes] = useState([]);
  const [components, setComponents] = useState([]);
  const [selectedComponentId, setSelectedComponentId] = useState('');

  // Students & Grades state
  const [students, setStudents] = useState([]);
  const [gradesMap, setGradesMap] = useState({}); // { [enrollmentId]: { score: number | '', remarks: '' } }
  const [calculatedResults, setCalculatedResults] = useState([]);
  const [activeTab, setActiveTab] = useState('entry'); // 'entry' | 'results'

  // Loading & feedback
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // 1. Load Academic Sessions, Schemes, and Classes
  useEffect(() => {
    if (!schoolId) return;

    const loadInitialContext = async () => {
      try {
        // Fetch sessions
        const sessionList = await academicsApi.getAcademicYears(schoolId);
        const validSessions = Array.isArray(sessionList) ? sessionList : [];
        setSessions(validSessions);
        const currentSession = validSessions.find((s) => s.isCurrent) || validSessions[0];
        if (currentSession) {
          setSelectedSessionId(currentSession.id);
          const termList = await academicsApi.getTerms(schoolId, currentSession.id);
          const validTerms = Array.isArray(termList) ? termList : [];
          setTerms(validTerms);
          const currentTerm = validTerms.find((t) => t.isCurrent) || validTerms[0];
          if (currentTerm) setSelectedTermId(currentTerm.id);
        }

        // Fetch schemes
        const schemeList = await assessmentsApi.getAssessmentSchemes(schoolId);
        const validSchemes = Array.isArray(schemeList) ? schemeList : [];
        setSchemes(validSchemes);
        const defaultScheme = validSchemes.find((s) => s.isDefault) || validSchemes[0];
        if (defaultScheme && defaultScheme.components) {
          setComponents(defaultScheme.components);
          if (defaultScheme.components.length > 0) {
            setSelectedComponentId(defaultScheme.components[0].id);
          }
        }

        // Fetch classes & subjects based on role
        if (activeRole === 'TEACHER' && !isAdmin) {
          const myAssignments = await teachersApi.getMyAssignments(schoolId);
          const assignedClasses = [];
          const assignedSubjects = [];
          const seenClass = new Set();
          const seenSub = new Set();

          for (const a of myAssignments.teachingAssignments || []) {
            if (a.class && !seenClass.has(a.class.id)) {
              seenClass.add(a.class.id);
              assignedClasses.push(a.class);
            }
            if (a.subject && !seenSub.has(a.subject.id)) {
              seenSub.add(a.subject.id);
              assignedSubjects.push(a.subject);
            }
          }

          setClasses(assignedClasses);
          setSubjects(assignedSubjects);
          if (assignedClasses.length > 0) setSelectedClassId(assignedClasses[0].id);
          if (assignedSubjects.length > 0) setSelectedSubjectId(assignedSubjects[0].id);
        } else {
          // Admin view: all classes and subjects
          const [allClasses, allSubjects] = await Promise.all([
            classesApi.getClasses(schoolId),
            classesApi.getSubjects(schoolId),
          ]);
          setClasses(Array.isArray(allClasses) ? allClasses : []);
          setSubjects(Array.isArray(allSubjects) ? allSubjects : []);
          if (allClasses.length > 0) setSelectedClassId(allClasses[0].id);
          if (allSubjects.length > 0) setSelectedSubjectId(allSubjects[0].id);
        }
      } catch (err) {
        console.error('Failed to load gradebook prerequisites:', err);
        setError('Error loading initial academic context.');
      }
    };

    loadInitialContext();
  }, [schoolId, activeRole, isAdmin]);

  // 2. Load Students and Existing Recorded Scores when Class, Subject, or Component changes
  const loadRosterAndScores = useCallback(async () => {
    if (!schoolId || !selectedClassId || !selectedSubjectId) return;

    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      // 1. Fetch class students
      const enrollments = await teachersApi.getMyClassStudents(schoolId, selectedClassId);
      const studentList = Array.isArray(enrollments) ? enrollments : [];
      setStudents(studentList);

      // 2. Fetch existing grades for this class, subject, and component
      const existingGrades = await assessmentsApi.getGrades(schoolId, {
        classId: selectedClassId,
        subjectId: selectedSubjectId,
        componentId: selectedComponentId || undefined,
      });

      const initialMap = {};
      const gradeMap = new Map();
      if (Array.isArray(existingGrades)) {
        for (const g of existingGrades) {
          gradeMap.set(g.enrollmentId, g);
        }
      }

      for (const enr of studentList) {
        const recorded = gradeMap.get(enr.id);
        initialMap[enr.id] = {
          score: recorded ? Number(recorded.score) : '',
          remarks: recorded?.teacherRemarks || '',
        };
      }

      setGradesMap(initialMap);
    } catch (err) {
      console.error('Failed to load roster and grades:', err);
      setError(err?.data?.message || 'Failed to load gradebook records.');
    } finally {
      setLoading(false);
    }
  }, [schoolId, selectedClassId, selectedSubjectId, selectedComponentId]);

  useEffect(() => {
    loadRosterAndScores();
  }, [loadRosterAndScores]);

  // Current selected component details
  const activeComponent = components.find((c) => c.id === selectedComponentId);
  const maxScore = activeComponent ? Number(activeComponent.maxScore) : 100;

  // Handle score change
  const handleScoreChange = (enrollmentId, val) => {
    setGradesMap((prev) => ({
      ...prev,
      [enrollmentId]: {
        ...(prev[enrollmentId] || {}),
        score: val,
      },
    }));
  };

  const handleRemarksChange = (enrollmentId, remarks) => {
    setGradesMap((prev) => ({
      ...prev,
      [enrollmentId]: {
        ...(prev[enrollmentId] || {}),
        remarks,
      },
    }));
  };

  // Save scores batch
  const handleSaveGrades = async () => {
    if (!schoolId || !selectedClassId || !selectedSubjectId || !selectedComponentId) return;

    // Validate that entered scores do not exceed maxScore
    for (const enr of students) {
      const entry = gradesMap[enr.id];
      if (entry && entry.score !== '') {
        const num = Number(entry.score);
        if (isNaN(num) || num < 0 || num > maxScore) {
          setError(
            `Invalid score for ${enr.student.firstName} ${enr.student.lastName}. Must be between 0 and ${maxScore}.`,
          );
          return;
        }
      }
    }

    setSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const grades = students
        .filter((enr) => gradesMap[enr.id] && gradesMap[enr.id].score !== '')
        .map((enr) => ({
          enrollmentId: enr.id,
          score: Number(gradesMap[enr.id].score),
          teacherRemarks: gradesMap[enr.id].remarks || undefined,
        }));

      if (grades.length === 0) {
        setError('No scores entered to save.');
        setSaving(false);
        return;
      }

      const res = await assessmentsApi.recordBatchGrades(schoolId, {
        classId: selectedClassId,
        subjectId: selectedSubjectId,
        componentId: selectedComponentId,
        grades,
      });

      setSuccessMessage(res.message || 'Scores recorded successfully!');
    } catch (err) {
      console.error('Failed to save grades:', err);
      setError(err?.data?.message || 'Error recording grades.');
    } finally {
      setSaving(false);
    }
  };

  // Calculate subject results
  const handleCalculateResults = async () => {
    if (!schoolId || !selectedClassId || !selectedSubjectId || !selectedSessionId) return;

    setCalculating(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await assessmentsApi.calculateResults(schoolId, {
        classId: selectedClassId,
        subjectId: selectedSubjectId,
        sessionId: selectedSessionId,
        termId: selectedTermId || undefined,
      });

      setCalculatedResults(res.results || []);
      setActiveTab('results');
      setSuccessMessage(res.message || 'Results calculated successfully!');
    } catch (err) {
      console.error('Calculation failed:', err);
      setError(err?.data?.message || 'Failed to calculate results.');
    } finally {
      setCalculating(false);
    }
  };

  // Generate Report Cards (Admin/Class Master action)
  const handleGenerateReportCards = async () => {
    if (!schoolId || !selectedClassId || !selectedSessionId || !selectedTermId) {
      setError('Please select Class, Academic Session, and Term first.');
      return;
    }

    setCalculating(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await assessmentsApi.generateReportCards(schoolId, {
        classId: selectedClassId,
        sessionId: selectedSessionId,
        termId: selectedTermId,
      });

      setSuccessMessage(res.message || 'Compiled report cards in Draft status.');
    } catch (err) {
      console.error('Failed to generate report cards:', err);
      setError(err?.data?.message || 'Error generating report cards.');
    } finally {
      setCalculating(false);
    }
  };

  // Publish Report Cards (Admin action)
  const handlePublishReportCards = async () => {
    if (!schoolId || !selectedClassId) return;

    setPublishing(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const res = await assessmentsApi.publishReportCards(schoolId, {
        classId: selectedClassId,
      });

      setSuccessMessage(res.message || 'Report cards published to parents and students!');
    } catch (err) {
      console.error('Publish failed:', err);
      setError(err?.data?.message || 'Error publishing report cards.');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration Header Card */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                Instructional Gradebook & Continuous Assessments
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Enter assessment component scores, calculate subject totals, and generate report cards
              </p>
            </div>

            {/* Context Controls */}
            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
              {/* Class */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Class
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.arm ? `(${c.arm})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Subject */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Subject
                </label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.code ? `(${s.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* Component */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                  Component
                </label>
                <select
                  value={selectedComponentId}
                  onChange={(e) => setSelectedComponentId(e.target.value)}
                  className="px-3 py-1.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium focus:ring-2 focus:ring-emerald-500"
                >
                  {components.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (Max: {c.maxScore})
                    </option>
                  ))}
                </select>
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

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={activeTab === 'entry' ? 'default' : 'outline'}
            onClick={() => setActiveTab('entry')}
            className={activeTab === 'entry' ? 'bg-emerald-600 hover:bg-emerald-700 text-white text-xs' : 'text-xs'}
          >
            Score Entry ({activeComponent?.name || 'Component'})
          </Button>
          <Button
            size="sm"
            variant={activeTab === 'results' ? 'default' : 'outline'}
            onClick={() => setActiveTab('results')}
            className={activeTab === 'results' ? 'bg-emerald-600 hover:bg-emerald-700 text-white text-xs' : 'text-xs'}
          >
            Calculated Results
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === 'entry' && (
            <Button
              onClick={handleSaveGrades}
              disabled={saving || loading || students.length === 0}
              className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-2 text-xs"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Scores</span>
            </Button>
          )}

          <Button
            onClick={handleCalculateResults}
            disabled={calculating || loading || students.length === 0}
            variant="outline"
            className="flex items-center gap-2 text-xs"
          >
            {calculating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
            <span>Compute Subject Grades</span>
          </Button>

          {(isAdmin || activeRole === 'SCHOOL_ADMIN') && (
            <>
              <Button
                onClick={handleGenerateReportCards}
                disabled={calculating || loading}
                variant="outline"
                className="flex items-center gap-2 text-xs"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Generate Report Cards (Draft)</span>
              </Button>
              <Button
                onClick={handlePublishReportCards}
                disabled={publishing || loading}
                className="bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-2 text-xs"
              >
                {publishing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>Publish to Students/Parents</span>
              </Button>
            </>
          )}
        </div>
      </div>

      {/* TAB 1: SCORE ENTRY TABLE */}
      {activeTab === 'entry' && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Student Score Entry</span>
              <Badge variant="outline" className="text-slate-600 dark:text-slate-300">
                Max Allowed Score: {maxScore} pts
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-12 flex flex-col items-center justify-center text-slate-500 dark:text-slate-400">
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600 mb-2" />
                <p className="text-xs font-medium">Loading enrolled students & score history...</p>
              </div>
            ) : students.length === 0 ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400">
                <Users className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="font-semibold text-sm">No students found for this class.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-3">#</th>
                      <th className="px-5 py-3">Student Name</th>
                      <th className="px-5 py-3">Admission No.</th>
                      <th className="px-5 py-3 w-36">Score (0 - {maxScore})</th>
                      <th className="px-5 py-3">Teacher Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {students.map((enr, idx) => {
                      const currentVal = gradesMap[enr.id]?.score ?? '';
                      const isOverMax = currentVal !== '' && (Number(currentVal) > maxScore || Number(currentVal) < 0);
                      const currentRemarks = gradesMap[enr.id]?.remarks || '';

                      return (
                        <tr key={enr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                          <td className="px-5 py-3 text-xs text-slate-400 font-mono">{idx + 1}</td>
                          <td className="px-5 py-3 font-semibold text-slate-900 dark:text-white">
                            {enr.student.lastName}, {enr.student.firstName}
                          </td>
                          <td className="px-5 py-3 text-xs text-slate-500 dark:text-slate-400 font-mono">
                            {enr.student.admissionNumber}
                          </td>
                          <td className="px-5 py-3">
                            <input
                              type="number"
                              min="0"
                              max={maxScore}
                              step="0.5"
                              value={currentVal}
                              onChange={(e) => handleScoreChange(enr.id, e.target.value)}
                              className={`w-28 px-3 py-1.5 text-sm font-bold rounded-lg border focus:outline-none focus:ring-2 ${
                                isOverMax
                                  ? 'border-rose-500 bg-rose-50 text-rose-800 focus:ring-rose-500'
                                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-emerald-500'
                              }`}
                            />
                            {isOverMax && (
                              <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-1">Exceeds {maxScore}!</p>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <input
                              type="text"
                              placeholder="Feedback / comment..."
                              value={currentRemarks}
                              onChange={(e) => handleRemarksChange(enr.id, e.target.value)}
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500"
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
      )}

      {/* TAB 2: CALCULATED RESULTS TABLE */}
      {activeTab === 'results' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center justify-between">
              <span>Calculated Subject Results</span>
              <Badge variant="outline" className="text-emerald-600 border-emerald-300">
                Total Students: {students.length}
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Aggregate final continuous assessment score, terminal exam score, letter grade and evaluation remarks.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {calculatedResults.length === 0 ? (
              <div className="p-12 text-center text-slate-500 dark:text-slate-400">
                <Calculator className="w-10 h-10 mx-auto text-slate-400 mb-2 opacity-50" />
                <p className="font-semibold text-sm">No results calculated yet for this subject.</p>
                <p className="text-xs text-slate-400 mt-1">
                  Click "Compute Subject Grades" above to aggregate scores and assign letter grades.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-950/70 text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="px-5 py-3">#</th>
                      <th className="px-5 py-3">Enrollment ID</th>
                      <th className="px-5 py-3 text-center">Total Score (100%)</th>
                      <th className="px-5 py-3 text-center">Letter Grade</th>
                      <th className="px-5 py-3">Remarks</th>
                      <th className="px-5 py-3 text-right">Publication</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {calculatedResults.map((r, idx) => (
                      <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 text-xs text-slate-400 font-mono">{idx + 1}</td>
                        <td className="px-5 py-3 text-xs font-mono text-slate-600 dark:text-slate-300">{r.enrollmentId.slice(0, 8)}...</td>
                        <td className="px-5 py-3 text-center font-bold text-slate-900 dark:text-white">
                          {r.totalScore}
                        </td>
                        <td className="px-5 py-3 text-center">
                          <span className="px-2.5 py-1 text-xs font-bold rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                            {r.gradeLetter}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-600 dark:text-slate-300">
                          {r.teacherRemarks || 'Satisfactory'}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Badge variant={r.isPublished ? 'success' : 'outline'} className="text-[10px]">
                            {r.isPublished ? 'PUBLISHED' : 'DRAFT'}
                          </Badge>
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
    </div>
  );
};

export default TeacherGradebook;

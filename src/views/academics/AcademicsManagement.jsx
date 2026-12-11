import React, { useState, useEffect, useCallback } from 'react';
import {
  Calendar,
  Layers,
  BookOpen,
  Plus,
  CheckCircle,
  Clock,
  Archive,
  ChevronRight,
  AlertCircle,
  Check,
  X,
  Loader2,
  Users,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { Button } from '../../Components/ui/Button';
import { EmptyState } from '../../Components/ui/EmptyState';
import { academicsApi } from '../../api/academics.js';
import { classesApi } from '../../api/classes.js';

export const AcademicsManagement = ({ schoolId }) => {
  const [activeTab, setActiveTab] = useState('years'); // 'years' | 'classes' | 'subjects'

  // Academic Years state
  const [years, setYears] = useState([]);
  const [loadingYears, setLoadingYears] = useState(false);
  const [yearsError, setYearsError] = useState(null);

  // Selected Year for Terms management
  const [selectedYear, setSelectedYear] = useState(null);
  const [terms, setTerms] = useState([]);
  const [loadingTerms, setLoadingTerms] = useState(false);

  // Modals state
  const [showYearModal, setShowYearModal] = useState(false);
  const [showTermModal, setShowTermModal] = useState(false);
  const [showClassModal, setShowClassModal] = useState(false);
  const [showSectionModal, setShowSectionModal] = useState(false);
  const [showSubjectModal, setShowSubjectModal] = useState(false);

  // Classes & Subjects state
  const [classes, setClasses] = useState([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [selectedClassForSection, setSelectedClassForSection] = useState(null);

  const [subjects, setSubjects] = useState([]);
  const [loadingSubjects, setLoadingSubjects] = useState(false);

  // Form states
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Year form
  const [yearName, setYearName] = useState('');
  const [yearStart, setYearStart] = useState('');
  const [yearEnd, setYearEnd] = useState('');
  const [yearIsCurrent, setYearIsCurrent] = useState(false);

  // Term form
  const [termName, setTermName] = useState('');
  const [termNumber, setTermNumber] = useState(1);
  const [termStart, setTermStart] = useState('');
  const [termEnd, setTermEnd] = useState('');
  const [termIsCurrent, setTermIsCurrent] = useState(false);

  // Class form
  const [className, setClassName] = useState('');
  const [classCode, setClassCode] = useState('');
  const [classArm, setClassArm] = useState('');
  const [classOrder, setClassOrder] = useState(0);

  // Section form
  const [sectionName, setSectionName] = useState('');
  const [sectionCapacity, setSectionCapacity] = useState('');

  // Subject form
  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectDescription, setSubjectDescription] = useState('');

  // ==========================================================================
  // FETCH METHODS
  // ==========================================================================

  const fetchYears = useCallback(async () => {
    if (!schoolId) return;
    setLoadingYears(true);
    setYearsError(null);
    try {
      const data = await academicsApi.getAcademicYears(schoolId);
      setYears(data || []);
      if (data && data.length > 0 && !selectedYear) {
        setSelectedYear(data.find((y) => y.isCurrent) || data[0]);
      }
    } catch (err) {
      setYearsError(err?.data?.message || 'Failed to load academic years');
    } finally {
      setLoadingYears(false);
    }
  }, [schoolId, selectedYear]);

  const fetchTerms = useCallback(async (yearId) => {
    if (!schoolId || !yearId) return;
    setLoadingTerms(true);
    try {
      const data = await academicsApi.getTerms(schoolId, yearId);
      setTerms(data || []);
    } catch {
      setTerms([]);
    } finally {
      setLoadingTerms(false);
    }
  }, [schoolId]);

  const fetchClasses = useCallback(async () => {
    if (!schoolId) return;
    setLoadingClasses(true);
    try {
      const data = await classesApi.getClasses(schoolId);
      setClasses(data || []);
    } catch {
      setClasses([]);
    } finally {
      setLoadingClasses(false);
    }
  }, [schoolId]);

  const fetchSubjects = useCallback(async () => {
    if (!schoolId) return;
    setLoadingSubjects(true);
    try {
      const data = await classesApi.getSubjects(schoolId);
      setSubjects(data || []);
    } catch {
      setSubjects([]);
    } finally {
      setLoadingSubjects(false);
    }
  }, [schoolId]);

  useEffect(() => {
    if (activeTab === 'years') {
      fetchYears();
    } else if (activeTab === 'classes') {
      fetchClasses();
    } else if (activeTab === 'subjects') {
      fetchSubjects();
    }
  }, [activeTab, fetchYears, fetchClasses, fetchSubjects]);

  useEffect(() => {
    if (selectedYear) {
      fetchTerms(selectedYear.id);
    }
  }, [selectedYear, fetchTerms]);

  // ==========================================================================
  // ACTIONS
  // ==========================================================================

  const handleCreateYear = async (e) => {
    e.preventDefault();
    if (!yearName || !yearStart || !yearEnd) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await academicsApi.createAcademicYear(schoolId, {
        name: yearName.trim(),
        startDate: yearStart,
        endDate: yearEnd,
        isCurrent: yearIsCurrent,
      });
      setShowYearModal(false);
      setYearName('');
      setYearStart('');
      setYearEnd('');
      setYearIsCurrent(false);
      fetchYears();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to create academic year');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetCurrentYear = async (yearId) => {
    try {
      await academicsApi.setCurrentAcademicYear(schoolId, yearId);
      fetchYears();
    } catch (err) {
      alert(err?.data?.message || 'Failed to update current academic year');
    }
  };

  const handleCloseYear = async (yearId) => {
    if (!confirm('Are you sure you want to close this academic year? Historical records will be preserved.')) return;
    try {
      await academicsApi.closeAcademicYear(schoolId, yearId);
      fetchYears();
    } catch (err) {
      alert(err?.data?.message || 'Failed to close academic year');
    }
  };

  const handleCreateTerm = async (e) => {
    e.preventDefault();
    if (!selectedYear || !termName || !termStart || !termEnd) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await academicsApi.createTerm(schoolId, selectedYear.id, {
        name: termName.trim(),
        termNumber: Number(termNumber),
        startDate: termStart,
        endDate: termEnd,
        isCurrent: termIsCurrent,
      });
      setShowTermModal(false);
      setTermName('');
      setTermStart('');
      setTermEnd('');
      setTermIsCurrent(false);
      fetchTerms(selectedYear.id);
      fetchYears();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to create term');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateClass = async (e) => {
    e.preventDefault();
    if (!className) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await classesApi.createClass(schoolId, {
        name: className.trim(),
        code: classCode.trim() || undefined,
        arm: classArm.trim() || undefined,
        displayOrder: Number(classOrder) || 0,
      });
      setShowClassModal(false);
      setClassName('');
      setClassCode('');
      setClassArm('');
      setClassOrder(0);
      fetchClasses();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to create class');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSection = async (e) => {
    e.preventDefault();
    if (!selectedClassForSection || !sectionName) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await classesApi.createSection(schoolId, selectedClassForSection.id, {
        name: sectionName.trim(),
        capacity: sectionCapacity ? parseInt(sectionCapacity, 10) : undefined,
      });
      setShowSectionModal(false);
      setSectionName('');
      setSectionCapacity('');
      fetchClasses();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to create section');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSubject = async (e) => {
    e.preventDefault();
    if (!subjectName) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await classesApi.createSubject(schoolId, {
        name: subjectName.trim(),
        code: subjectCode.trim() || undefined,
        description: subjectDescription.trim() || undefined,
      });
      setShowSubjectModal(false);
      setSubjectName('');
      setSubjectCode('');
      setSubjectDescription('');
      fetchSubjects();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to create subject');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            Academic Structure & Configuration
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure academic calendars, terms, class levels, sections, and subject offerings.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('years')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'years'
                ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Academic Years & Terms
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('classes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'classes'
                ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Classes & Sections
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('subjects')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'subjects'
                ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Subjects
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: ACADEMIC YEARS & TERMS */}
      {/* =================================================================== */}
      {activeTab === 'years' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Academic Years List */}
          <div className="lg:col-span-1 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Academic Years
              </h3>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setFormError(null);
                  setShowYearModal(true);
                }}
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Add Year
              </Button>
            </div>

            {yearsError && (
              <div className="p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/60">
                {yearsError}
              </div>
            )}

            {loadingYears ? (
              <div className="p-8 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                Loading sessions...
              </div>
            ) : years.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No Academic Years Configured"
                description="Establish your first academic year (e.g. 2026/2027) to begin term and class configurations."
                actionLabel="Create Academic Year"
                onAction={() => setShowYearModal(true)}
              />
            ) : (
              <div className="space-y-2">
                {years.map((year) => {
                  const isSelected = selectedYear?.id === year.id;
                  return (
                    <div
                      key={year.id}
                      onClick={() => setSelectedYear(year)}
                      className={`p-4 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/30 shadow-xs'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="font-bold text-slate-900 dark:text-white text-sm">
                          {year.name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {year.isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              CURRENT
                            </span>
                          )}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              year.status === 'COMPLETED'
                                ? 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                            }`}
                          >
                            {year.status}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {new Date(year.startDate).toLocaleDateString()} — {new Date(year.endDate).toLocaleDateString()}
                      </p>
                      <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
                        <span>{year.terms?.length || 0} terms configured</span>
                        <div className="flex items-center gap-2">
                          {!year.isCurrent && year.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetCurrentYear(year.id);
                              }}
                              className="text-xs font-semibold text-blue-600 hover:underline"
                            >
                              Make Current
                            </button>
                          )}
                          {year.status !== 'COMPLETED' && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCloseYear(year.id);
                              }}
                              className="text-xs text-red-500 hover:underline"
                            >
                              Close
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Terms for Selected Year */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Terms for {selectedYear?.name || 'Selected Year'}
                </h3>
                <p className="text-xs text-slate-400">
                  Configure sequential terms within this academic calendar.
                </p>
              </div>
              {selectedYear && selectedYear.status !== 'COMPLETED' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setFormError(null);
                    setShowTermModal(true);
                  }}
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  Add Term
                </Button>
              )}
            </div>

            {loadingTerms ? (
              <div className="p-12 text-center text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                Loading terms...
              </div>
            ) : terms.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="No Terms Added"
                description={
                  selectedYear
                    ? `Create the instructional terms (e.g. First Term, Second Term) for ${selectedYear.name}.`
                    : 'Select an academic year to manage terms.'
                }
                actionLabel={selectedYear ? 'Add Term' : undefined}
                onAction={selectedYear ? () => setShowTermModal(true) : undefined}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {terms.map((term) => (
                  <Card key={term.id} className="relative overflow-hidden">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
                          Term {term.termNumber}
                        </span>
                        <div className="flex items-center gap-1.5">
                          {term.isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              ACTIVE
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {term.status}
                          </span>
                        </div>
                      </div>
                      <CardTitle className="text-base font-bold text-slate-900 dark:text-white mt-1">
                        {term.name}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-slate-500 dark:text-slate-400 space-y-2">
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                        <span>Duration:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {new Date(term.startDate).toLocaleDateString()} — {new Date(term.endDate).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Enrollments:</span>
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          {term._count?.enrollments || 0} active
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: CLASSES & SECTIONS */}
      {/* =================================================================== */}
      {activeTab === 'classes' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Grade Levels & Classroom Sections
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Define the grade levels (e.g. Nursery 1, JSS 1) and section capacities for your school.
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setFormError(null);
                setShowClassModal(true);
              }}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Add Class
            </Button>
          </div>

          {loadingClasses ? (
            <div className="p-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
              Loading classes...
            </div>
          ) : classes.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="No Classes Configured"
              description="Create your school's grade levels and classes to begin student enrollments."
              actionLabel="Add First Class"
              onAction={() => setShowClassModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {classes.map((cls) => (
                <Card key={cls.id} className="relative">
                  <CardHeader className="pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300">
                          {cls.code || 'GRADE'}
                        </span>
                        {cls.arm && (
                          <span className="text-xs text-slate-500 font-medium">
                            Arm: {cls.arm}
                          </span>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSelectedClassForSection(cls);
                          setFormError(null);
                          setShowSectionModal(true);
                        }}
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Add Section
                      </Button>
                    </div>
                    <CardTitle className="text-lg font-bold text-slate-900 dark:text-white mt-2">
                      {cls.name}
                    </CardTitle>
                    {cls.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {cls.description}
                      </p>
                    )}
                  </CardHeader>
                  <CardContent className="pt-3 space-y-3">
                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                      Sections ({cls.sections?.length || 0})
                    </p>
                    {(!cls.sections || cls.sections.length === 0) ? (
                      <p className="text-xs text-slate-400 italic">
                        No sections added. Click "Add Section" to create arms (e.g. A, Gold).
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {cls.sections.map((sec) => (
                          <div
                            key={sec.id}
                            className="flex items-center justify-between p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs"
                          >
                            <span className="font-semibold text-slate-800 dark:text-slate-200">
                              Section {sec.name}
                            </span>
                            <div className="flex items-center gap-2 text-slate-500">
                              <span>
                                {sec._count?.enrollments || 0}
                                {sec.capacity ? ` / ${sec.capacity}` : ''} students
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: SUBJECTS */}
      {/* =================================================================== */}
      {activeTab === 'subjects' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Curriculum Subjects
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Configure school-wide course and subject offerings (e.g. Mathematics, English, Sciences).
              </p>
            </div>
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setFormError(null);
                setShowSubjectModal(true);
              }}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Add Subject
            </Button>
          </div>

          {loadingSubjects ? (
            <div className="p-12 text-center text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
              Loading subjects...
            </div>
          ) : subjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="No Subjects Configured"
              description="Define course subjects to enable academic grading and teacher assignments."
              actionLabel="Add Subject"
              onAction={() => setShowSubjectModal(true)}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {subjects.map((sub) => (
                <Card key={sub.id} className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {sub.code || 'SUBJ'}
                    </span>
                    <span className="text-[10px] text-emerald-600 font-semibold">
                      {sub.isActive ? 'ACTIVE' : 'ARCHIVED'}
                    </span>
                  </div>
                  <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                    {sub.name}
                  </h4>
                  {sub.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {sub.description}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODALS */}
      {/* =================================================================== */}

      {/* Modal: Create Academic Year */}
      {showYearModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                New Academic Year
              </h3>
              <button
                type="button"
                onClick={() => setShowYearModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleCreateYear} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Academic Year Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 2026/2027"
                  value={yearName}
                  onChange={(e) => setYearName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={yearStart}
                    onChange={(e) => setYearStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={yearEnd}
                    onChange={(e) => setYearEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="yearIsCurrent"
                  checked={yearIsCurrent}
                  onChange={(e) => setYearIsCurrent(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <label htmlFor="yearIsCurrent" className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  Set as current active academic session
                </label>
              </div>
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowYearModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Year'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Term */}
      {showTermModal && selectedYear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                New Term ({selectedYear.name})
              </h3>
              <button
                type="button"
                onClick={() => setShowTermModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleCreateTerm} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Term Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. First Term, Autumn Term"
                  value={termName}
                  onChange={(e) => setTermName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Term Number *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={termNumber}
                  onChange={(e) => setTermNumber(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={termStart}
                    onChange={(e) => setTermStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={termEnd}
                    onChange={(e) => setTermEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="termIsCurrent"
                  checked={termIsCurrent}
                  onChange={(e) => setTermIsCurrent(e.target.checked)}
                  className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4"
                />
                <label htmlFor="termIsCurrent" className="text-xs text-slate-700 dark:text-slate-300 font-medium">
                  Set as currently active term
                </label>
              </div>
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowTermModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Term'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Class */}
      {showClassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                New Class Level
              </h3>
              <button
                type="button"
                onClick={() => setShowClassModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleCreateClass} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Class Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Primary 1, JSS 1, Grade 9"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Class Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. JSS1"
                    value={classCode}
                    onChange={(e) => setClassCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Arm (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Science"
                    value={classArm}
                    onChange={(e) => setClassArm(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Display Order
                </label>
                <input
                  type="number"
                  value={classOrder}
                  onChange={(e) => setClassOrder(parseInt(e.target.value, 10))}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowClassModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Class'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Section */}
      {showSectionModal && selectedClassForSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Add Section to {selectedClassForSection.name}
              </h3>
              <button
                type="button"
                onClick={() => setShowSectionModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleCreateSection} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Section Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. A, B, Gold, Diamond"
                  value={sectionName}
                  onChange={(e) => setSectionName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Student Capacity (Optional)
                </label>
                <input
                  type="number"
                  min={1}
                  placeholder="e.g. 35"
                  value={sectionCapacity}
                  onChange={(e) => setSectionCapacity(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowSectionModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Section'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Create Subject */}
      {showSubjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                New Curriculum Subject
              </h3>
              <button
                type="button"
                onClick={() => setShowSubjectModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {formError && (
              <div className="p-3 mb-4 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}
            <form onSubmit={handleCreateSubject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mathematics, English Language"
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subject Code (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. MTH101, ENG"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  placeholder="Optional curriculum overview..."
                  value={subjectDescription}
                  onChange={(e) => setSubjectDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowSubjectModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create Subject'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

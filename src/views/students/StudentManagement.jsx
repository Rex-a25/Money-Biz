import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  GraduationCap,
  Plus,
  Search,
  Filter,
  CheckCircle,
  Clock,
  ArrowRightLeft,
  Shield,
  AlertCircle,
  X,
  Loader2,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserX,
  User,
  Calendar,
  Layers,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../Components/ui/Card';
import { Badge } from '../../Components/ui/Badge';
import { Button } from '../../Components/ui/Button';
import { EmptyState } from '../../Components/ui/EmptyState';
import { studentsApi } from '../../api/students.js';
import { classesApi } from '../../api/classes.js';
import { academicsApi } from '../../api/academics.js';

export const StudentManagement = ({ schoolId }) => {
  const [activeTab, setActiveTab] = useState('directory'); // 'directory' | 'enrollments' | 'parent-requests'

  // Student directory state
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentsError, setStudentsError] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalStudents, setTotalStudents] = useState(0);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClassFilter, setSelectedClassFilter] = useState('');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('');

  // Selected student for Profile View
  const [selectedStudent, setSelectedStudent] = useState(null);

  // Modals
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [selectedEnrollmentForTransfer, setSelectedEnrollmentForTransfer] = useState(null);

  // Reference data
  const [classesList, setClassesList] = useState([]);
  const [academicYears, setAcademicYears] = useState([]);
  const [termsList, setTermsList] = useState([]);
  const [availableSections, setAvailableSections] = useState([]);

  // Pending Parent Requests state
  const [pendingRequests, setPendingRequests] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(false);

  // Form states
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);

  // Admission Form Fields
  const [admNumber, setAdmNumber] = useState('');
  const [admFirstName, setAdmFirstName] = useState('');
  const [admLastName, setAdmLastName] = useState('');
  const [admMiddleName, setAdmMiddleName] = useState('');
  const [admGender, setAdmGender] = useState('UNSPECIFIED');
  const [admDob, setAdmDob] = useState('');
  const [admAddress, setAdmAddress] = useState('');
  const [admYearId, setAdmYearId] = useState('');
  const [admTermId, setAdmTermId] = useState('');
  const [admClassId, setAdmClassId] = useState('');
  const [admSectionId, setAdmSectionId] = useState('');

  // Transfer Form Fields
  const [targetClassId, setTargetClassId] = useState('');
  const [targetSectionId, setTargetSectionId] = useState('');
  const [transferReason, setTransferReason] = useState('');

  // ==========================================================================
  // FETCH METHODS
  // ==========================================================================

  const fetchStudents = useCallback(async () => {
    if (!schoolId) return;
    setLoadingStudents(true);
    setStudentsError(null);
    try {
      const res = await studentsApi.getStudents(schoolId, {
        page,
        limit: 15,
        search: searchQuery || undefined,
        classId: selectedClassFilter || undefined,
        status: selectedStatusFilter || undefined,
      });
      setStudents(res.data || []);
      setTotalPages(res.meta?.totalPages || 1);
      setTotalStudents(res.meta?.total || 0);
    } catch (err) {
      setStudentsError(err?.data?.message || 'Failed to load students');
    } finally {
      setLoadingStudents(false);
    }
  }, [schoolId, page, searchQuery, selectedClassFilter, selectedStatusFilter]);

  const fetchReferenceData = useCallback(async () => {
    if (!schoolId) return;
    try {
      const [cls, yrs] = await Promise.all([
        classesApi.getClasses(schoolId),
        academicsApi.getAcademicYears(schoolId),
      ]);
      setClassesList(cls || []);
      setAcademicYears(yrs || []);
      const currentYear = yrs?.find((y) => y.isCurrent) || yrs?.[0];
      if (currentYear) {
        setAdmYearId(currentYear.id);
        const t = await academicsApi.getTerms(schoolId, currentYear.id);
        setTermsList(t || []);
        const currentTerm = t?.find((term) => term.isCurrent) || t?.[0];
        if (currentTerm) setAdmTermId(currentTerm.id);
      }
    } catch {
      // Ignore reference load errors
    }
  }, [schoolId]);

  const fetchPendingParentRequests = useCallback(async () => {
    if (!schoolId) return;
    setLoadingRequests(true);
    try {
      const data = await studentsApi.getPendingParentLinks(schoolId);
      setPendingRequests(data || []);
    } catch {
      setPendingRequests([]);
    } finally {
      setLoadingRequests(false);
    }
  }, [schoolId]);

  useEffect(() => {
    fetchReferenceData();
  }, [fetchReferenceData]);

  useEffect(() => {
    if (activeTab === 'directory') {
      fetchStudents();
    } else if (activeTab === 'parent-requests') {
      fetchPendingParentRequests();
    }
  }, [activeTab, fetchStudents, fetchPendingParentRequests]);

  // Handle year selection change in admission form
  const handleYearChangeInAdmission = async (yearId) => {
    setAdmYearId(yearId);
    try {
      const t = await academicsApi.getTerms(schoolId, yearId);
      setTermsList(t || []);
      if (t && t.length > 0) setAdmTermId(t[0].id);
    } catch {
      setTermsList([]);
    }
  };

  // Handle class selection change in admission form
  const handleClassChangeInAdmission = (classId) => {
    setAdmClassId(classId);
    const selectedClass = classesList.find((c) => c.id === classId);
    setAvailableSections(selectedClass?.sections || []);
    setAdmSectionId('');
  };

  // ==========================================================================
  // ACTIONS
  // ==========================================================================

  const handleAdmitStudent = async (e) => {
    e.preventDefault();
    if (!admNumber || !admFirstName || !admLastName) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await studentsApi.createStudent(schoolId, {
        admissionNumber: admNumber.trim().toUpperCase(),
        firstName: admFirstName.trim(),
        lastName: admLastName.trim(),
        middleName: admMiddleName.trim() || undefined,
        gender: admGender,
        dateOfBirth: admDob || undefined,
        address: admAddress.trim() || undefined,
        academicYearId: admYearId || undefined,
        termId: admTermId || undefined,
        classId: admClassId || undefined,
        sectionId: admSectionId || undefined,
      });

      setShowAdmitModal(false);
      // Reset form
      setAdmNumber('');
      setAdmFirstName('');
      setAdmLastName('');
      setAdmMiddleName('');
      setAdmAddress('');
      setAdmDob('');
      setAdmClassId('');
      setAdmSectionId('');
      fetchStudents();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to admit student');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewProfile = async (studentId) => {
    try {
      const profile = await studentsApi.getStudentById(schoolId, studentId);
      setSelectedStudent(profile);
    } catch (err) {
      alert(err?.data?.message || 'Failed to load student profile');
    }
  };

  const handleApproveParentLink = async (linkId) => {
    try {
      await studentsApi.verifyParentLink(schoolId, linkId);
      fetchPendingParentRequests();
    } catch (err) {
      alert(err?.data?.message || 'Failed to approve relationship');
    }
  };

  const handleRejectParentLink = async (linkId) => {
    const reason = prompt('Please enter reason for rejection (required):');
    if (!reason || !reason.trim()) return;

    try {
      await studentsApi.rejectParentLink(schoolId, linkId, reason.trim());
      fetchPendingParentRequests();
    } catch (err) {
      alert(err?.data?.message || 'Failed to reject relationship');
    }
  };

  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    if (!selectedEnrollmentForTransfer || !targetClassId) return;
    setSubmitting(true);
    setFormError(null);

    try {
      await studentsApi.transferEnrollment(schoolId, selectedEnrollmentForTransfer.id, {
        targetClassId,
        targetSectionId: targetSectionId || undefined,
        reason: transferReason.trim() || undefined,
      });
      setShowTransferModal(false);
      setTargetClassId('');
      setTargetSectionId('');
      setTransferReason('');
      if (selectedStudent) {
        handleViewProfile(selectedStudent.id);
      }
      fetchStudents();
    } catch (err) {
      setFormError(err?.data?.message || err.message || 'Failed to transfer student');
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
            <GraduationCap className="w-5 h-5 text-blue-600" />
            Student Roster & Enrollment
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage student admissions, classroom placements, enrollment history, and parent verifications.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('directory')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === 'directory'
                ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Student Directory ({totalStudents})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('parent-requests')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 ${
              activeTab === 'parent-requests'
                ? 'bg-white dark:bg-slate-900 text-blue-600 shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <span>Parent Verifications</span>
            {pendingRequests.length > 0 && (
              <span className="w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold inline-flex items-center justify-center">
                {pendingRequests.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: STUDENT DIRECTORY */}
      {/* =================================================================== */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Controls Bar: Search, Filters, Admit Button */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-1 items-center gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by student name or admission number..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Class Filter */}
              <select
                value={selectedClassFilter}
                onChange={(e) => {
                  setSelectedClassFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Classes</option>
                {classesList.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.arm ? `(${cls.arm})` : ''}
                  </option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={selectedStatusFilter}
                onChange={(e) => {
                  setSelectedStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 focus:ring-2 focus:ring-blue-500"
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PROMOTED">Promoted</option>
                <option value="GRADUATED">Graduated</option>
                <option value="TRANSFERRED">Transferred</option>
                <option value="SUSPENDED">Suspended</option>
                <option value="WITHDRAWN">Withdrawn</option>
              </select>
            </div>

            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setFormError(null);
                setShowAdmitModal(true);
              }}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Admit New Student
            </Button>
          </div>

          {studentsError && (
            <div className="p-3 text-xs rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-900/60">
              {studentsError}
            </div>
          )}

          {/* Students Table */}
          {loadingStudents ? (
            <div className="p-16 text-center text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-blue-600" />
              Loading student directory...
            </div>
          ) : students.length === 0 ? (
            <EmptyState
              icon={GraduationCap}
              title="No Students Found"
              description="No student profiles match your search criteria. Click 'Admit New Student' to register pupils."
              actionLabel="Admit New Student"
              onAction={() => setShowAdmitModal(true)}
            />
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-3 px-4">Admission #</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Gender</th>
                      <th className="py-3 px-4">Current Placement</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                    {students.map((student) => {
                      const activeEnr = student.enrollments?.[0];
                      return (
                        <tr
                          key={student.id}
                          className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                        >
                          <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                            {student.admissionNumber}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                            {student.lastName}, {student.firstName} {student.middleName || ''}
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[11px] text-slate-500 uppercase">
                              {student.gender}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {activeEnr ? (
                              <div className="flex items-center gap-1.5 font-medium">
                                <span className="text-blue-600 dark:text-blue-400 font-semibold">
                                  {activeEnr.class?.name}
                                </span>
                                {activeEnr.section && (
                                  <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 text-[10px]">
                                    Sec {activeEnr.section.name}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400 italic">Not Enrolled</span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                student.status === 'ACTIVE'
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                  : student.status === 'GRADUATED'
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              }`}
                            >
                              {student.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleViewProfile(student.id)}
                            >
                              View Profile
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Bar */}
              <div className="flex items-center justify-between p-3.5 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <span>
                  Showing page <strong className="text-slate-900 dark:text-white">{page}</strong> of{' '}
                  <strong className="text-slate-900 dark:text-white">{totalPages}</strong>
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="w-3.5 h-3.5 mr-1" />
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="w-3.5 h-3.5 ml-1" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: PARENT VERIFICATION REQUESTS */}
      {/* =================================================================== */}
      {activeTab === 'parent-requests' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                Pending Parent-Student Relationship Requests
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Review and approve guardian link requests before parents can access student grades or reports.
              </p>
            </div>
          </div>

          {loadingRequests ? (
            <div className="p-16 text-center text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-blue-600" />
              Loading verification requests...
            </div>
          ) : pendingRequests.length === 0 ? (
            <EmptyState
              icon={UserCheck}
              title="No Pending Relationship Requests"
              description="All parent and guardian links are fully verified."
            />
          ) : (
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 shadow-2xs">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Parent / Guardian</th>
                    <th className="py-3 px-4">Relationship</th>
                    <th className="py-3 px-4">Requested On</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {pendingRequests.map((req) => {
                    const parentUser = req.parentProfile?.membership?.user;
                    return (
                      <tr key={req.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4">
                          <p className="font-bold text-slate-900 dark:text-white">
                            {req.student?.lastName}, {req.student?.firstName}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500">
                            {req.student?.admissionNumber}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {parentUser?.fullName || 'Parent Member'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {parentUser?.email}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
                            {req.relationshipType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 text-xs">
                          {new Date(req.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleApproveParentLink(req.id)}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRejectParentLink(req.id)}
                          >
                            Reject
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* STUDENT PROFILE DRAWER / MODAL */}
      {/* =================================================================== */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                  {selectedStudent.lastName}, {selectedStudent.firstName} {selectedStudent.middleName || ''}
                </h3>
                <p className="text-xs font-mono text-slate-500">
                  Admission: {selectedStudent.admissionNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-5 text-xs">
              {/* Demographics Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <span className="text-slate-400 font-medium">Status</span>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedStudent.status}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Gender</span>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedStudent.gender}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Date of Birth</span>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {selectedStudent.dateOfBirth ? new Date(selectedStudent.dateOfBirth).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-slate-400 font-medium">Admitted On</span>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">
                    {new Date(selectedStudent.enrollmentDate).toLocaleDateString()}
                  </p>
                </div>
              </div>

              {/* Verified Parents */}
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-xs mb-2">
                  Verified Parents & Guardians ({selectedStudent.parentLinks?.length || 0})
                </h4>
                {(!selectedStudent.parentLinks || selectedStudent.parentLinks.length === 0) ? (
                  <p className="text-slate-400 italic">No verified parents linked yet.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedStudent.parentLinks.map((link) => {
                      const parentUser = link.parentProfile?.membership?.user;
                      return (
                        <div
                          key={link.id}
                          className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                        >
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {parentUser?.fullName} ({link.relationshipType})
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {parentUser?.email} {parentUser?.phone ? `• ${parentUser.phone}` : ''}
                            </p>
                          </div>
                          <Badge variant="outline">VERIFIED</Badge>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Enrollment History */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold text-slate-900 dark:text-white uppercase tracking-wider text-xs">
                    Academic Enrollment History
                  </h4>
                  {selectedStudent.enrollments?.[0]?.status === 'ACTIVE' && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setSelectedEnrollmentForTransfer(selectedStudent.enrollments[0]);
                        setShowTransferModal(true);
                      }}
                    >
                      <ArrowRightLeft className="w-3 h-3 mr-1" />
                      Transfer Class/Section
                    </Button>
                  )}
                </div>

                {(!selectedStudent.enrollments || selectedStudent.enrollments.length === 0) ? (
                  <p className="text-slate-400 italic">No academic enrollments recorded.</p>
                ) : (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-semibold border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2.5 px-3">Session & Term</th>
                          <th className="py-2.5 px-3">Class</th>
                          <th className="py-2.5 px-3">Section</th>
                          <th className="py-2.5 px-3">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {selectedStudent.enrollments.map((enr) => (
                          <tr key={enr.id}>
                            <td className="py-2.5 px-3">
                              {enr.session?.name} • {enr.term?.name}
                            </td>
                            <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                              {enr.class?.name}
                            </td>
                            <td className="py-2.5 px-3">
                              {enr.section ? enr.section.name : '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  enr.status === 'ACTIVE'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                }`}
                              >
                                {enr.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADMIT NEW STUDENT */}
      {/* =================================================================== */}
      {showAdmitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Admit New Student
              </h3>
              <button
                type="button"
                onClick={() => setShowAdmitModal(false)}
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

            <form onSubmit={handleAdmitStudent} className="space-y-4 text-xs">
              {/* Section 1: Demographics */}
              <p className="font-bold text-slate-400 uppercase tracking-wider text-[11px]">
                1. Personal Details
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Admission Number *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ADM-2026-001"
                    value={admNumber}
                    onChange={(e) => setAdmNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Gender
                  </label>
                  <select
                    value={admGender}
                    onChange={(e) => setAdmGender(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="UNSPECIFIED">Unspecified</option>
                    <option value="FEMALE">Female</option>
                    <option value="MALE">Male</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    First Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="First name"
                    value={admFirstName}
                    onChange={(e) => setAdmFirstName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Last Name *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Last name"
                    value={admLastName}
                    onChange={(e) => setAdmLastName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Middle Name
                  </label>
                  <input
                    type="text"
                    placeholder="Optional"
                    value={admMiddleName}
                    onChange={(e) => setAdmMiddleName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={admDob}
                  onChange={(e) => setAdmDob(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Section 2: Initial Enrollment */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="font-bold text-slate-400 uppercase tracking-wider text-[11px] mb-2">
                  2. Initial Classroom Placement (Optional)
                </p>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Academic Year
                    </label>
                    <select
                      value={admYearId}
                      onChange={(e) => handleYearChangeInAdmission(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Academic Year</option>
                      {academicYears.map((yr) => (
                        <option key={yr.id} value={yr.id}>
                          {yr.name} {yr.isCurrent ? '(Current)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Academic Term
                    </label>
                    <select
                      value={admTermId}
                      onChange={(e) => setAdmTermId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Term</option>
                      {termsList.map((tm) => (
                        <option key={tm.id} value={tm.id}>
                          {tm.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Class Level
                    </label>
                    <select
                      value={admClassId}
                      onChange={(e) => handleClassChangeInAdmission(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">Select Class</option>
                      {classesList.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} {c.arm ? `(${c.arm})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Section / Arm
                    </label>
                    <select
                      value={admSectionId}
                      onChange={(e) => setAdmSectionId(e.target.value)}
                      disabled={!admClassId || availableSections.length === 0}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                    >
                      <option value="">Select Section</option>
                      {availableSections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} {s.capacity ? `(Cap: ${s.capacity})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowAdmitModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Admitting...' : 'Complete Admission'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: TRANSFER CLASS / SECTION */}
      {/* =================================================================== */}
      {showTransferModal && selectedEnrollmentForTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Transfer Classroom Placement
              </h3>
              <button
                type="button"
                onClick={() => setShowTransferModal(false)}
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

            <form onSubmit={handleTransferSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Class *
                </label>
                <select
                  required
                  value={targetClassId}
                  onChange={(e) => {
                    setTargetClassId(e.target.value);
                    const cls = classesList.find((c) => c.id === e.target.value);
                    setAvailableSections(cls?.sections || []);
                    setTargetSectionId('');
                  }}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select Class</option>
                  {classesList.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.arm ? `(${c.arm})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Target Section (Optional)
                </label>
                <select
                  value={targetSectionId}
                  onChange={(e) => setTargetSectionId(e.target.value)}
                  disabled={!targetClassId || availableSections.length === 0}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 disabled:opacity-50"
                >
                  <option value="">Select Section</option>
                  {availableSections.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} {s.capacity ? `(Cap: ${s.capacity})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Transfer Reason
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Academic arm re-allocation, parental request"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowTransferModal(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={submitting}>
                  {submitting ? 'Transferring...' : 'Confirm Transfer'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { SchoolRole, SchoolMembership, VerificationStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface ScopedAccessContext {
  membership: SchoolMembership;
  schoolId: string;
}

@Injectable()
export class ResourceIsolationService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Verifies that the requested resource strictly belongs to the verified tenant school.
   * Prevents any cross-school tenant access.
   */
  assertSchoolTenantMatch(targetSchoolId: string, verifiedSchoolId: string): void {
    if (!targetSchoolId || !verifiedSchoolId || targetSchoolId !== verifiedSchoolId) {
      throw new ForbiddenException(
        'Tenant isolation violation: Cannot access or manipulate records from another school.',
      );
    }
  }

  /**
   * Verifies that a teacher is assigned to a specific class (either as Class Master or Subject Teacher).
   */
  async assertTeacherClassAccess(
    teacherMembershipId: string,
    schoolId: string,
    classId: string,
    sessionId?: string,
  ): Promise<boolean> {
    // 1. Check Class Master Assignment
    const isClassMaster = await this.prisma.classMasterAssignment.findFirst({
      where: {
        teacherMembershipId,
        schoolId,
        classId,
        ...(sessionId ? { sessionId } : {}),
      },
    });

    if (isClassMaster) {
      return true;
    }

    // 2. Check Subject Teacher Assignment
    const hasSubjectAssignment = await this.prisma.teacherAssignment.findFirst({
      where: {
        teacherMembershipId,
        schoolId,
        classId,
        ...(sessionId ? { sessionId } : {}),
      },
    });

    if (hasSubjectAssignment) {
      return true;
    }

    throw new ForbiddenException(
      'Access denied: You are not assigned to instruct or oversee this class.',
    );
  }

  /**
   * Verifies that a teacher is assigned to teach a specific subject in a specific class.
   */
  async assertTeacherSubjectAccess(
    teacherMembershipId: string,
    schoolId: string,
    classId: string,
    subjectId: string,
    sessionId?: string,
  ): Promise<boolean> {
    const assignment = await this.prisma.teacherAssignment.findFirst({
      where: {
        teacherMembershipId,
        schoolId,
        classId,
        subjectId,
        ...(sessionId ? { sessionId } : {}),
      },
    });

    if (!assignment) {
      throw new ForbiddenException(
        'Access denied: You are not assigned to teach this subject in this class.',
      );
    }

    return true;
  }

  /**
   * Verifies that a parent is actively and verified-linked to the student via ParentStudentLink.
   * Rejects PENDING and REJECTED relationships.
   */
  async assertParentStudentAccess(
    parentMembershipId: string,
    schoolId: string,
    studentId: string,
  ): Promise<boolean> {
    const parentProfile = await this.prisma.parentProfile.findUnique({
      where: {
        membershipId_schoolId: {
          membershipId: parentMembershipId,
          schoolId,
        },
      },
    });

    if (!parentProfile) {
      throw new ForbiddenException(
        'Access denied: Parent profile not established for this membership.',
      );
    }

    const link = await this.prisma.parentStudentLink.findUnique({
      where: {
        parentProfileId_studentId: {
          parentProfileId: parentProfile.id,
          studentId,
        },
      },
    });

    if (!link || link.schoolId !== schoolId) {
      throw new ForbiddenException(
        'Access denied: This student is not linked to your parent account.',
      );
    }

    if (link.verificationStatus !== VerificationStatus.VERIFIED) {
      throw new ForbiddenException(
        `Access denied: Parent-student link verification status is ${link.verificationStatus}. Only verified relationships can access student records.`,
      );
    }

    return true;
  }

  /**
   * Retrieves all verified student IDs linked to a parent's membership within a school.
   */
  async getVerifiedStudentIdsForParent(
    parentMembershipId: string,
    schoolId: string,
  ): Promise<string[]> {
    const parentProfile = await this.prisma.parentProfile.findUnique({
      where: {
        membershipId_schoolId: {
          membershipId: parentMembershipId,
          schoolId,
        },
      },
    });

    if (!parentProfile) {
      return [];
    }

    const links = await this.prisma.parentStudentLink.findMany({
      where: {
        schoolId,
        parentProfileId: parentProfile.id,
        verificationStatus: VerificationStatus.VERIFIED,
      },
      select: { studentId: true },
    });

    return links.map((l) => l.studentId);
  }

  /**
   * Verifies that a student user is accessing exclusively their own student record.
   */
  async assertStudentOwnRecord(
    userId: string,
    schoolId: string,
    studentId: string,
  ): Promise<boolean> {
    const student = await this.prisma.student.findUnique({
      where: {
        id: studentId,
      },
    });

    if (!student || student.schoolId !== schoolId) {
      throw new NotFoundException('Student record not found in this school.');
    }

    if (!student.userId || student.userId !== userId) {
      throw new ForbiddenException(
        'Access denied: You can only access your own student record.',
      );
    }

    return true;
  }

  /**
   * High-level dispatcher to enforce role-scoped student data access:
   * - SCHOOL_ADMIN: Granted entire-school access.
   * - TEACHER: Verified against class assignment.
   * - PARENT: Verified against linked children.
   * - STUDENT: Verified against own record.
   */
  async assertStudentAccessByRole(params: {
    membership: SchoolMembership;
    userId: string;
    schoolId: string;
    studentId: string;
    classId?: string;
  }): Promise<boolean> {
    const { membership, userId, schoolId, studentId, classId } = params;

    this.assertSchoolTenantMatch(membership.schoolId, schoolId);

    switch (membership.role) {
      case SchoolRole.SCHOOL_ADMIN:
        return true;

      case SchoolRole.TEACHER:
        if (!classId) {
          // If classId is not directly passed, query student's active enrollment
          const enrollment = await this.prisma.enrollment.findFirst({
            where: {
              studentId,
              schoolId,
            },
            orderBy: { createdAt: 'desc' },
          });

          if (!enrollment) {
            throw new ForbiddenException(
              'Access denied: Student has no active enrollment in this school.',
            );
          }
          return this.assertTeacherClassAccess(membership.id, schoolId, enrollment.classId);
        }
        return this.assertTeacherClassAccess(membership.id, schoolId, classId);

      case SchoolRole.PARENT:
        return this.assertParentStudentAccess(membership.id, schoolId, studentId);

      case SchoolRole.STUDENT:
        return this.assertStudentOwnRecord(userId, schoolId, studentId);

      default:
        throw new ForbiddenException('Access denied: Unknown role.');
    }
  }

  /**
   * Verifies that the caller has authorized role-scoped access to a specific invoice:
   * - SCHOOL_ADMIN: Authorized for all school invoices.
   * - TEACHER: Strictly forbidden from financial records.
   * - PARENT: Verified against linked children (invoice.studentId).
   * - STUDENT: Verified against own record (invoice.student.userId === userId).
   */
  async assertInvoiceAccess(params: {
    membership: SchoolMembership;
    userId: string;
    schoolId: string;
    invoiceId: string;
  }): Promise<boolean> {
    const { membership, userId, schoolId, invoiceId } = params;

    this.assertSchoolTenantMatch(membership.schoolId, schoolId);

    if (membership.role === SchoolRole.TEACHER) {
      throw new ForbiddenException(
        'Access denied: Instructional staff have no access to school financial records.',
      );
    }

    if (membership.role === SchoolRole.SCHOOL_ADMIN) {
      return true;
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: {
        id_schoolId: {
          id: invoiceId,
          schoolId,
        },
      },
      include: {
        student: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found in this school.');
    }

    if (membership.role === SchoolRole.PARENT) {
      return this.assertParentStudentAccess(membership.id, schoolId, invoice.studentId);
    }

    if (membership.role === SchoolRole.STUDENT) {
      return this.assertStudentOwnRecord(userId, schoolId, invoice.studentId);
    }

    throw new ForbiddenException('Access denied: Unauthorized role for financial records.');
  }

  /**
   * Verifies that the caller has authorized role-scoped access to a specific payment:
   * - SCHOOL_ADMIN: Authorized for all school payments within own school tenant.
   * - TEACHER: Strictly forbidden from financial records.
   * - PARENT: Verified against VERIFIED linked children (payment.invoice.studentId).
   * - STUDENT: Verified against own record (payment.invoice.studentId).
   */
  async assertPaymentAccess(params: {
    membership: SchoolMembership;
    userId: string;
    schoolId: string;
    paymentId: string;
  }): Promise<boolean> {
    const { membership, userId, schoolId, paymentId } = params;

    this.assertSchoolTenantMatch(membership.schoolId, schoolId);

    if (membership.role === SchoolRole.TEACHER) {
      throw new ForbiddenException(
        'Access denied: Instructional staff have no access to school financial records.',
      );
    }

    if (membership.role === SchoolRole.SCHOOL_ADMIN) {
      return true;
    }

    const payment = await this.prisma.payment.findUnique({
      where: {
        id_schoolId: {
          id: paymentId,
          schoolId,
        },
      },
      include: {
        invoice: {
          select: {
            id: true,
            schoolId: true,
            studentId: true,
          },
        },
      },
    });

    if (!payment || !payment.invoice || payment.invoice.schoolId !== schoolId) {
      throw new NotFoundException('Payment record not found in this school.');
    }

    if (membership.role === SchoolRole.PARENT) {
      return this.assertParentStudentAccess(
        membership.id,
        schoolId,
        payment.invoice.studentId,
      );
    }

    if (membership.role === SchoolRole.STUDENT) {
      return this.assertStudentOwnRecord(userId, schoolId, payment.invoice.studentId);
    }

    throw new ForbiddenException('Access denied: Unauthorized role for financial records.');
  }
}

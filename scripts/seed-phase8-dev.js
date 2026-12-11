import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

const bcrypt = require('../server/node_modules/bcrypt');

// 1. Environment Loading
function loadEnv() {
  const rootEnvPath = path.resolve(__dirname, '../.env');
  if (!fs.existsSync(rootEnvPath)) return;
  const content = fs.readFileSync(rootEnvPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.substring(0, eqIdx).trim();
    let val = trimmed.substring(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnv();

// 2. CRITICAL DATABASE SAFETY GUARDS
const EXPECTED_BRANCH = 'bizpilot-development';
const EXPECTED_DEV_HOST_SUBSTRING = 'ep-floral-flower-b97st9js';
const FORBIDDEN_PROD_HOST_SUBSTRING = 'ep-lively-wave-b9bq7vg9';

const currentBranch = process.env.NEON_BRANCH;
const dbUrl = process.env.DATABASE_URL || '';
const dbUrlUnpooled = process.env.DATABASE_URL_UNPOOLED || '';

if (currentBranch !== EXPECTED_BRANCH) {
  console.error('\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m');
  console.error(`NEON_BRANCH is "${currentBranch || 'undefined'}", but must be strictly "${EXPECTED_BRANCH}".`);
  console.error('Refusing to seed non-development branch. Execution halted.');
  process.exit(1);
}

if (!dbUrl.includes(EXPECTED_DEV_HOST_SUBSTRING) || !dbUrlUnpooled.includes(EXPECTED_DEV_HOST_SUBSTRING)) {
  console.error('\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m');
  console.error(`Configured database URL does not contain development host signature (${EXPECTED_DEV_HOST_SUBSTRING}).`);
  console.error('Refusing to seed unverified database. Execution halted.');
  process.exit(1);
}

if (dbUrl.includes(FORBIDDEN_PROD_HOST_SUBSTRING) || dbUrlUnpooled.includes(FORBIDDEN_PROD_HOST_SUBSTRING)) {
  console.error('\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m');
  console.error('Production database host detected in active connection string!');
  console.error('Refusing to modify production. Execution halted.');
  process.exit(1);
}

const defaultDevPassword = process.env.BIZPILOT_DEV_PASSWORD || 'DevPassword123!';

async function seedPhase8TeachingAndLearning() {
  const connectionUrl = dbUrl.includes('connect_timeout')
    ? dbUrl
    : `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}connect_timeout=15`;

  const prisma = new PrismaClient({
    datasources: {
      db: { url: connectionUrl },
    },
  });

  try {
    console.log('\x1b[36m[BIZPILOT PHASE 8 SEED]\x1b[0m Target Branch: ' + EXPECTED_BRANCH);
    console.log('\x1b[36m[BIZPILOT PHASE 8 SEED]\x1b[0m Hashing test passwords...');
    const passwordHash = await bcrypt.hash(defaultDevPassword, 12);

    console.log('\x1b[36m[BIZPILOT PHASE 8 SEED]\x1b[0m Provisioning Phase 8 Teaching & Learning testbed...');

    await prisma.$transaction(async (tx) => {
      // 1. Get Apex Academy
      const school = await tx.school.findUnique({
        where: { slug: 'apex-academy' },
      });

      if (!school) {
        throw new Error('Apex Academy not found. Run "npm run seed:dev" first.');
      }

      // 2. Academic Session & Term
      const session = await tx.academicSession.upsert({
        where: { schoolId_name: { schoolId: school.id, name: '2026/2027' } },
        update: { isCurrent: true, status: 'ACTIVE' },
        create: {
          schoolId: school.id,
          name: '2026/2027',
          startDate: new Date('2026-09-01'),
          endDate: new Date('2027-07-20'),
          isCurrent: true,
          status: 'ACTIVE',
        },
      });

      const term = await tx.term.upsert({
        where: { sessionId_termNumber: { sessionId: session.id, termNumber: 1 } },
        update: { isCurrent: true, status: 'ACTIVE' },
        create: {
          schoolId: school.id,
          sessionId: session.id,
          name: 'First Term',
          termNumber: 1,
          startDate: new Date('2026-09-01'),
          endDate: new Date('2026-12-18'),
          isCurrent: true,
          status: 'ACTIVE',
        },
      });

      // 3. Class & Section
      const schoolClass = await tx.class.upsert({
        where: { schoolId_name_arm: { schoolId: school.id, name: 'JSS 1', arm: 'Gold' } },
        update: { isActive: true },
        create: {
          schoolId: school.id,
          name: 'JSS 1',
          arm: 'Gold',
          code: 'JSS1-G',
          displayOrder: 1,
          isActive: true,
        },
      });

      const section = await tx.classSection.upsert({
        where: { classId_name: { classId: schoolClass.id, name: 'A' } },
        update: { isActive: true },
        create: {
          schoolId: school.id,
          classId: schoolClass.id,
          name: 'A',
          capacity: 35,
          isActive: true,
        },
      });

      // 4. Subjects
      const mathSubject = await tx.subject.upsert({
        where: { schoolId_name: { schoolId: school.id, name: 'Mathematics' } },
        update: { isActive: true },
        create: {
          schoolId: school.id,
          name: 'Mathematics',
          code: 'MTH101',
          isActive: true,
        },
      });

      const _engSubject = await tx.subject.upsert({
        where: { schoolId_name: { schoolId: school.id, name: 'English Language' } },
        update: { isActive: true },
        create: {
          schoolId: school.id,
          name: 'English Language',
          code: 'ENG101',
          isActive: true,
        },
      });

      // 5. Assessment Scheme
      const scheme = await tx.assessmentScheme.upsert({
        where: { schoolId_name: { schoolId: school.id, name: 'Standard Secondary (40/60)' } },
        update: { isDefault: true },
        create: {
          schoolId: school.id,
          name: 'Standard Secondary (40/60)',
          description: '40% Continuous Assessments + 60% Terminal Examination',
          isDefault: true,
        },
      });

      // Components
      const ca1 = await tx.assessmentComponent.upsert({
        where: { schemeId_name: { schemeId: scheme.id, name: 'CA 1' } },
        update: { maxScore: 20 },
        create: {
          schoolId: school.id,
          schemeId: scheme.id,
          name: 'CA 1',
          maxScore: 20,
          weightPercentage: 20,
          displayOrder: 1,
        },
      });

      await tx.assessmentComponent.upsert({
        where: { schemeId_name: { schemeId: scheme.id, name: 'CA 2' } },
        update: { maxScore: 20 },
        create: {
          schoolId: school.id,
          schemeId: scheme.id,
          name: 'CA 2',
          maxScore: 20,
          weightPercentage: 20,
          displayOrder: 2,
        },
      });

      await tx.assessmentComponent.upsert({
        where: { schemeId_name: { schemeId: scheme.id, name: 'Terminal Exam' } },
        update: { maxScore: 60 },
        create: {
          schoolId: school.id,
          schemeId: scheme.id,
          name: 'Terminal Exam',
          maxScore: 60,
          weightPercentage: 60,
          displayOrder: 3,
        },
      });

      // Link class subject
      await tx.classSubject.upsert({
        where: {
          classId_subjectId_sessionId: {
            classId: schoolClass.id,
            subjectId: mathSubject.id,
            sessionId: session.id,
          },
        },
        update: { schemeId: scheme.id },
        create: {
          schoolId: school.id,
          classId: schoolClass.id,
          subjectId: mathSubject.id,
          sessionId: session.id,
          schemeId: scheme.id,
        },
      });

      // 6. Grade Scale
      const scale = await tx.gradeScale.upsert({
        where: { schoolId_name: { schoolId: school.id, name: 'WAEC Standard Scale' } },
        update: { isDefault: true },
        create: {
          schoolId: school.id,
          name: 'WAEC Standard Scale',
          description: 'Standard 9-point scale',
          isDefault: true,
        },
      });

      const bands = [
        { letter: 'A1', min: 75, max: 100, rem: 'Excellent' },
        { letter: 'B2', min: 70, max: 74.99, rem: 'Very Good' },
        { letter: 'B3', min: 65, max: 69.99, rem: 'Good' },
        { letter: 'C4', min: 60, max: 64.99, rem: 'Credit' },
        { letter: 'C5', min: 55, max: 59.99, rem: 'Credit' },
        { letter: 'C6', min: 50, max: 54.99, rem: 'Credit' },
        { letter: 'D7', min: 45, max: 49.99, rem: 'Pass' },
        { letter: 'E8', min: 40, max: 44.99, rem: 'Pass' },
        { letter: 'F9', min: 0, max: 39.99, rem: 'Fail' },
      ];

      for (const b of bands) {
        await tx.gradeBand.upsert({
          where: { gradeScaleId_gradeLetter: { gradeScaleId: scale.id, gradeLetter: b.letter } },
          update: { minScore: b.min, maxScore: b.max, remarks: b.rem },
          create: {
            schoolId: school.id,
            gradeScaleId: scale.id,
            gradeLetter: b.letter,
            minScore: b.min,
            maxScore: b.max,
            remarks: b.rem,
          },
        });
      }

      // 7. Test Teacher: Mrs. Sarah Jenkins
      const teacherUser = await tx.user.upsert({
        where: { email: 'teacher.apex@bizpilot.test' },
        update: { passwordHash, isActive: true, isEmailVerified: true },
        create: {
          email: 'teacher.apex@bizpilot.test',
          fullName: 'Mrs. Sarah Jenkins',
          phone: '+234 801 111 2222',
          passwordHash,
          isActive: true,
          isEmailVerified: true,
        },
      });

      const teacherMembership = await tx.schoolMembership.upsert({
        where: { userId_schoolId: { userId: teacherUser.id, schoolId: school.id } },
        update: { role: 'TEACHER', status: 'ACTIVE' },
        create: {
          userId: teacherUser.id,
          schoolId: school.id,
          role: 'TEACHER',
          status: 'ACTIVE',
        },
      });

      // Teacher Assignment (Mathematics in JSS 1 Gold)
      await tx.teacherAssignment.upsert({
        where: {
          classId_subjectId_sessionId: {
            classId: schoolClass.id,
            subjectId: mathSubject.id,
            sessionId: session.id,
          },
        },
        update: { teacherMembershipId: teacherMembership.id },
        create: {
          schoolId: school.id,
          teacherMembershipId: teacherMembership.id,
          classId: schoolClass.id,
          subjectId: mathSubject.id,
          sessionId: session.id,
        },
      });

      // Class Master Assignment (Form Teacher of JSS 1 Gold)
      await tx.classMasterAssignment.upsert({
        where: { classId_sessionId: { classId: schoolClass.id, sessionId: session.id } },
        update: { teacherMembershipId: teacherMembership.id },
        create: {
          schoolId: school.id,
          teacherMembershipId: teacherMembership.id,
          classId: schoolClass.id,
          sessionId: session.id,
        },
      });

      // 8. Test Student: David Adeleke
      const studentUser = await tx.user.upsert({
        where: { email: 'student.apex@bizpilot.test' },
        update: { passwordHash, isActive: true, isEmailVerified: true },
        create: {
          email: 'student.apex@bizpilot.test',
          fullName: 'David Adeleke',
          passwordHash,
          isActive: true,
          isEmailVerified: true,
        },
      });

      await tx.schoolMembership.upsert({
        where: { userId_schoolId: { userId: studentUser.id, schoolId: school.id } },
        update: { role: 'STUDENT', status: 'ACTIVE' },
        create: {
          userId: studentUser.id,
          schoolId: school.id,
          role: 'STUDENT',
          status: 'ACTIVE',
        },
      });

      const student = await tx.student.upsert({
        where: { schoolId_admissionNumber: { schoolId: school.id, admissionNumber: 'ADM-2026-001' } },
        update: { userId: studentUser.id, status: 'ACTIVE' },
        create: {
          schoolId: school.id,
          userId: studentUser.id,
          admissionNumber: 'ADM-2026-001',
          firstName: 'David',
          lastName: 'Adeleke',
          gender: 'MALE',
          dateOfBirth: new Date('2014-05-15'),
          status: 'ACTIVE',
        },
      });

      // Second student
      const student2 = await tx.student.upsert({
        where: { schoolId_admissionNumber: { schoolId: school.id, admissionNumber: 'ADM-2026-002' } },
        update: { status: 'ACTIVE' },
        create: {
          schoolId: school.id,
          admissionNumber: 'ADM-2026-002',
          firstName: 'Chioma',
          lastName: 'Rowland',
          gender: 'FEMALE',
          dateOfBirth: new Date('2014-08-20'),
          status: 'ACTIVE',
        },
      });

      // Enrollments
      const enr1 = await tx.enrollment.upsert({
        where: {
          studentId_sessionId_termId: {
            studentId: student.id,
            sessionId: session.id,
            termId: term.id,
          },
        },
        update: { status: 'ACTIVE', classId: schoolClass.id, sectionId: section.id },
        create: {
          schoolId: school.id,
          studentId: student.id,
          sessionId: session.id,
          termId: term.id,
          classId: schoolClass.id,
          sectionId: section.id,
          status: 'ACTIVE',
        },
      });

      const enr2 = await tx.enrollment.upsert({
        where: {
          studentId_sessionId_termId: {
            studentId: student2.id,
            sessionId: session.id,
            termId: term.id,
          },
        },
        update: { status: 'ACTIVE', classId: schoolClass.id, sectionId: section.id },
        create: {
          schoolId: school.id,
          studentId: student2.id,
          sessionId: session.id,
          termId: term.id,
          classId: schoolClass.id,
          sectionId: section.id,
          status: 'ACTIVE',
        },
      });

      // 9. Test Parent: Chief Deji Adeleke
      const parentUser = await tx.user.upsert({
        where: { email: 'parent.apex@bizpilot.test' },
        update: { passwordHash, isActive: true, isEmailVerified: true },
        create: {
          email: 'parent.apex@bizpilot.test',
          fullName: 'Chief Deji Adeleke',
          phone: '+234 802 333 4444',
          passwordHash,
          isActive: true,
          isEmailVerified: true,
        },
      });

      const parentMembership = await tx.schoolMembership.upsert({
        where: { userId_schoolId: { userId: parentUser.id, schoolId: school.id } },
        update: { role: 'PARENT', status: 'ACTIVE' },
        create: {
          userId: parentUser.id,
          schoolId: school.id,
          role: 'PARENT',
          status: 'ACTIVE',
        },
      });

      const parentProfile = await tx.parentProfile.upsert({
        where: { membershipId_schoolId: { membershipId: parentMembership.id, schoolId: school.id } },
        update: {},
        create: {
          schoolId: school.id,
          membershipId: parentMembership.id,
          occupation: 'Industrialist',
          emergencyPhone: '+234 802 333 4444',
        },
      });

      // Verified Parent Link to David
      await tx.parentStudentLink.upsert({
        where: { parentProfileId_studentId: { parentProfileId: parentProfile.id, studentId: student.id } },
        update: { verificationStatus: 'VERIFIED', isPrimary: true },
        create: {
          schoolId: school.id,
          parentProfileId: parentProfile.id,
          studentId: student.id,
          relationshipType: 'FATHER',
          isPrimary: true,
          verificationStatus: 'VERIFIED',
          verifiedAt: new Date(),
        },
      });

      // 10. Sample Attendance
      const today = new Date();
      await tx.attendanceRecord.upsert({
        where: { enrollmentId_date: { enrollmentId: enr1.id, date: today } },
        update: { status: 'PRESENT' },
        create: {
          schoolId: school.id,
          enrollmentId: enr1.id,
          date: today,
          status: 'PRESENT',
          remarks: 'Punctual',
          markedByMembershipId: teacherMembership.id,
        },
      });

      await tx.attendanceRecord.upsert({
        where: { enrollmentId_date: { enrollmentId: enr2.id, date: today } },
        update: { status: 'PRESENT' },
        create: {
          schoolId: school.id,
          enrollmentId: enr2.id,
          date: today,
          status: 'PRESENT',
          remarks: 'Present',
          markedByMembershipId: teacherMembership.id,
        },
      });

      // 11. Sample Grade (CA 1)
      await tx.assessmentGrade.upsert({
        where: {
          enrollmentId_subjectId_componentId: {
            enrollmentId: enr1.id,
            subjectId: mathSubject.id,
            componentId: ca1.id,
          },
        },
        update: { score: 19.5 },
        create: {
          schoolId: school.id,
          enrollmentId: enr1.id,
          subjectId: mathSubject.id,
          componentId: ca1.id,
          score: 19.5,
          isDraft: false,
          teacherRemarks: 'Excellent analytical reasoning',
          gradedByMembershipId: teacherMembership.id,
        },
      });

      // 12. Sample Published Subject Result & Report Card
      const result1 = await tx.subjectResult.upsert({
        where: { enrollmentId_subjectId: { enrollmentId: enr1.id, subjectId: mathSubject.id } },
        update: { totalScore: 89.5, gradeLetter: 'A1', isPublished: true },
        create: {
          schoolId: school.id,
          enrollmentId: enr1.id,
          subjectId: mathSubject.id,
          totalScore: 89.5,
          gradeLetter: 'A1',
          teacherRemarks: 'Exceptional mathematical grasp',
          isPublished: true,
        },
      });

      await tx.reportCard.upsert({
        where: { enrollmentId_schoolId: { enrollmentId: enr1.id, schoolId: school.id } },
        update: {
          totalScore: 89.5,
          averageScore: 89.5,
          attendancePercentage: 100,
          status: 'PUBLISHED',
          publishedAt: new Date(),
        },
        create: {
          schoolId: school.id,
          enrollmentId: enr1.id,
          totalScore: 89.5,
          averageScore: 89.5,
          attendancePercentage: 100,
          status: 'PUBLISHED',
          publishedAt: new Date(),
          principalRemarks: 'Superb academic accomplishment. Keep up the high standard.',
          teacherRemarks: 'Polite, industrious, and a natural math student.',
        },
      });

      // Link result to report card
      const rc = await tx.reportCard.findUnique({
        where: { enrollmentId_schoolId: { enrollmentId: enr1.id, schoolId: school.id } },
      });
      if (rc) {
        await tx.subjectResult.update({
          where: { id: result1.id },
          data: { reportCardId: rc.id },
        });
      }
    }, {
      maxWait: 15000,
      timeout: 60000,
    });

    console.log('\x1b[32m[PHASE 8 SEED SUCCESS]\x1b[0m Teaching & Learning testbed provisioned!');
    console.log('---------------------------------------------------------');
    console.log('Class:       JSS 1 (Gold) • Academic Session: 2026/2027 (First Term)');
    console.log('Teacher:     teacher.apex@bizpilot.test (Mrs. Sarah Jenkins)');
    console.log('             Subject: Mathematics | Role: Class Master');
    console.log('Student:     student.apex@bizpilot.test (David Adeleke - ADM-2026-001)');
    console.log('Parent:      parent.apex@bizpilot.test (Chief Deji Adeleke - Father)');
    console.log('Default PW:  ' + defaultDevPassword);
    console.log('---------------------------------------------------------');
  } catch (error) {
    console.error('\x1b[31m[SEED FAILED]\x1b[0m', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedPhase8TeachingAndLearning();

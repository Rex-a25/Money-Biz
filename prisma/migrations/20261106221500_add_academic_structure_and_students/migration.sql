-- CreateEnum
CREATE TYPE "AcademicSessionStatus" AS ENUM ('UPCOMING', 'ACTIVE', 'COMPLETED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TermStatus" AS ENUM ('UPCOMING', 'ACTIVE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED');

-- AlterTable
ALTER TABLE "academic_sessions" ADD COLUMN     "status" "AcademicSessionStatus" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "classes" ADD COLUMN     "code" VARCHAR(50),
ADD COLUMN     "description" TEXT,
ADD COLUMN     "displayOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "enrollments" ADD COLUMN     "admissionDate" DATE,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "previousSchool" VARCHAR(150),
ADD COLUMN     "sectionId" UUID;

-- AlterTable
ALTER TABLE "parent_student_links" ADD COLUMN     "rejectionReason" TEXT,
ADD COLUMN     "verificationStatus" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN     "verifiedAt" TIMESTAMPTZ,
ADD COLUMN     "verifiedByUserId" UUID;

-- AlterTable
ALTER TABLE "students" ADD COLUMN     "address" TEXT;

-- AlterTable
ALTER TABLE "subjects" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "terms" ADD COLUMN     "status" "TermStatus" NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "class_sections" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "classId" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "class_sections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "class_sections_schoolId_idx" ON "class_sections"("schoolId");

-- CreateIndex
CREATE UNIQUE INDEX "class_sections_classId_name_key" ON "class_sections"("classId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "class_sections_id_schoolId_key" ON "class_sections"("id", "schoolId");

-- CreateIndex
CREATE INDEX "enrollments_schoolId_sectionId_idx" ON "enrollments"("schoolId", "sectionId");

-- CreateIndex
CREATE INDEX "parent_student_links_schoolId_verificationStatus_idx" ON "parent_student_links"("schoolId", "verificationStatus");

-- Enforce at most one current academic session per school at database level
CREATE UNIQUE INDEX "unique_current_academic_session_per_school" ON "academic_sessions"("schoolId") WHERE "isCurrent" = true;

-- Enforce at most one current term per academic session at database level
CREATE UNIQUE INDEX "unique_current_term_per_session" ON "terms"("sessionId") WHERE "isCurrent" = true;

-- AddForeignKey
ALTER TABLE "parent_student_links" ADD CONSTRAINT "parent_student_links_verifiedByUserId_fkey" FOREIGN KEY ("verifiedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "class_sections" ADD CONSTRAINT "class_sections_classId_schoolId_fkey" FOREIGN KEY ("classId", "schoolId") REFERENCES "classes"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_sectionId_schoolId_fkey" FOREIGN KEY ("sectionId", "schoolId") REFERENCES "class_sections"("id", "schoolId") ON DELETE RESTRICT ON UPDATE CASCADE;

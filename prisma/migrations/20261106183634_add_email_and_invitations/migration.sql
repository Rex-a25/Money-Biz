-- AlterTable
ALTER TABLE "users" ADD COLUMN     "isEmailVerified" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "email_verification_tokens" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "membershipId" UUID,
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "isUsed" BOOLEAN NOT NULL DEFAULT false,
    "usedAt" TIMESTAMPTZ,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_verification_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_invitations" (
    "id" UUID NOT NULL,
    "schoolId" UUID NOT NULL,
    "invitedEmail" VARCHAR(255) NOT NULL,
    "role" "SchoolRole" NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "inviterUserId" UUID NOT NULL,
    "claimedByUserId" UUID,
    "membershipId" UUID,
    "targetStudentId" UUID,
    "relationshipType" "RelationshipType",
    "isClaimed" BOOLEAN NOT NULL DEFAULT false,
    "claimedAt" TIMESTAMPTZ,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "school_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_verification_tokens_tokenHash_key" ON "email_verification_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "email_verification_tokens_userId_idx" ON "email_verification_tokens"("userId");

-- CreateIndex
CREATE INDEX "email_verification_tokens_membershipId_idx" ON "email_verification_tokens"("membershipId");

-- CreateIndex
CREATE INDEX "email_verification_tokens_expiresAt_idx" ON "email_verification_tokens"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "school_invitations_tokenHash_key" ON "school_invitations"("tokenHash");

-- CreateIndex
CREATE INDEX "school_invitations_schoolId_role_idx" ON "school_invitations"("schoolId", "role");

-- CreateIndex
CREATE INDEX "school_invitations_invitedEmail_idx" ON "school_invitations"("invitedEmail");

-- CreateIndex
CREATE INDEX "school_invitations_expiresAt_idx" ON "school_invitations"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "school_invitations_membershipId_schoolId_key" ON "school_invitations"("membershipId", "schoolId");

-- AddForeignKey
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "email_verification_tokens" ADD CONSTRAINT "email_verification_tokens_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "school_memberships"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_invitations" ADD CONSTRAINT "school_invitations_schoolId_fkey" FOREIGN KEY ("schoolId") REFERENCES "schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_invitations" ADD CONSTRAINT "school_invitations_inviterUserId_fkey" FOREIGN KEY ("inviterUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_invitations" ADD CONSTRAINT "school_invitations_claimedByUserId_fkey" FOREIGN KEY ("claimedByUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_invitations" ADD CONSTRAINT "school_invitations_membershipId_schoolId_fkey" FOREIGN KEY ("membershipId", "schoolId") REFERENCES "school_memberships"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_invitations" ADD CONSTRAINT "school_invitations_targetStudentId_schoolId_fkey" FOREIGN KEY ("targetStudentId", "schoolId") REFERENCES "students"("id", "schoolId") ON DELETE CASCADE ON UPDATE CASCADE;

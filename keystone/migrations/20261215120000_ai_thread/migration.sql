-- AI feedback help: one row per request a reviewer makes (generateAiFeedbackHelp),
-- linked to the proposal board and the reviewer's profile.
-- CreateTable
CREATE TABLE "AiThread" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL DEFAULT '',
    "assistantId" TEXT NOT NULL DEFAULT 'feedback_helper',
    "proposal" TEXT,
    "questionNumber" TEXT NOT NULL DEFAULT '',
    "questionName" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "request" JSONB,
    "result" JSONB,
    "error" TEXT NOT NULL DEFAULT '',
    "profile" TEXT,
    "createdAt" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3),

    CONSTRAINT "AiThread_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AiThread_threadId_key" ON "AiThread"("threadId");

-- CreateIndex
CREATE INDEX "AiThread_proposal_idx" ON "AiThread"("proposal");

-- CreateIndex
CREATE INDEX "AiThread_profile_idx" ON "AiThread"("profile");

-- AddForeignKey
ALTER TABLE "AiThread" ADD CONSTRAINT "AiThread_proposal_fkey" FOREIGN KEY ("proposal") REFERENCES "ProposalBoard"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiThread" ADD CONSTRAINT "AiThread_profile_fkey" FOREIGN KEY ("profile") REFERENCES "Profile"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Security hardening: indexes of the hot queries, a deleted account keeps its messages / polls
-- (sender / creator set to NULL), one pending join request per user and section, section names
-- unique per club whatever the case, and per-participant hiding of private conversations.

-- DropForeignKey
ALTER TABLE "message" DROP CONSTRAINT "message_senderId_fkey";

-- DropForeignKey
ALTER TABLE "sondage" DROP CONSTRAINT "sondage_createurId_fkey";

-- AlterTable
ALTER TABLE "abonnement" ADD COLUMN     "stripeSubscriptionId" TEXT;

-- AlterTable
ALTER TABLE "conversation_participant" ADD COLUMN     "hiddenAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "message" ALTER COLUMN "senderId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "sondage" ALTER COLUMN "createurId" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "abonnement_stripeSubscriptionId_key" ON "abonnement"("stripeSubscriptionId");

-- CreateIndex
CREATE INDEX "blessure_equipeId_idx" ON "blessure"("equipeId");

-- CreateIndex
CREATE INDEX "conversation_participant_conversationId_idx" ON "conversation_participant"("conversationId");

-- CreateIndex
CREATE INDEX "demande_adhesion_equipeId_statut_idx" ON "demande_adhesion"("equipeId", "statut");

-- CreateIndex
CREATE INDEX "demande_adhesion_userId_statut_idx" ON "demande_adhesion"("userId", "statut");

-- Existing duplicate pending requests (concurrent sends): keep the most recent one.
DELETE FROM "demande_adhesion" AS d
USING "demande_adhesion" AS newer
WHERE d."statut" = 'ATTENTE' AND newer."statut" = 'ATTENTE'
  AND d."userId" = newer."userId" AND d."equipeId" = newer."equipeId"
  AND (d."createdAt", d."id") < (newer."createdAt", newer."id");

-- CreateIndex
CREATE UNIQUE INDEX "demande_adhesion_one_pending_key" ON "demande_adhesion"("userId", "equipeId") WHERE (statut = 'ATTENTE');

-- CreateIndex
CREATE INDEX "evenement_dateDebut_idx" ON "evenement"("dateDebut");

-- CreateIndex
CREATE INDEX "message_senderId_createdAt_idx" ON "message"("senderId", "createdAt");

-- CreateIndex
CREATE INDEX "notification_userId_createdAt_idx" ON "notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "presence_evenementId_idx" ON "presence"("evenementId");

-- CreateIndex
CREATE INDEX "sondage_equipeId_createdAt_idx" ON "sondage"("equipeId", "createdAt");

-- CreateIndex
CREATE INDEX "statistique_joueur_evenementId_idx" ON "statistique_joueur"("evenementId");

-- AddForeignKey
ALTER TABLE "sondage" ADD CONSTRAINT "sondage_createurId_fkey" FOREIGN KEY ("createurId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "message" ADD CONSTRAINT "message_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Section names are unique per club whatever the case ("Seniors A" / "seniors a"). Not expressible in
-- the Prisma schema (expression index): existing look-alikes get a " (2)", " (3)"... suffix first.
UPDATE "equipe" AS e
SET "nom" = e."nom" || ' (' || d.rn || ')'
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "clubId", lower("nom") ORDER BY "dateCreation", "id") AS rn
  FROM "equipe"
) AS d
WHERE d."id" = e."id" AND d.rn > 1;

CREATE UNIQUE INDEX "equipe_clubId_lower_nom_key" ON "equipe"("clubId", lower("nom"));


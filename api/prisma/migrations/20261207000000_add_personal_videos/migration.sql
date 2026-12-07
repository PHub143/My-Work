-- Personal video lists. Existing rows get no owner and stay in the shared library.
ALTER TABLE "Video" ADD COLUMN "ownerId" TEXT;
ALTER TABLE "Video" ADD COLUMN "listKey" TEXT NOT NULL DEFAULT 'shared';

-- A link may now be saved once per list instead of once in total.
DROP INDEX "Video_kind_youtubeId_key";
CREATE UNIQUE INDEX "Video_listKey_kind_youtubeId_key" ON "Video"("listKey", "kind", "youtubeId");
CREATE INDEX "Video_ownerId_idx" ON "Video"("ownerId");

ALTER TABLE "Video" ADD CONSTRAINT "Video_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A video may have no topic.
ALTER TABLE "Video" ALTER COLUMN "topic" DROP NOT NULL;
ALTER TABLE "Video" ALTER COLUMN "topic" DROP DEFAULT;

import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { randomUUID } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { db, manuscriptDraftsTable } from "@workspace/db";
import {
  CreateManuscriptDraftBody,
  CreateManuscriptDraftResponse,
  DeleteManuscriptDraftParams,
  ListManuscriptDraftsResponse,
} from "@workspace/api-zod";
import { requireUser } from "../middlewares/access";

const router: IRouter = Router();

function formatDraft(row: typeof manuscriptDraftsTable.$inferSelect) {
  return {
    id: row.id,
    title: row.title,
    draft: row.draft,
    savedAt: row.savedAt.toISOString(),
  };
}

router.get("/manuscripts/drafts", requireUser, async (req, res): Promise<void> => {
  const userId = getAuth(req).userId!;
  const rows = await db
    .select()
    .from(manuscriptDraftsTable)
    .where(eq(manuscriptDraftsTable.userId, userId))
    .orderBy(desc(manuscriptDraftsTable.savedAt));

  res.json(ListManuscriptDraftsResponse.parse(rows.map(formatDraft)));
});

router.post("/manuscripts/drafts", requireUser, async (req, res): Promise<void> => {
  const parsed = CreateManuscriptDraftBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Check the saved manuscript details and try again." });
    return;
  }

  const userId = getAuth(req).userId!;
  const input = parsed.data;
  const id = input.id ?? randomUUID();
  const [created] = await db
    .insert(manuscriptDraftsTable)
    .values({
      id,
      userId,
      title: input.title.trim(),
      draft: input.draft,
      savedAt: input.savedAt ?? new Date(),
    })
    .onConflictDoNothing()
    .returning();

  if (created) {
    res.status(201).json(CreateManuscriptDraftResponse.parse(formatDraft(created)));
    return;
  }

  // Repeated imports of a browser-saved draft are idempotent. Never expose a
  // conflicting ID owned by another AfriScholar account.
  if (input.id) {
    const [existing] = await db
      .select()
      .from(manuscriptDraftsTable)
      .where(
        and(
          eq(manuscriptDraftsTable.id, id),
          eq(manuscriptDraftsTable.userId, userId),
        ),
      );
    if (existing) {
      res.status(200).json(CreateManuscriptDraftResponse.parse(formatDraft(existing)));
      return;
    }
  }

  res.status(409).json({ error: "This draft could not be saved because its identifier is already in use." });
});

router.delete("/manuscripts/drafts/:id", requireUser, async (req, res): Promise<void> => {
  const params = DeleteManuscriptDraftParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid manuscript draft identifier." });
    return;
  }

  const userId = getAuth(req).userId!;
  const [deleted] = await db
    .delete(manuscriptDraftsTable)
    .where(
      and(
        eq(manuscriptDraftsTable.id, params.data.id),
        eq(manuscriptDraftsTable.userId, userId),
      ),
    )
    .returning({ id: manuscriptDraftsTable.id });

  if (!deleted) {
    res.status(404).json({ error: "Manuscript draft not found." });
    return;
  }

  res.sendStatus(204);
});

export default router;

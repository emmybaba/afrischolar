import { index, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

export type StoredManuscriptDraft = {
  title: string;
  abstract: string;
  keywords: string[];
  manuscript: string;
  wordCount: number;
  estimatedPages: number;
  editorialNotes: string[];
};

export const manuscriptDraftsTable = pgTable(
  "manuscript_drafts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").notNull(),
    title: text("title").notNull(),
    draft: jsonb("draft").$type<StoredManuscriptDraft>().notNull(),
    savedAt: timestamp("saved_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("manuscript_drafts_user_saved_at_idx").on(table.userId, table.savedAt),
  ],
);

export type ManuscriptDraftRecord = typeof manuscriptDraftsTable.$inferSelect;

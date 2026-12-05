import { pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import { worksTable } from "./works";
export const citationsTable = pgTable("citations", {
  id: text("id").primaryKey(),
  citingWorkId: text("citing_work_id").notNull().references(() => worksTable.id),
  citedWorkId: text("cited_work_id").notNull().references(() => worksTable.id),
  evidence: text("evidence").notNull(),
  status: text("status").notNull().default("pending"),
  submittedBy: text("submitted_by").notNull(),
  reviewedBy: text("reviewed_by"),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull().defaultNow(),
}, (table) => [uniqueIndex("citation_pair_unique").on(table.citingWorkId, table.citedWorkId)]);

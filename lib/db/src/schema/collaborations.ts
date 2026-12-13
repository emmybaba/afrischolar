import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { researchersTable } from "./researchers";

export const collaborationRequestsTable = pgTable("collaboration_requests", {
  id: text("id").primaryKey(),
  recipientId: text("recipient_id")
    .notNull()
    .references(() => researchersTable.id, { onDelete: "cascade" }),
  requesterId: text("requester_id").notNull(),
  requesterName: text("requester_name").notNull(),
  requesterEmail: text("requester_email").notNull().default(""),
  requesterInstitution: text("requester_institution").notNull().default(""),
  topic: text("topic").notNull(),
  collaborationType: text("collaboration_type").notNull().default("joint_research"),
  message: text("message").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

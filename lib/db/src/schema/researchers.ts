import { pgTable, text } from "drizzle-orm/pg-core";
import { institutionsTable } from "./institutions";
export const researchersTable = pgTable("researchers", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  institutionId: text("institution_id").references(() => institutionsTable.id),
  bio: text("bio").notNull().default(""),
  subjects: text("subjects").array().notNull().default([]),
  orcid: text("orcid").notNull().default(""),
});

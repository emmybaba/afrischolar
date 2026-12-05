import { boolean, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { institutionsTable } from "./institutions";
import { researchersTable } from "./researchers";
export const worksTable = pgTable("works", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  type: text("type").notNull(),
  abstract: text("abstract").notNull(),
  author: text("author").notNull(),
  institutionId: text("institution_id").notNull().references(() => institutionsTable.id),
  researcherId: text("researcher_id").notNull().references(() => researchersTable.id),
  year: integer("year").notNull(),
  subjects: text("subjects").array().notNull(),
  doi: text("doi").notNull().default(""),
  repositoryUrl: text("repository_url").notNull().default(""),
  degree: text("degree").notNull().default(""),
  journal: text("journal").notNull().default(""),
  status: text("status").notNull().default("registered"),
  demo: boolean("demo").notNull().default(false),
  createdAt: timestamp("created_at", {withTimezone: true}).notNull().defaultNow(),
});

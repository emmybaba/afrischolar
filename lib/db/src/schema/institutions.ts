import { pgTable, text } from "drizzle-orm/pg-core";
export const institutionsTable = pgTable("institutions", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  city: text("city").notNull(),
  description: text("description").notNull(),
  website: text("website").notNull(),
});

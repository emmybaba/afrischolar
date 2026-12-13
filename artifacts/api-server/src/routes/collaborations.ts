import { Router, type IRouter } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { randomUUID } from "node:crypto";
import { db, collaborationRequestsTable, researchersTable, institutionsTable } from "@workspace/db";
import { and, desc, eq, or } from "drizzle-orm";
import {
  ListCollaborationsResponse,
  CreateCollaborationBody,
  CreateCollaborationResponse,
  RespondCollaborationParams,
  RespondCollaborationBody,
  RespondCollaborationResponse,
} from "@workspace/api-zod";
import { requireUser } from "../middlewares/access";

const router: IRouter = Router();

async function hydrateRequests(rows: (typeof collaborationRequestsTable.$inferSelect)[]) {
  if (!rows.length) return [];
  const [researchers, institutions] = await Promise.all([
    db.select().from(researchersTable),
    db.select().from(institutionsTable),
  ]);
  const instMap = new Map(institutions.map((i) => [i.id, i.name]));
  const resMap = new Map(
    researchers.map((r) => [
      r.id,
      { name: r.name, institution: r.institutionId ? (instMap.get(r.institutionId) ?? "") : "" },
    ]),
  );
  return rows.map((row) => {
    const rec = resMap.get(row.recipientId);
    return {
      id: row.id,
      recipientId: row.recipientId,
      recipientName: rec?.name ?? "Scholar",
      recipientInstitution: rec?.institution ?? "",
      requesterId: row.requesterId,
      requesterName: row.requesterName,
      requesterEmail: row.requesterEmail,
      requesterInstitution: row.requesterInstitution,
      topic: row.topic,
      collaborationType: row.collaborationType,
      message: row.message,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  });
}

router.get("/collaborations", requireUser, async (req, res): Promise<void> => {
  const userId = getAuth(req).userId!;
  const rows = await db
    .select()
    .from(collaborationRequestsTable)
    .where(
      or(
        eq(collaborationRequestsTable.recipientId, userId),
        eq(collaborationRequestsTable.requesterId, userId),
      ),
    )
    .orderBy(desc(collaborationRequestsTable.createdAt));

  const hydrated = await hydrateRequests(rows);
  res.json(
    ListCollaborationsResponse.parse({
      incoming: hydrated.filter((r) => r.recipientId === userId),
      outgoing: hydrated.filter((r) => r.requesterId === userId),
    }),
  );
});

router.post("/collaborations", requireUser, async (req, res): Promise<void> => {
  const parsed = CreateCollaborationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide a topic (min 5 characters) and a message (min 20 characters)." });
    return;
  }

  const userId = getAuth(req).userId!;
  const input = parsed.data;
  const topic = input.topic.trim();
  const message = input.message.trim();
  const contactEmail = input.contactEmail?.trim() || "";

  if (contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
    res.status(400).json({ error: "Please enter a valid contact email address." });
    return;
  }

  if (input.recipientId === userId) {
    res.status(400).json({ error: "You cannot send a collaboration request to yourself." });
    return;
  }

  const [recipient] = await db
    .select()
    .from(researchersTable)
    .where(eq(researchersTable.id, input.recipientId));
  if (!recipient) {
    res.status(404).json({ error: "Scholar not found." });
    return;
  }

  const [duplicate] = await db
    .select()
    .from(collaborationRequestsTable)
    .where(
      and(
        eq(collaborationRequestsTable.recipientId, input.recipientId),
        eq(collaborationRequestsTable.requesterId, userId),
        eq(collaborationRequestsTable.topic, topic),
        eq(collaborationRequestsTable.status, "pending"),
      ),
    );
  if (duplicate) {
    res.status(409).json({ error: "You already have a pending collaboration request with this scholar on that topic." });
    return;
  }

  const [requesterProfile, clerkUser] = await Promise.all([
    db.select().from(researchersTable).where(eq(researchersTable.id, userId)).then((r) => r[0]),
    clerkClient.users.getUser(userId),
  ]);

  let requesterInstitution = "";
  if (requesterProfile?.institutionId) {
    const [inst] = await db
      .select()
      .from(institutionsTable)
      .where(eq(institutionsTable.id, requesterProfile.institutionId));
    requesterInstitution = inst?.name ?? "";
  }

  const requesterName =
    requesterProfile?.name ||
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
    "AfriScholar member";
  const primaryEmail =
    clerkUser.emailAddresses.find((e) => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ||
    clerkUser.emailAddresses[0]?.emailAddress ||
    "";

  const id = randomUUID();
  const [inserted] = await db
    .insert(collaborationRequestsTable)
    .values({
      id,
      recipientId: input.recipientId,
      requesterId: userId,
      requesterName,
      requesterEmail: contactEmail || primaryEmail,
      requesterInstitution,
      topic,
      collaborationType: input.collaborationType,
      message,
      status: "pending",
    })
    .returning();

  const [hydrated] = await hydrateRequests([inserted]);
  res.status(201).json(CreateCollaborationResponse.parse(hydrated));
});

router.patch("/collaborations/:id", requireUser, async (req, res): Promise<void> => {
  const params = RespondCollaborationParams.safeParse(req.params);
  const body = RespondCollaborationBody.safeParse(req.body);
  if (!params.success || !body.success) {
    res.status(400).json({ error: "Invalid collaboration response." });
    return;
  }

  const userId = getAuth(req).userId!;
  const [existing] = await db
    .select()
    .from(collaborationRequestsTable)
    .where(eq(collaborationRequestsTable.id, params.data.id));
  if (!existing) {
    res.status(404).json({ error: "Collaboration request not found." });
    return;
  }
  if (existing.recipientId !== userId) {
    res.status(403).json({ error: "Only the recipient scholar can respond to this request." });
    return;
  }

  const [updated] = await db
    .update(collaborationRequestsTable)
    .set({ status: body.data.status })
    .where(eq(collaborationRequestsTable.id, params.data.id))
    .returning();

  const [hydrated] = await hydrateRequests([updated]);
  res.json(RespondCollaborationResponse.parse(hydrated));
});

export default router;

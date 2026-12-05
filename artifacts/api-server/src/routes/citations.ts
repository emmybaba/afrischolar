import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { randomUUID } from "node:crypto";
import { db, citationsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { RegisterCitationBody, RegisterCitationResponse, GetAdminResponse, ReviewCitationBody, ReviewCitationParams, ReviewCitationResponse } from "@workspace/api-zod";
import { requireUser, requireAdmin } from "../middlewares/access";
import { catalog } from "../lib/catalog";

const router: IRouter = Router();
router.post("/citations", requireUser, async (req,res): Promise<void> => {
  const parsed = RegisterCitationBody.safeParse(req.body);
  if (!parsed.success) {res.status(400).json({error:"Choose both works and provide at least 10 characters of citation evidence."}); return;}
  const input = parsed.data;
  if (input.citedWorkId===input.citingWorkId) {res.status(400).json({error:"A work cannot cite itself."}); return;}
  const data = await catalog();
  if (![input.citedWorkId,input.citingWorkId].every(id=>data.works.some(w=>w.id===id))) {
    res.status(400).json({error:"Both works must be registered first."}); return;
  }
  const [existing] = await db.select().from(citationsTable).where(and(eq(citationsTable.citedWorkId,input.citedWorkId),eq(citationsTable.citingWorkId,input.citingWorkId)));
  if (existing) {res.status(409).json({error:"This citation relationship has already been submitted."}); return;}
  const id=randomUUID();
  await db.insert(citationsTable).values({...input,id,submittedBy:getAuth(req).userId!});
  res.status(201).json(RegisterCitationResponse.parse((await catalog()).citations.find(c=>c.id===id)));
});
router.get("/admin", requireAdmin, async (_req,res): Promise<void> => {
  const data=await catalog();
  res.json(GetAdminResponse.parse({citations:data.citations,works:data.works,pendingCount:data.citations.filter(c=>c.status==="pending").length}));
});
router.patch("/admin/citations/:id", requireAdmin, async (req,res): Promise<void> => {
  const params=ReviewCitationParams.safeParse(req.params);
  const body=ReviewCitationBody.safeParse(req.body);
  if (!params.success || !body.success) {res.status(400).json({error:"Invalid review decision."}); return;}
  const [row]=await db.update(citationsTable).set({status:body.data.status,reviewedBy:getAuth(req).userId!}).where(eq(citationsTable.id,params.data.id)).returning();
  if (!row) {res.status(404).json({error:"Citation not found."}); return;}
  res.json(ReviewCitationResponse.parse((await catalog()).citations.find(c=>c.id===row.id)));
});
export default router;

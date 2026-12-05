import { Router, type IRouter } from "express";
import { getAuth, clerkClient } from "@clerk/express";
import { db, researchersTable, institutionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetProfileResponse, SaveProfileBody, SaveProfileResponse } from "@workspace/api-zod";
import { requireUser } from "../middlewares/access";

const router: IRouter = Router();
router.get("/profile", requireUser, async (req,res): Promise<void> => {
  const id = getAuth(req).userId!;
  const user = await clerkClient.users.getUser(id);
  const [row] = await db.select().from(researchersTable).where(eq(researchersTable.id,id));
  res.json(GetProfileResponse.parse({
    id,name:row?.name ?? ([user.firstName,user.lastName].filter(Boolean).join(" ") || "New researcher"),
    bio:row?.bio ?? "",institutionId:row?.institutionId ?? "",subjects:row?.subjects ?? [],orcid:row?.orcid ?? "",
    role:user.publicMetadata.role==="admin" ? "admin" : "researcher",
  }));
});
router.put("/profile", requireUser, async (req,res): Promise<void> => {
  const parsed = SaveProfileBody.safeParse(req.body);
  if (!parsed.success) {res.status(400).json({error:"Please provide a name and valid profile details."}); return;}
  const {institutionId,...input} = parsed.data;
  if (institutionId) {
    const [institution] = await db.select().from(institutionsTable).where(eq(institutionsTable.id,institutionId));
    if (!institution) {res.status(400).json({error:"Institution not found."}); return;}
  }
  if (input.orcid && !/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(input.orcid)) {
    res.status(400).json({error:"ORCID must use the format 0000-0000-0000-0000."}); return;
  }
  const id = getAuth(req).userId!;
  const record = {...input,id,institutionId:institutionId || null};
  await db.insert(researchersTable).values(record).onConflictDoUpdate({target:researchersTable.id,set:record});
  const user = await clerkClient.users.getUser(id);
  res.json(SaveProfileResponse.parse({...parsed.data,id,role:user.publicMetadata.role==="admin"?"admin":"researcher"}));
});
export default router;

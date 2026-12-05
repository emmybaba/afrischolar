import { Router, type IRouter } from "express";
import { getAuth } from "@clerk/express";
import { randomUUID } from "node:crypto";
import { db, worksTable, researchersTable, institutionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  ListWorksQueryParams, ListWorksResponse, RegisterWorkBody, RegisterWorkResponse,
  GetWorkParams, GetWorkResponse, ListInstitutionsResponse, ListResearchersResponse, GetInsightsResponse,
} from "@workspace/api-zod";
import { catalog, groupCounts } from "../lib/catalog";
import { requireUser } from "../middlewares/access";

const router: IRouter = Router();

router.get("/works", async (req,res): Promise<void> => {
  const parsed = ListWorksQueryParams.safeParse(req.query);
  if (!parsed.success) {res.status(400).json({error:"Invalid search filters."}); return;}
  const filters = parsed.data;
  const data = await catalog();
  let works = data.works.filter(w => {
    const text = `${w.title} ${w.abstract} ${w.author} ${w.institution} ${w.subjects.join(" ")}`.toLowerCase();
    return (!filters.q || filters.q.toLowerCase().trim().split(/\s+/).every(word=>text.includes(word)))
      && (!filters.type || filters.type === "all" || w.type === filters.type)
      && (!filters.subject || w.subjects.some(s=>s.toLowerCase() === filters.subject!.toLowerCase()))
      && (!filters.institutionId || w.institutionId === filters.institutionId)
      && (!filters.researcherId || w.researcherId === filters.researcherId)
      && (!filters.country || w.country === filters.country);
  });
  works = works.sort((a,b)=>
    filters.sort === "citations" || filters.sort === "cited" ? b.citationCount-a.citationCount :
    filters.sort === "title" ? a.title.localeCompare(b.title) : b.year-a.year);
  res.json(ListWorksResponse.parse(works));
});

router.get("/works/:id", async (req,res): Promise<void> => {
  const parsed = GetWorkParams.safeParse(req.params);
  if (!parsed.success) {res.status(400).json({error:"Invalid work identifier."}); return;}
  const data = await catalog();
  const work = data.works.find(w=>w.id===parsed.data.id);
  if (!work) {res.status(404).json({error:"Research record not found."}); return;}
  const citations = data.citations.filter(c=>c.citedWorkId===work.id);
  res.json(GetWorkResponse.parse({
    work,citations,
    citingWorks:data.works.filter(w=>citations.some(c=>c.citingWorkId===w.id && c.status === "verified")),
    relatedWorks:data.works.filter(w=>w.id!==work.id && (w.institutionId===work.institutionId || w.subjects.some(s=>work.subjects.includes(s)))),
  }));
});

router.post("/works", requireUser, async (req,res): Promise<void> => {
  const parsed = RegisterWorkBody.safeParse(req.body);
  if (!parsed.success) {res.status(400).json({error:parsed.error.issues.map(i=>i.message).join(" ")}); return;}
  const input = parsed.data;
  if (!input.title.trim() || !input.author.trim() || !input.subjects.some(s=>s.trim())) {
    res.status(400).json({error:"Title, author and at least one subject are required."}); return;
  }
  if (input.repositoryUrl) {
    try {if (!["https:","http:"].includes(new URL(input.repositoryUrl).protocol)) throw new Error();}
    catch {res.status(400).json({error:"Repository URL must be a valid http or https address."}); return;}
  }
  const [institution] = await db.select().from(institutionsTable).where(eq(institutionsTable.id,input.institutionId));
  if (!institution) {res.status(400).json({error:"Choose an existing institution."}); return;}
  const userId = getAuth(req).userId!;
  await db.insert(researchersTable).values({id:userId,name:input.author,institutionId:input.institutionId}).onConflictDoNothing();
  const id = randomUUID();
  await db.insert(worksTable).values({...input,id,researcherId:userId,subjects:input.subjects.map(s=>s.trim()).filter(Boolean)});
  const data = await catalog();
  res.status(201).json(RegisterWorkResponse.parse(data.works.find(w=>w.id===id)));
});

router.get("/institutions", async (_req,res): Promise<void> => {
  res.json(ListInstitutionsResponse.parse((await catalog()).institutions));
});
router.get("/researchers", async (_req,res): Promise<void> => {
  res.json(ListResearchersResponse.parse((await catalog()).researchers));
});
router.get("/insights", async (_req,res): Promise<void> => {
  const data = await catalog();
  res.json(GetInsightsResponse.parse({
    works:data.works.length, theses:data.works.filter(w=>w.type==="thesis").length,
    journals:data.works.filter(w=>w.type==="journal").length,
    researchers:data.researchers.length, institutions:data.institutions.length,
    citations:data.citations.filter(c=>c.status==="verified").length,
    countries:new Set(data.institutions.map(i=>i.country)).size,
    subjects:groupCounts(data.works.flatMap(w=>w.subjects)),
    years:groupCounts(data.works.map(w=>String(w.year))).sort((a,b)=>a.label.localeCompare(b.label)),
    countryCounts:groupCounts(data.works.map(w=>w.country)),
    demo:data.works.some(w=>w.demo),
  }));
});
export default router;

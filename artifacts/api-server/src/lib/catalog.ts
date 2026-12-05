import { db, worksTable, institutionsTable, researchersTable, citationsTable } from "@workspace/db";

export async function catalog() {
  const [works, institutions, researchers, citations] = await Promise.all([
    db.select().from(worksTable),
    db.select().from(institutionsTable),
    db.select().from(researchersTable),
    db.select().from(citationsTable),
  ]);
  const enrichedWorks = works.map(work => {
    const institution = institutions.find(i => i.id === work.institutionId)!;
    return {...work,institution:institution.name,country:institution.country,citationCount:citations.filter(c => c.citedWorkId === work.id && c.status === "verified").length};
  });
  return {
    works: enrichedWorks,
    institutions: institutions.map(i => ({...i,workCount: works.filter(w => w.institutionId === i.id).length})),
    researchers: researchers.map(r => ({...r,institutionId:r.institutionId ?? "",institution: institutions.find(i => i.id === r.institutionId)?.name ?? "Independent researcher",workCount: works.filter(w => w.researcherId === r.id).length})),
    citations: citations.map(c => ({...c,citingTitle:works.find(w => w.id === c.citingWorkId)!.title,citedTitle:works.find(w => w.id === c.citedWorkId)!.title})),
  };
}

export function groupCounts(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value,(counts.get(value) ?? 0)+1);
  return [...counts].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count);
}

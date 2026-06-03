import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";
import { parse } from "csv-parse/sync";

const SUPABASE_URL = "https://jdjndhfofgmrtlatlsog.supabase.co";
const SUPABASE_SERVICE_KEY = process.argv[2];

if (!SUPABASE_SERVICE_KEY) {
  console.error("Usage: node scripts/import-airtable.mjs <service_role_key>");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

function slug(name) {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

const csv = readFileSync("C:/Users/singh/Downloads/Grid view.csv", "utf-8").replace(/^﻿/, "");
const rows = parse(csv, { columns: true, skip_empty_lines: true });

// Ensure dummy recruiter exists
let { data: recruiter } = await supabase.from("profiles").select("id").eq("email", "recruiter.dummy@hireflow.dev").maybeSingle();
if (!recruiter) {
  console.error("Dummy recruiter not found. Run the dummy data SQL first.");
  process.exit(1);
}
const recruiterId = recruiter.id;
console.log("Recruiter ID:", recruiterId);

// Collect unique companies
const companyNames = [...new Set(rows.map((r) => r["Company"].trim()).filter(Boolean))];
console.log(`Inserting ${companyNames.length} companies…`);

const slugMap = {};
const seenSlugs = new Set();
for (const name of companyNames) {
  let s = slug(name);
  let i = 2;
  while (seenSlugs.has(s)) s = `${slug(name)}-${i++}`;
  seenSlugs.add(s);
  slugMap[name] = s;
}

// Insert companies in batches
const companyRows = companyNames.map((name) => ({ owner_id: recruiterId, name, slug: slugMap[name] }));
for (let i = 0; i < companyRows.length; i += 50) {
  const { error } = await supabase.from("companies").upsert(companyRows.slice(i, i + 50), { onConflict: "slug", ignoreDuplicates: true });
  if (error) console.warn("Company batch error:", error.message);
}

// Fetch company id map
const { data: companies } = await supabase.from("companies").select("id, slug");
const companyIdMap = Object.fromEntries((companies ?? []).map((c) => [c.slug, c.id]));

// Build job rows
const jobRows = [];
for (const r of rows) {
  const title = r["Position Title"]?.trim();
  const company = r["Company"]?.trim();
  if (!title || !company) continue;

  const companyId = companyIdMap[slugMap[company]];
  if (!companyId) continue;

  const location = r["Location"]?.trim().replace(/\n/g, ", ").slice(0, 200) || null;
  const workModel = r["Work Model"]?.trim() || null;
  const salary = r["Salary"]?.trim() || null;
  const industry = r["Company Industry"]?.trim() || "";
  const qualifications = r["Qualifications"]?.trim() || "";
  const applyUrl = r["Apply"]?.trim() || "";

  const descParts = [];
  if (industry) descParts.push(`Industry: ${industry}`);
  if (qualifications) descParts.push(qualifications);
  if (applyUrl) descParts.push(`Apply: ${applyUrl}`);

  jobRows.push({
    company_id: companyId,
    created_by: recruiterId,
    title,
    description: descParts.join("\n\n"),
    location,
    employment_type: workModel,
    salary_range: salary,
    status: "open",
  });
}

console.log(`Inserting ${jobRows.length} jobs…`);
let inserted = 0;
for (let i = 0; i < jobRows.length; i += 50) {
  const { error } = await supabase.from("jobs").insert(jobRows.slice(i, i + 50));
  if (error) console.warn(`Batch ${i}-${i + 50} error:`, error.message);
  else inserted += Math.min(50, jobRows.length - i);
  process.stdout.write(`\r${inserted}/${jobRows.length}`);
}
console.log("\nDone!");

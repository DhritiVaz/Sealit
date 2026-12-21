import { NextRequest, NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  extractGitHubUsername,
  fetchGitHubUser,
  fetchGitHubRepos,
  buildRepoSummary,
  inferProfileFromRepos,
} from "@/lib/github";
import { extractProfileFromLinks } from "@/lib/project-analysis";
import { getUserFromRequest } from "@/lib/api-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Blocks SSRF against loopback/private/link-local/metadata addresses.
function isPrivateAddress(address: string): boolean {
  const kind = isIP(address);
  if (kind === 4) {
    const [a, b] = address.split(".").map(Number);
    return (
      a === 127 ||
      a === 10 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168)
    );
  }
  if (kind === 6) {
    const lower = address.toLowerCase();
    return lower === "::1" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd");
  }
  return true; // unresolvable / not an IP — treat as unsafe
}

async function isSafeUrl(url: string): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;

  try {
    const { address } = await lookup(parsed.hostname);
    return !isPrivateAddress(address);
  } catch {
    return false;
  }
}

async function fetchPageText(url: string): Promise<string> {
  try {
    if (!(await isSafeUrl(url))) return "";
    const res = await fetch(url, {
      headers: { "User-Agent": "SealIt/1.0" },
      signal: AbortSignal.timeout(8000),
      redirect: "manual",
    });
    if (!res.ok) return "";
    const html = await res.text();
    return html
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 5000);
  } catch {
    return "";
  }
}

export async function POST(req: NextRequest) {
  const user = await getUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { links } = (await req.json()) as { links: string[] };
  if (!links || links.length === 0) {
    return NextResponse.json({ error: "links required" }, { status: 400 });
  }

  const validLinks = links.map((l) => l.trim()).filter(Boolean);

  let github_username: string | null = null;
  let linkedin_url: string | null = null;
  let portfolio_url: string | null = null;

  for (const link of validLinks) {
    const username = extractGitHubUsername(link);
    if (username && !github_username) {
      github_username = username;
      continue;
    }
    if (link.includes("linkedin.com") && !linkedin_url) {
      linkedin_url = link;
      continue;
    }
    if (!portfolio_url && !link.includes("github.com") && !link.includes("linkedin.com")) {
      portfolio_url = link;
    }
  }

  const [githubUser, repos, portfolioText] = await Promise.all([
    github_username ? fetchGitHubUser(github_username) : Promise.resolve(null),
    github_username ? fetchGitHubRepos(github_username) : Promise.resolve([]),
    portfolio_url ? fetchPageText(portfolio_url) : Promise.resolve(""),
  ]);

  const repoSummary = repos.length > 0 ? buildRepoSummary(repos) : "";

  const extracted = await extractProfileFromLinks(validLinks, repoSummary, portfolioText);
  let stack = extracted.stack;
  let domains = extracted.domains;
  const { certifications, experience, education } = extracted;

  // Fallback: infer from GitHub repo data when Gemini returns empty
  if (repos.length > 0 && (stack.length === 0 || domains.length === 0)) {
    const inferred = inferProfileFromRepos(repos);
    if (stack.length === 0) stack = inferred.stack;
    if (domains.length === 0) domains = inferred.domains;
  }

  return NextResponse.json({
    stack,
    domains,
    github_username,
    display_name: githubUser?.name ?? null,
    bio: githubUser?.bio ?? null,
    location: githubUser?.location ?? null,
    avatar_url: githubUser?.avatar_url ?? null,
    website: githubUser?.blog ?? null,
    linkedin_url,
    portfolio_url,
    links: validLinks,
    certifications,
    experience,
    education,
  });
}

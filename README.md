<div align="center">

<img src="public/bo-mascot.png" alt="Bo, the Sealit mascot" width="110" />

# Sealit

**Build things that need to exist.**

Sealit scrapes real, unsolved problems from Reddit and Hacker News, turns them into build-ready
briefs with Gemini, and serves a feed matched to your stack, so you always know what to build next.

<br />

<img alt="Next.js" src="https://img.shields.io/badge/Next.js_14-000000?style=for-the-badge&logo=next.js&logoColor=white">
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white">
<img alt="Supabase" src="https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white">
<img alt="Gemini" src="https://img.shields.io/badge/Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white">
<img alt="Tailwind CSS" src="https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white">
<img alt="Vercel" src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white">

<br />
<br />

[Features](#features) &nbsp;|&nbsp; [How it works](#how-it-works) &nbsp;|&nbsp; [Quick start](#quick-start) &nbsp;|&nbsp; [Configuration](#configuration) &nbsp;|&nbsp; [Deploying](#deploying-to-vercel) &nbsp;|&nbsp; [Project structure](#project-structure)

<br />

<img src="docs/screenshots/feed.png" alt="The Sealit feed" width="92%" />

</div>

<br />

## Features

<table>
<tr>
<td width="50%" valign="top">

### A feed that knows your stack
Problem cards are ranked and tagged for your stack, sourced live from Reddit and Hacker News, with
search, domain filters and grid or list views.

</td>
<td width="50%" valign="top">

### AI that does the reading
Gemini turns a raw post into a headline, context, difficulty, time estimate and an honest
"does a solution already exist?" score. Solved problems are filtered out automatically.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Build ideas on demand
Open any problem and Gemini proposes three concrete, weekend-sized projects that name your actual
stack.

</td>
<td width="50%" valign="top">

### Onboarding from links
Paste your GitHub, LinkedIn or portfolio URL, or connect GitHub, and Gemini extracts your stack,
domains, experience and certifications.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Project analytics
Synced GitHub repos get a completeness score, competitor comparison and gap analysis at
`/project/[owner]/[repo]`.

</td>
<td width="50%" valign="top">

### Saved problems and a build tracker
Bookmark problems and move them from idea to MVP to shipped, with fresh Reddit and Hacker News
mentions pulled in as you build.

</td>
</tr>
</table>

**Also included:** email and Google/GitHub sign-in, onboarding gating, light and dark themes, a
mobile layout with a bottom tab bar, and automatic sign-out after 30 minutes idle or when the site
has been closed.

## Screenshots

<table>
<tr>
<td align="center" width="50%"><img src="docs/screenshots/landing.png" alt="Landing page" /><br /><sub><b>Landing</b></sub></td>
<td align="center" width="50%"><img src="docs/screenshots/onboarding.png" alt="Onboarding" /><br /><sub><b>Onboarding</b></sub></td>
</tr>
<tr>
<td align="center" width="50%"><img src="docs/screenshots/problem-detail.png" alt="Problem detail with Gemini build ideas" /><br /><sub><b>Problem detail and build ideas</b></sub></td>
<td align="center" width="50%"><img src="docs/screenshots/building.png" alt="Building tracker" /><br /><sub><b>Building tracker</b></sub></td>
</tr>
<tr>
<td align="center" colspan="2"><img src="docs/screenshots/project-analytics.png" alt="GitHub project analytics" width="75%" /><br /><sub><b>Project analytics</b></sub></td>
</tr>
</table>

## How it works

```mermaid
flowchart LR
    A[Reddit and<br/>Hacker News] --> B[Scraper<br/>Axios + Cheerio]
    B --> C{Gemini}
    C -->|structure the post<br/>score existing solutions| D[Filter<br/>drop score 7 or higher]
    D --> E[(Supabase<br/>deduped by URL)]
    E --> F[Your feed]
    G[Your profile<br/>and stack] --> F
    F --> H[Build ideas,<br/>saved, tracker]
```

1. **Scrape.** r/SomebodyMakeThis, r/startups, r/entrepreneur, r/nocode, r/SideProject, r/webdev and
   targeted Ask HN queries.
2. **Structure.** Each post goes to Gemini, which returns a problem card and a solution-exists score.
3. **Filter.** Anything with a solid, widely adopted solution already (score 7 or higher) is dropped.
4. **Store.** New problems are saved to Supabase and deduplicated by source URL.
5. **Serve.** The feed polls every 15 seconds and shows a toast when something new lands.

The scraper runs once a day through Vercel Cron, or on demand from the **Scrape** button in the feed.
If the Gemini spending cap is hit mid-run, the pipeline stops cleanly and reports it instead of
silently dropping posts.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | [Next.js 14](https://nextjs.org/) (App Router), React 18, TypeScript |
| Styling | Tailwind CSS with CSS-variable theming, Framer Motion |
| Database and auth | [Supabase](https://supabase.com/) (Postgres, Row Level Security, Auth) |
| AI | [Gemini API](https://ai.google.dev/) for post structuring, build ideas, and profile and project analysis |
| Scraping | Axios and Cheerio (Reddit, Hacker News Algolia and Firebase APIs) |
| Scheduling | Vercel Cron |
| Hosting | Vercel |

## Quick start

**Prerequisites:** Node.js 18 or newer, a [Supabase](https://supabase.com/) project, and a
[Gemini API key](https://aistudio.google.com/apikey).

```bash
git clone <your-repo-url>
cd sealit-app
npm install
cp .env.example .env.local     # then fill in the values below
```

1. Open the Supabase SQL editor and run [`supabase/schema.sql`](supabase/schema.sql). It is
   idempotent, so it is safe to re-run whenever the schema changes.
2. *(Optional)* Enable Google and GitHub under **Authentication, Providers** for OAuth sign-in.
3. Start the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), sign up, and click **Scrape** in the feed to
pull in your first problems.

## Configuration

<details open>
<summary><b>Environment variables</b></summary>

<br />

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | Yes | Powers structuring, build suggestions and project analysis |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Used by the scraper and all signed-in writes (save, build, profile, GitHub sync). Row Level Security rejects these writes on the anon key alone. Find it under Supabase, Settings, API |
| `CRON_SECRET` | Yes, in production | Protects `/api/cron/scrape`. The route returns 401 outside development when this is unset |
| `GEMINI_MODEL` | No | Overrides the default model (`gemini-2.5-flash-lite`) |
| `GITHUB_TOKEN` | No | Raises the GitHub API limit from 60 to 5000 requests per hour |

Supabase is required. Without it the middleware redirects every app route to `/login`.

</details>

<details>
<summary><b>API routes</b></summary>

<br />

| Route | Method | Description |
|---|---|---|
| `/api/problems` | GET | List recent problems |
| `/api/problems/[id]` | GET | Single problem |
| `/api/suggest` | POST | Gemini build ideas for the user's stack |
| `/api/scrape` | POST | Manual scrape trigger |
| `/api/cron/scrape` | GET | Scheduled scrape (Vercel Cron, daily) |
| `/api/stats` | GET | Live builder counter stats |
| `/api/building-activity/[id]` | GET | Related posts and issues for a problem you are building |
| `/api/profile/analyze-links` | POST | Extract stack, domains and profile from onboarding links |
| `/api/user/profile` | GET, PUT | Onboarding profile |
| `/api/user/saved` | GET, POST, DELETE | Saved problems |
| `/api/user/building` | GET, POST, PATCH | Building tracker |
| `/api/user/projects` | GET, POST | Sync and list GitHub repos |
| `/api/project/[owner]/[repo]` | GET, POST | Read or run AI analysis for a synced repo |
| `/api/setup-status` | GET | Reports which env vars are configured |

</details>

## Deploying to Vercel

1. Import the repository into Vercel.
2. Add the environment variables above under **Settings, Environment Variables**.
3. Run `supabase/schema.sql` in your Supabase project.
4. In Supabase, under **Authentication, URL Configuration**, set the Site URL and redirect URLs to
   your Vercel domain so Google and GitHub sign-in return to the right place.

> [!NOTE]
> `vercel.json` schedules the scraper daily at 06:00 UTC (`0 6 * * *`), which works on the Hobby
> plan. Hobby rejects any cron that runs more than once a day. On Pro you can tighten it, for
> example to `*/30 * * * *`. The **Scrape** button always works on demand.

## Project structure

```text
src/
  app/
    (auth)/            login, signup, forgot-password
    (app)/             feed, saved, building, profile, problem/[id], project/[owner]/[repo]
    onboarding/        link-based or manual profile setup
    auth/callback/     OAuth and email-confirmation callback
    api/               route handlers listed above
  components/          feed cards, app shell, auth screens, Bo mascot, session guard
  lib/                 auth, Supabase clients, Gemini, scraper, pipeline, project analysis
  middleware.ts        session refresh and auth and onboarding route guards
supabase/
  schema.sql           tables, RLS policies and the get_random_problems() function
docs/
  screenshots/         images used in this README
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm start` | Serve the production build |
| `npm run lint` | Run ESLint |

<div align="center">
<br />
<sub>Built by <a href="https://github.com/DhritiVaz">Dhriti Vaz</a>. Reddit, Hacker News, Gemini, Supabase.</sub>
</div>

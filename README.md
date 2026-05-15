# Sleepy Planet · 1× Moms Session 1 — Private Library

A private, searchable resource hub for Caroline's Sleepy Planet Parenting moms group. Replaces the existing Drive dump with a navigable, brand-matched mini-site.

---

## What's in this folder

```
site/
├── index.html              ← home page (hero + search + 4 pillar cards)
├── sleep.html              ← Sleep pillar — Dream Lab videos
├── eat.html                ← Eat pillar — Colic Survival Guide
├── play.html               ← Play pillar — language milestones + class videos
├── couples.html            ← Couples pillar — Mad at Dad
├── api/
│   └── search.js           ← Vercel serverless function — AI search via Groq
├── assets/
│   ├── css/styles.css      ← brand-matched styling
│   ├── js/main.js          ← search + card rendering
│   ├── js/fuse.min.js      ← local fuzzy-search fallback (don't touch)
│   ├── data/resources.js   ← the one file you'll ever need to edit (the live data)
│   ├── data/resources.json ← unused reference copy of the same data (safe to ignore)
│   ├── pdfs/               ← the 4 bundled PDFs (~143 MB)
│   └── favicon.svg
└── README.md               ← this file
```

Everything is static. No server, no database, no build step. Drag the `site/` folder into Vercel or Netlify and you're live.

---

## How to deploy (3 minutes)

**Vercel (easiest):**
1. Go to [vercel.com/new](https://vercel.com/new) and sign in.
2. Drag the `site/` folder onto the page (the "Deploy your project" drop zone).
3. Vercel will give you a URL like `sleepy-planet-1x-moms.vercel.app`.

That's it. Caroline shares the URL with the group. You can later attach a custom domain (e.g. `library.sleepyplanet.com`) from Vercel's project settings.

**Netlify alternative:** Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drop the folder. Same result.

**Password protection:** if Caroline wants to gate the site behind a password, Vercel offers this on paid plans, or you can use Cloudflare Access for free. For a 10-person group, a hard-to-guess URL is probably fine.

---

## The one file you'll ever edit: `assets/data/resources.js`

Everything on the site is driven by this file. It's almost pure JSON — just with `window.SP_DATA = ` at the top and a `;` at the bottom so the browser can load it directly from disk (no server required). The site rebuilds itself from it on every page load.

> Note: `assets/data/resources.json` also exists as a clean-JSON reference copy of the same data, but the site doesn't read from it. Edit the `.js` file.

### Two things to fix right now

**1. The Drive folder URL** (the most important fix)

Open `assets/data/resources.js`. Near the top:

```json
"driveFolderUrl": "REPLACE_WITH_DRIVE_FOLDER_SHARE_URL",
```

Replace that string with the actual Sharing URL of the Drive folder. Right-click the top-level "Sleepy Planet Parenting 1× Moms - SESSION 1" folder in Drive → "Share" → "Copy link" — paste it in.

Until this is filled in, the 14 videos won't have anywhere to go (they'll fail to open). Once it's set, every video card links to that folder, and the "Open the source folder →" link on the About section also works.

**2. The 3 unlabeled class videos** (`IMG_4414`, `IMG_4416`)

The Drive folder has three raw phone-recorded videos under `Development + play / Videos from class` with filenames like `IMG_4414 6.MOV`. They're flagged on the site with a dashed border and "needs title" tag because nobody who arrives at the library will know what's in them.

For each, ask Caroline:
- What was the class topic / what's in the video?
- A title (e.g. "Tummy time demo from class 2")
- A 1–2 sentence description

Then in `resources.js`, find the three entries with `"id": "play-class-video-1"` (and -2, -3) and update:
- `title` — replace `"Class recording #1"` with the real title
- `description` — replace the placeholder
- Remove `"needsContext": true,`
- Add real `tags` so they show up in search

---

## Adding new resources (Session 2 and beyond)

To add a new video or PDF, copy one of the existing entries in `resources.js` and edit the fields:

```json
{
  "id": "sleep-09b-something-new",
  "pillar": "sleep",                          ← sleep | feeding | play | couple
  "track": "Dream Lab · main series",
  "order": 9,
  "type": "video",                            ← video | pdf
  "title": "Your title here",
  "description": "1–3 sentences explaining what it is and when to use it.",
  "ageRange": "3–8 months",
  "url": "DRIVE_PLACEHOLDER",                 ← keep for videos; for PDFs use a real path
  "tags": ["a list", "of ~10–15", "search-friendly", "phrases moms might type"]
}
```

**For PDFs:** drop the new PDF into `assets/pdfs/`, then set `"url": "assets/pdfs/your-file.pdf"`.

**For videos:** leave `"url": "DRIVE_PLACEHOLDER"`. The site will auto-route to the Drive folder URL from the top of the file. (When you have per-file Drive share links, you can swap them in here for more direct navigation.)

**Tags are everything.** A mom at 2am searches in *her* language, not the resource's. For a sleep video about night wakings, useful tags aren't just `night wakings` — also `2am`, `3am`, `keeps waking up`, `middle of the night`, `multiple wake ups`, `why is baby waking so much`. The richer the tags, the better the search.

After editing, redeploy by drag-and-drop again. Or, if you connect Vercel to a GitHub repo, just push.

---

## How search works

The library has **two-tier search** that automatically picks the best one available:

**Tier 1: AI-powered search** (Groq · free tier)
When the site is deployed and Groq is configured, the search uses an LLM (Llama 3.3 70B via Groq's free tier) to truly *understand* what the mom is asking. Emotional, vague, or oddly phrased queries get correctly interpreted:
- "I'm losing my mind, baby won't go back down" → night wakings + crying resources
- "everything hurts" → reflux + crying + couple-relationship resources
- "he's not pulling his weight" → Mad at Dad

A small "AI search" badge appears below the search box when this mode is active. Each result shows a one-sentence "why this matches" reason written by the AI.

**Tier 2: Local fuzzy fallback** (Fuse.js)
When the site is opened directly from disk (`file://`) or if Groq is unreachable, it falls back to client-side fuzzy keyword search against title + tags + descriptions. Less smart, but still good for direct queries like "colic", "naps", "tongue tie".

Both modes always search the **whole library** from any page.

### Enable AI search (5 min, free)

1. Go to [console.groq.com](https://console.groq.com) and sign in (no credit card required).
2. Click **API Keys** → **Create API Key**. Copy the key (starts with `gsk_...`).
3. In your Vercel project: **Settings → Environment Variables**. Add:
   - Name: `GROQ_API_KEY`
   - Value: paste the key
   - Apply to: Production, Preview, Development
4. Click **Redeploy** on your latest deployment in Vercel.

Once deployed, open the live site and search "I'm losing my mind." If the AI badge appears below the search box, you're in. If not, check the function logs in Vercel.

> **Cost:** Groq's free tier serves Llama 3.3 70B with very generous daily limits. For a 10-mom group doing a few dozen searches per day, you'll never hit them. No card on file.

> **Privacy:** Queries go to Groq via the serverless function. Anthropic / OpenAI / Sleepy Planet never see them. The Groq API key stays server-side; the moms never see it.

### If a search starts missing what moms expect

For the AI tier: usually the resource description / tags don't include the concept the mom is searching for. Add more synonym-rich tags to the resource in `resources.js`.

For the Fuse fallback: same fix — richer tags help both engines.

---

## Known gaps & future ideas

**Right now:**
- 3 class videos need titles + descriptions from Caroline (see above)
- Drive folder URL needs to be filled in
- Per-video Drive share links would beat the folder-level link (one extra tap saved per resource)

**Easy improvements later:**
- Add Session 2 content as it arrives (just edit the JSON)
- Add a "recently added" row on the home page when new resources land
- Swap Drive links for Vimeo embeds for true in-page playback (uploads ~1 GB; private-link Vimeo is free)
- Add a feedback form for moms to suggest tags ("I searched X and couldn't find Y")
- Connect to a custom domain like `library.sleepyplanet.com`

**Brand-level:**
- The current site reads as "private library inside Sleepy Planet's brand world." If Sleepy Planet ever wants to offer this kind of cohort portal as an actual product, the same template can be re-skinned per group with minimal changes.

---

## Credits

Built for Caroline's 1× Moms Session 1 cohort. Resources © their respective authors:
- Dream Lab videos & "Mad at Dad" compilation: Jill Spivack, LCSW and Jen Waldburger, MSW — Sleepy Planet Parenting
- "Your Colic Survival Guide": Sam Watts — The Colic Mama (2025)
- "Learning to Talk": Debbie Fei — Parents Magazine (2005)
- "The Language Explosion": Geoffrey Cowley — Newsweek
- "Mad at Dad" article: Martha Brockenbrough — Parenting Magazine (2009)

This library is not a Sleepy Planet Parenting product page — visit [sleepyplanet.com](https://www.sleepyplanet.com) for that.

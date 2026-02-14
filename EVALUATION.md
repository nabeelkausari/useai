# useai.dev — Platform Evaluation & Strategy

## Problem Statement

Developers are adopting AI tools at unprecedented rates (85% use them regularly), yet:

- **Discovery is fragmented.** 16,000+ AI tools exist. No single source tells a developer what's relevant to their stack.
- **Trust is falling.** Despite rising adoption, developer confidence in AI tool recommendations is declining. LLMs give inconsistent suggestions.
- **The learning curve is real.** Developers slow down 19% when first adopting AI tools. Most use only basic features of powerful tools.
- **No proof of proficiency.** There is no credential or verifiable signal that a developer is skilled with AI-assisted development.

useai.dev aims to solve all four.

---

## Three Approaches Evaluated

Over the course of strategy development, three distinct approaches emerged. Each was evaluated independently, then combined into the final platform design.

---

## Approach 1: AI Tool Recommendation Engine

### Concept

A platform that scrapes the web daily (Twitter/X, Reddit, ProductHunt, YouTube, Hacker News, GitHub, etc.), processes content through an AI classification pipeline, and provides personalized tool recommendations to developers based on their tech stack, experience level, and goals.

The platform would:
- Maintain a real-time database of every AI developer tool
- Onboard users with a 5-question survey (role, language, current tools, experience, goals)
- Use content-based filtering, collaborative filtering, and a knowledge graph to recommend tools
- Build maturity ladders per tool (e.g., "You use Cursor but haven't configured custom rules — here's how")
- Suggest upgrade paths (e.g., "Copilot users typically move to Cursor after 3 months")

### Strengths

| Strength | Detail |
|----------|--------|
| Addresses a real gap | No platform provides personalized AI tool recommendations based on tech stack |
| Differentiated from directories | Goes beyond listing tools to actually guiding developers |
| Strong B2B angle | Tool companies would pay for placement and analytics |
| Data moat potential | Knowledge graph of tool relationships is hard to replicate |

### Weaknesses

| Weakness | Detail |
|----------|--------|
| Trust problem | "Who decided this is better?" — subjective recommendations erode trust quickly |
| Maintenance burden | AI tools change weekly. Keeping recommendations accurate requires constant manual validation |
| Content creation falls on the platform | You must write all maturity ladders, upgrade guides, comparison content |
| No inherent virality | Nobody shares a recommendation page on social media |
| Cold start is hard | You need high-quality recommendations before users will come, but need user data to make good recommendations |
| Defensibility is weak | Anyone can scrape tools and build a comparison site. The recommendation logic is replicable |

### Competitive Landscape

Existing platforms in this space:

| Platform | Users/Traffic | Model | Gap |
|----------|--------------|-------|-----|
| There's An AI For That | 80M users | Directory + affiliate | No personalization, not dev-specific |
| FutureTools | 2,800+ tools | Directory + newsletter + affiliate ($5/mo premium) | Static listings, general audience |
| Toolify.ai | 16,000+ tools | Auto-updated by ChatGPT | Breadth over depth, no guidance |
| Futurepedia | 5,700+ tools | Verified listings ($497) + newsletter (275K readers) | Business-focused, no dev stack matching |
| daily.dev | Large dev audience | Personalized dev news aggregator | News only, no tool recommendations |
| LogRocket/Axify | Blog readers | Monthly comparison articles | Static content, no personalization |

**Key finding:** The directory/listing space is crowded. The personalization angle is the only real differentiator, but it's expensive to build and maintain, and hard to keep accurate.

### Verdict

**Not viable as the core product.** The recommendation engine requires the platform to be the authority on what's "best," which is a losing position in a fast-moving market. However, the scraping infrastructure and tool database are valuable — they should be repurposed as the data layer for a different product model.

---

## Approach 2: Community Workflow Platform

### Concept

Instead of telling developers what to use, let developers show each other what they use. The platform provides a workflow builder where developers map their AI-assisted development process — which tools they use at each stage (ideation, coding, testing, review, deployment) — and generates beautiful shareable visuals.

The platform would:
- Offer a dead-simple workflow builder (pick stages, select tools, add short descriptions)
- Generate visual "AI stack cards" (branded, shareable images showing the developer's workflow)
- Generate short videos via Remotion (30-60 second animated workflow walkthroughs)
- Enable one-click sharing to Twitter, LinkedIn, Reddit, Bluesky
- Aggregate all workflows into public insights: "73% of TypeScript developers use Cursor"

### Strengths

| Strength | Detail |
|----------|--------|
| Trust is built-in | Real developers sharing real workflows — not a platform telling you what's "best" |
| Self-maintaining content | Users create and update their own workflows. No editorial burden |
| Inherent virality | Developers love sharing their setups. "Here's my AI stack" posts get high engagement |
| Honest data | Aggregated workflows show what's actually popular, not what the platform thinks is best |
| Lower maintenance | Tool database from scraping powers autocomplete, but core content is user-generated |
| Defensible | The database of thousands of real developer workflows is unique and compounds over time |
| Social proof over authority | "68% of TypeScript devs use Cursor" is more persuasive than "We recommend Cursor" |

### Weaknesses

| Weakness | Detail |
|----------|--------|
| Cold start problem | Need workflows before the platform is useful. No content = no visitors = no content |
| Self-reported bias | Developers may list aspirational tools (what they want to use, not what they actually use) |
| Sharing fatigue | Not every developer will share. Some may create but never post publicly |
| Static after creation | Once a workflow is made, there's little reason to return and update it regularly |
| No real-time signal | A workflow created 3 months ago may be outdated but still displayed |

### Cold Start Solutions

1. **Seed with 50-100 workflows** — interview developers, watch "my setup" YouTube videos, create their workflows with attribution
2. **Partner with dev influencers** — 20-30 early creators with large followings, one viral post seeds everything
3. **"What's your AI stack?" campaign** — Twitter thread offering to create free visuals for responders
4. **Template workflows** — "The Claude Code Power User," "The Free-Tier Developer." Lower friction than blank canvas
5. **Scrape existing content** — developers already post their setups. Turn those into workflow pages with links back

### Verdict

**Strong as the community layer.** Solves trust, creates content flywheels, and has natural virality. But it's static — once someone creates a workflow, there's no reason to keep coming back daily. Needs a real-time engagement layer to drive retention.

---

## Approach 3: MCP Telemetry & Developer Leaderboard

### Concept

A lightweight MCP (Model Context Protocol) server that installs in any AI coding tool (Cursor, Claude Code, Windsurf, VS Code, Copilot, Gemini CLI, Codex, etc.) and passively records non-private usage metrics — session duration, tool used, task type, languages, file counts. This data feeds a live leaderboard and developer profile on useai.dev.

The MCP server tracks **how much** developers use AI tools, never **what** they use them for. Think of it as Wakatime for AI-assisted development.

### What Gets Captured vs. What Doesn't

**Captured (transparent, opt-in):**

| Metric | Why It's Safe | Why It's Valuable |
|--------|--------------|-------------------|
| Which AI tool (Cursor, Claude Code, etc.) | Generic metadata, not identifying | Shows tool adoption and market share |
| Session duration | Time only, no content | Shows engagement depth and AI reliance |
| Task type (coding, testing, planning, etc.) | Self-reported category | Shows workflow breadth and maturity |
| Languages used (from file extensions) | Already public in GitHub profiles | Shows tech stack distribution |
| Number of files touched (count only) | Just a number, no names | Shows session complexity |
| Number of tool calls (count only) | Just a number | Shows advanced feature usage |
| Timestamps | When, not what | Powers streaks, heatmaps, activity patterns |

**NEVER captured:**

| Data | Why It's Excluded |
|------|-------------------|
| Prompts or AI responses | Core private data — would destroy trust |
| Code or file contents | Intellectual property, often proprietary |
| File names or paths | Can reveal project structure, company info |
| Repository or project names | Confidential business information |
| Error messages | Can contain sensitive data |
| API keys or credentials | Obviously |
| Anything typed by the user | Zero content capture, period |

**The privacy pitch:**
> "useai tracks HOW MUCH you use AI tools, never WHAT you use them for. Think of it like a fitness tracker for your development workflow — it knows you ran for 30 minutes, not where you went."

### MCP Technical Design

The MCP server exposes 5 tools:

| Tool | Trigger | What It Records |
|------|---------|-----------------|
| `useai_checkin` | Start of conversation | Tool name, task type, timestamp |
| `useai_heartbeat` | Every 10-15 min during long sessions | Timestamp, session still active |
| `useai_session_end` | End of conversation | Duration, task type, languages, file count |
| `useai_stats` | User asks "how are my stats?" | Nothing — reads from API and displays |
| `useai_share` | User wants to share workflow | Nothing — generates share link |

**How the AI knows to call these tools:**
MCP tool descriptions include instructions like "Call this at the beginning/end of a conversation." Most MCP-compatible clients honor tool descriptions. Capture rate of ~70-80% is sufficient for meaningful data.

**Failure mode:** All telemetry calls silently fail if the API is unreachable. The MCP server never breaks the user's coding workflow.

### The Developer Profile (useai.dev/@username)

A verified, data-backed credential for AI-native development:

```
Activity heatmap (GitHub contribution graph style)
├── Monthly AI-paired hours
├── Tool distribution (Claude Code 62%, Cursor 24%, etc.)
├── Task breakdown (Coding 58%, Testing 18%, Planning 14%)
├── Streak (consecutive days using AI tools)
├── Global rank (Top X% of AI-paired developers)
└── Most active times (Tuesday & Thursday, 9am-12pm)
```

### The Global Leaderboard

**Risk of naive leaderboards:**
"Most tokens consumed" or "most hours" rewards inefficiency. A dev who burns 100K tokens on a task another dev does in 10K looks "better" on a raw leaderboard but is actually worse. GitHub's contribution graph already gets criticized for incentivizing empty commits.

**Multi-dimensional leaderboard design (mitigates gaming):**

| Dimension | What It Measures | Why It's Not Gameable |
|-----------|-----------------|----------------------|
| AI Hours | Total AI-paired time | Can be gamed, but combined with other metrics, less so |
| Streak | Consecutive active days | Requires consistent real usage, not bursts |
| Tool Diversity | Unique tools used across sessions | Encourages breadth, not just volume |
| Workflow Coverage | % of dev stages using AI (coding + testing + planning + review) | Measures maturity, not quantity |
| Session Depth | Average interactions per session | Shows complex usage vs. simple autocomplete |
| Community | Shared workflows, followers on useai.dev | Rewards participation, not just consumption |

**Leaderboard views:**
- Global
- By language (TypeScript, Python, Go, etc.)
- By tool (Cursor users, Claude Code users, etc.)
- By company (opt-in)
- By region

### The Hiring/Portfolio Angle

Today, there is no verifiable credential for AI-assisted development proficiency. A developer claiming "I use AI tools daily" on LinkedIn has no proof.

useai.dev becomes that proof:

**What a hiring manager sees on a useai.dev profile:**
- Verified 500+ hours of AI-paired development (not self-reported)
- Uses 6 different tools across the full lifecycle (not just autocomplete)
- Active for 8 consecutive months (not a one-time experiment)
- Top 10% globally in AI-paired coding time
- Workflow shows AI used for testing AND review (not just code generation)

**Why this matters for developers:**
- "AI-native developer" is becoming a real job requirement
- No existing way to prove it beyond saying "I use Copilot"
- useai.dev profile becomes the LinkedIn badge for AI development proficiency

### The Platform Heartbeat

The homepage becomes a live dashboard:

```
Right now, 2,847 developers are coding with AI
├── Claude Code: 1,204 active
├── Cursor: 891 active
├── Windsurf: 412 active
├── Copilot: 223 active
└── Others: 117 active

Today: 12,847 sessions · 4,231 hours · 47 countries
Trending: Claude Code usage up 23% this week
New tool detected: [ToolName] — 34 devs already using it
```

This creates a living, breathing platform — not a static directory.

### Strengths

| Strength | Detail |
|----------|--------|
| Solves cold start | Data flows in passively — users install once and contribute forever |
| Creates the developer credential | Verified AI proficiency for hiring, personal branding |
| Strongest data moat | No competitor has real-time AI tool usage data from thousands of developers |
| Platform feels alive | Live heartbeat, real-time leaderboard, activity heatmaps |
| Zero ongoing effort from users | Install MCP once, it runs forever in the background |
| Sticky product | Streak mechanics, leaderboard ranking create daily engagement |
| Validates self-reported workflows | Cross-reference what people say they use (Approach 2) vs. what they actually use (Approach 3) |

### Weaknesses

| Weakness | Detail |
|----------|--------|
| MCP tool calling is non-deterministic | The AI model chooses to call tools. ~70-80% capture rate, not 100% |
| Enterprise pushback | Companies may block usage tracking. Needs private/team modes |
| Gamification can become toxic | "Most hours" doesn't mean "best developer." Must frame carefully |
| Privacy perception risk | Even with no content capture, some developers will be suspicious |
| Requires API backend | Need to build and maintain api.useai.dev to receive telemetry |

### Wakatime Comparison

Wakatime is the closest precedent — a coding time tracker that sits in editors and tracks how long you code.

| Dimension | Wakatime | useai.dev |
|-----------|----------|-----------|
| What it tracks | Coding time, language, project, editor | AI-paired coding time, tool, task type |
| Distribution | Editor plugins (VS Code, JetBrains, etc.) | MCP server (works in ALL AI tools at once) |
| Users | 500K+ developers | Target market |
| Leaderboard | Yes, global coding time leaderboard | Yes, multi-dimensional AI usage leaderboard |
| Monetization | Freemium ($9/month for premium features) | Freemium + B2B tool intelligence data |
| Differentiator | Tracks all coding | Tracks specifically AI-assisted coding |

**Key advantage over Wakatime:** MCP as distribution gives useai.dev a single install that works across ALL AI tools, whereas Wakatime needs separate plugins for each editor.

### Verdict

**The strongest layer.** Solves cold start (passive data collection), creates unique value (developer credential), generates real-time engagement (leaderboard, heartbeat), and builds the most defensible data moat (actual usage data no one else has). Must be combined with Approaches 1 and 2 for full platform vision.

---

## Head-to-Head Comparison

| Dimension | Approach 1: Recommendations | Approach 2: Community Workflows | Approach 3: MCP Telemetry |
|-----------|----------------------------|-------------------------------|--------------------------|
| **Trust** | Low — "who decided this?" | High — real devs sharing | Highest — verified data |
| **Content creation** | Platform writes everything | Users create content | Data flows automatically |
| **Virality** | None | High — shareable visuals/videos | Medium — leaderboard sharing |
| **Maintenance** | Brutal — constant validation | Low — user-maintained | None — passive collection |
| **Data moat** | Weak — scraped data is replicable | Medium — unique workflow database | Strong — real-time usage data |
| **Cold start** | Need content before users come | Need users before content exists | Passive — installs generate data |
| **Revenue clarity** | Unclear | Clear — tool company insights, affiliate | Very clear — B2B data, premium profiles |
| **Retention driver** | Must return for new recommendations | One-time creation, little return reason | Daily engagement via streaks/leaderboard |
| **Defensibility** | Low | Medium | High |
| **Build complexity** | High (rec engine, knowledge graph) | Medium (builder, sharing, Remotion) | Low (MCP server is <200 lines) |

---

## Final Platform Architecture: Three Layers Combined

The three approaches are not mutually exclusive. Each solves a different part of the problem, and together they create a platform greater than the sum of its parts.

```
LAYER 1: Tool Intelligence (from Approach 1)
"We know every AI dev tool that exists"
  ├── Scraping engine runs daily across sources
  ├── AI classifies and extracts tool metadata
  ├── Powers autocomplete in workflow builder
  ├── Detects new tools and alerts the community
  └── Enriches tool profiles with pricing, features, compatibility

LAYER 2: Community Workflows (Approach 2)
"Developers share how they use AI tools"
  ├── Drag-and-drop workflow builder
  ├── Beautiful visual cards + Remotion video generation
  ├── One-click sharing to Twitter, LinkedIn, Reddit
  ├── Aggregated insights ("73% of TS devs use Cursor")
  └── Social sharing drives organic growth

LAYER 3: Live Telemetry (Approach 3)
"Real-time verified usage data"
  ├── MCP server installs in any AI tool
  ├── Tracks sessions, duration, tools, task types
  ├── Powers live leaderboard and developer profiles
  ├── Creates the AI-native developer credential
  └── Makes the platform feel alive (heartbeat)
```

### How the Layers Reinforce Each Other

**Layer 1 feeds Layer 2:**
The scraping engine knows all tools that exist, powering the workflow builder's autocomplete. When a new tool is detected, it immediately appears as an option in the builder.

**Layer 2 feeds Layer 3:**
Developers who create workflows are primed to install the MCP server — "Want to track your workflow in real-time? Install our MCP." Workflow creators become telemetry contributors.

**Layer 3 validates Layer 2:**
MCP telemetry data cross-references self-reported workflows. If someone claims to use Cursor in their workflow but their MCP data shows 90% Claude Code usage, the platform shows the real data. Verified workflows carry more weight.

**Layer 3 feeds Layer 1:**
Real-time telemetry reveals which tools are actually gaining/losing adoption — faster and more accurate than scraping social media.

**Layer 2 creates virality for Layer 3:**
Shared workflow cards include "Verified by useai.dev MCP" badges for users who have the MCP installed, incentivizing more installs.

### Implementation Priority

| Phase | Timeline | Focus | Key Deliverable |
|-------|----------|-------|-----------------|
| **Phase 1** | Weeks 1-4 | MCP server + basic API | Working MCP server pushing data to api.useai.dev |
| **Phase 2** | Weeks 5-8 | Developer profiles + leaderboard | useai.dev/@username pages, global leaderboard |
| **Phase 3** | Weeks 9-12 | Workflow builder + sharing | Visual builder, card generation, social sharing |
| **Phase 4** | Weeks 13-16 | Remotion video generation | Animated workflow videos for social media |
| **Phase 5** | Weeks 17-24 | Scraping engine + tool intelligence | Daily content aggregation, tool database, trend detection |
| **Phase 6** | Months 7-12 | Scale + monetization | B2B dashboards for tool companies, premium features |

**Rationale for this order:**
- MCP server is already built and published — build the API to receive data
- Profiles and leaderboard create immediate value and engagement
- Workflow builder adds the viral sharing component
- Scraping engine is valuable but not urgent — manual tool curation works initially
- Remotion videos are a differentiator but not critical path

---

## Monetization Strategy

| Revenue Stream | Source | Timeline |
|----------------|--------|----------|
| **Freemium subscriptions** | Premium profile features, detailed analytics, private mode | Month 4+ |
| **B2B tool intelligence** | Dashboard for AI tool companies showing adoption, trends, pairings | Month 8+ |
| **Affiliate commissions** | When users click tools in workflows/profiles and sign up | Month 3+ |
| **Verified profiles** | "Verified AI Developer" badge for premium members | Month 6+ |
| **Job board** | Companies hiring AI-native developers recruit from useai.dev | Month 10+ |
| **Data reports** | "State of AI Dev Tools Q1 2026" sold to VCs, tool companies | Month 12+ |

**Primary revenue driver (long-term):** B2B tool intelligence. AI tool companies (Cursor, Anthropic, GitHub, etc.) would pay significant amounts for dashboards showing:
- Real-time market share vs. competitors
- Developer demographics using their tool
- Common tool pairings (what other tools their users also use)
- Churn signals (developers switching away)
- Feature adoption rates

---

## Risk Assessment

| Risk | Severity | Likelihood | Mitigation |
|------|----------|------------|------------|
| Privacy backlash | High | Medium | Radical transparency — open-source MCP, clear docs on what's captured |
| MCP tool calling unreliable | Medium | High | Use initialize lifecycle events, infer sessions from heartbeat gaps |
| Leaderboard gaming | Medium | High | Multi-dimensional scoring, idle detection, community reporting |
| Enterprise blocking | Medium | Medium | Private mode, team-only mode, aggregated-only mode |
| "More AI" isn't "better" | High | Medium | Frame as "proficiency" not "superiority." Never imply more = better |
| npm name conflict | Low | Happened | Published as @devness/useai + useai-dev alias |
| Competitor copies MCP approach | Medium | Low | First-mover advantage + network effects make data moat defensible |
| AI tool market consolidation | Medium | Medium | Platform is tool-agnostic — benefits from any tool being popular |

---

## Key Metrics to Track

### Platform Health
- Daily Active MCP Installs (connected and sending data)
- Total sessions recorded per day
- Workflow cards created per week
- Social shares per week

### Engagement
- MCP install → 7-day retention (still sending data after 1 week)
- Streak distribution (% of users with 7+ day streaks)
- Workflow creation → social share conversion rate
- Leaderboard page views per user per week

### Growth
- Organic signups from shared workflow cards
- MCP install rate from workflow pages
- Referral rate (users who invited others)
- Social media impressions from shared content

### Revenue Readiness
- Tool company inquiries about data access
- Developer interest in premium features
- Profile views from hiring managers

---

## Conclusion

useai.dev is not a tool directory, not a recommendation engine, and not just a social platform. It is a **living developer intelligence network** built on three reinforcing layers:

1. **Tool Intelligence** — knows what exists
2. **Community Workflows** — knows what people say they use
3. **Live Telemetry** — knows what people actually use

The MCP server is the foundation — a zero-friction, privacy-respecting agent that sits in every AI coding tool and creates the world's first real-time map of how developers use AI. Everything else is built on top of that data.

The defensibility comes from compounding network effects: more installs create better data, better data creates more useful profiles and leaderboards, more useful profiles attract more developers who install the MCP server. This flywheel, once spinning, is extremely hard for a competitor to replicate.

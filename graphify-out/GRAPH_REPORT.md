# Graph Report - AI MAKING  (2026-12-21)

## Corpus Check
- Corpus is ~7,245 words - fits in a single context window. You may not need a graph.

## Summary
- 190 nodes · 314 edges · 15 communities (13 shown, 2 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 16 edges (avg confidence: 0.9)
- Token cost: 85,267 input · 0 output

## Community Hubs (Navigation)
- Chat Screen & Messages
- Chat History & Sidebar
- TypeScript Config
- Model Config & System Prompt
- Error Handling & API Route
- Design Decisions & Plan Tasks
- Runtime Dependencies
- Dev Dependencies
- App Layout & Next Config
- Project Vision & Phases
- Package Manifest
- Lint Config
- npm Scripts
- Sidebar Props
- Tailwind Turbopack

## God Nodes (most connected - your core abstractions)
1. `compilerOptions` - 16 edges
2. `Home()` - 13 edges
3. `ai` - 10 edges
4. `saveChat()` - 9 edges
5. `Message()` - 8 edges
6. `vitest` - 8 edges
7. `Chat()` - 7 edges
8. `listChats()` - 7 edges
9. `deleteChat()` - 7 edges
10. `getSources()` - 7 edges

## Surprising Connections (you probably didn't know these)
- `Task 4: Chat Storage (localStorage)` --references--> `saveChat()`  [EXTRACTED]
  docs/superpowers/plans/2026-12-21-ai-assistant-phase1.md → lib/chat-store.ts
- `Task 6: Chat UI` --references--> `saveChat()`  [EXTRACTED]
  docs/superpowers/plans/2026-12-21-ai-assistant-phase1.md → lib/chat-store.ts
- `Task 3: Source Extraction` --references--> `getSources()`  [EXTRACTED]
  docs/superpowers/plans/2026-12-21-ai-assistant-phase1.md → lib/sources.ts
- `Task 2: Suggestions Parser` --references--> `parseSuggestions()`  [EXTRACTED]
  docs/superpowers/plans/2026-12-21-ai-assistant-phase1.md → lib/suggestions.ts
- `Next.js Agent Rules (breaking-changes notice)` --semantically_similar_to--> `Plan Global Constraints`  [INFERRED] [semantically similar]
  AGENTS.md → docs/superpowers/plans/2026-12-21-ai-assistant-phase1.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Phase 1 Implementation Task Sequence** — docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task1_scaffold, docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task2_suggestions_parser, docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task3_source_extraction, docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task4_chat_storage, docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task5_chat_api_route, docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task6_chat_ui, docs_superpowers_plans_2026_12_21_ai_assistant_phase1_task7_e2e_verification [EXTRACTED 1.00]
- **Zero-Cost Free-Tier Design Decisions** — docs_superpowers_specs_2026_12_21_ai_assistant_design_free_only_constraint, docs_superpowers_specs_2026_12_21_ai_assistant_design_suggestions_block_format, docs_superpowers_specs_2026_12_21_ai_assistant_design_localstorage_history, docs_superpowers_specs_2026_12_21_ai_assistant_design_privacy_note, docs_superpowers_specs_2026_12_21_ai_assistant_design_no_silent_rate_limit_failure [INFERRED 0.85]

## Communities (15 total, 2 thin omitted)

### Community 0 - "Chat Screen & Messages"
Cohesion: 0.11
Nodes (19): Chat(), onKeyDown(), send(), Props, transport, CodeBlock(), Message(), Props (+11 more)

### Community 1 - "Chat History & Sidebar"
Cohesion: 0.26
Nodes (18): Home(), openChat(), remove(), save(), startNew(), newId(), Sidebar(), deleteChat() (+10 more)

### Community 2 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 3 - "Model Config & System Prompt"
Cohesion: 0.20
Nodes (9): maxDuration, MODEL_ID Constant, Task 1: Scaffold, Config, Test Runner, System Prompt Personality, MODEL_ID, WEB_SEARCH, SYSTEM_PROMPT, vitest@^5.1.2 (+1 more)

### Community 4 - "Error Handling & API Route"
Cohesion: 0.20
Nodes (12): POST(), RATE_LIMIT_MESSAGE ('Free limit reached, try again in a minute.'), Task 5: Chat API Route with Google Search and Friendly Errors, API_KEY_MESSAGE, chain(), DAILY_LIMIT_MESSAGE, ErrorLike, friendlyError() (+4 more)

### Community 5 - "Design Decisions & Plan Tasks"
Cohesion: 0.16
Nodes (7): Next.js Upgrade Reminders (experimental.agentUpgrade), Review Focus Edge Cases, Task 2: Suggestions Parser, Task 3: Source Extraction, Task 4: Chat Storage (localStorage), Gemini Google Search Grounding, Tavily Search Fallback (planned)

### Community 6 - "Runtime Dependencies"
Cohesion: 0.14
Nodes (14): dependencies, ai@^7.1.16, @ai-sdk/google@^4.0.147, @ai-sdk/react@^4.0.212, highlight.js@^11.13.0, react-dom@19.3.1, react-markdown@^10.1.0, rehype-highlight@^7.0.2 (+6 more)

### Community 7 - "Dev Dependencies"
Cohesion: 0.15
Nodes (13): devDependencies, jsdom@^31.3.0, tailwindcss@4.3.3, @tailwindcss/typography@^0.5.20, @types/react@^19, @types/react-dom@^19, typescript@^5, jsdom (+5 more)

### Community 8 - "App Layout & Next Config"
Cohesion: 0.20
Nodes (6): geistMono, geistSans, metadata, nextConfig, next@16.5.3, next

### Community 9 - "Project Vision & Phases"
Cohesion: 0.22
Nodes (8): AI Assistant Phase 1 Implementation Plan, Task 7: End-to-End Verification, AI Assistant Design (Phase 1: Chat with Sources), Phase 1 Done-When Criteria, Phase 2: Documents, Phase 3: Baby Systems (app builder with live preview), B-AI Personal AI Assistant, B-AI Setup (Gemini API key, .env.local, npm install)

### Community 10 - "Package Manifest"
Cohesion: 0.25
Nodes (7): remark-gfm@^4.0.1, @types/node@^26.6.12, name, private, version, remark-gfm, @types/node

### Community 11 - "Lint Config"
Cohesion: 0.33
Nodes (5): eslintConfig, eslint@^10, eslint-config-next@16.5.3, eslint, eslint-config-next

### Community 12 - "npm Scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

## Knowledge Gaps
- **10 isolated node(s):** `Next.js Upgrade Reminders (experimental.agentUpgrade)`, `B-AI Setup (Gemini API key, .env.local, npm install)`, `Gemini Free-Tier Limits Note`, `Phase 2: Documents`, `Phase 3: Baby Systems (app builder with live preview)` (+5 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 56 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `ai` connect `Chat Screen & Messages` to `Chat History & Sidebar`, `Model Config & System Prompt`, `Runtime Dependencies`, `Package Manifest`?**
  _High betweenness centrality (0.258) - this node is a cross-community bridge._
- **What connects `Next.js Upgrade Reminders (experimental.agentUpgrade)`, `B-AI Setup (Gemini API key, .env.local, npm install)`, `Gemini Free-Tier Limits Note` to the rest of the system?**
  _10 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Chat Screen & Messages` be split into smaller, more focused modules?**
  _Cohesion score 0.10606060606060606 - nodes in this community are weakly interconnected._
- **Why does `vitest` connect `Model Config & System Prompt` to `Chat Screen & Messages`, `Chat History & Sidebar`, `Error Handling & API Route`, `Package Manifest`?**
  _High betweenness centrality (0.122) - this node is a cross-community bridge._
- **Should `TypeScript Config` be split into smaller, more focused modules?**
  _Cohesion score 0.10526315789473684 - nodes in this community are weakly interconnected._
- **Why does `next` connect `App Layout & Next Config` to `Package Manifest`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **Should `Runtime Dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.14285714285714285 - nodes in this community are weakly interconnected._
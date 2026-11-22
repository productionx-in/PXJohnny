# Orbit Agent Control Room

Build a premium, production-ready frontend MVP called Production X — AI Control Room. This is an internal agency operating system, initially for Production X, with a multi-company architecture that can later expand to INFYN Group. Use a refined dark-mode enterprise SaaS design, desktop-first but responsive, with a left sidebar, compact top bar, strong typography, subtle borders, restrained accent colors and polished empty/loading states. Create routes/pages for Overview, AI Command, Agents, Departments, Company Brain, Clients, Projects, Tasks, Approvals, Automations, Analytics and Settings. Overview should include KPI cards, recent activity, agent status, pending approvals, active projects and usage/cost placeholders. Seed clearly labelled demo data for six agents plus an Executive Orchestrator: Research Agent, Sales Agent, Marketing Strategist, Creative Director, Business Controller and Executive Agent. Create agent detail views with role, instructions, provider/model configuration (provider-independent: OpenAI, Anthropic, Google options), permitted tools, knowledge scope, approval policy, status and run history. Include functional client/project/task CRUD using local demo state where backend is not connected, agent search/filter, agent create/edit, task status changes, approval queue with approve/reject/request-changes actions, and AI Command chat with a clear demo-mode label. Do not fake real AI execution or integrations. Build an integration-ready architecture with typed service interfaces and clear environment-variable placeholders; never put secrets in frontend code. Company switcher should start with Production X and support a future company workspace model; ensure all domain records are designed to be company-scoped. Add an explicit demo/connected status distinction throughout. Create clean modular components and a README explaining local setup, Supabase connection steps, required environment variables and which functions are still mock/demo. Do not connect a new database or enable a paid service automatically. Focus on a cohesive, genuinely navigable MVP rather than decorative dashboard mockups.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://orbit-agent-control-room.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/30ff87f0-66e6-4680-8887-cfa924f9b654).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

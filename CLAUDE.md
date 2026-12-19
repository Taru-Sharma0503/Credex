# Project Context — Meterline LLM Cost Optimizer

## 1. Developer Profile

I am a B.Tech Computer Science student with practical experience in:

- React and JavaScript
- Next.js
- Node.js and Express.js
- MongoDB
- REST APIs
- Gemini API
- JWT authentication
- HTML, CSS and Tailwind CSS
- Git and GitHub

I am adding TypeScript and PostgreSQL/Prisma to my skill set through this project.

Write maintainable, production-minded code while keeping the implementation understandable enough for me to explain during a technical interview.

## 2. Project Objective

Build a polished, responsive LLM Cost Optimizer for the Credex six-day Web Development Intern assignment.

The product is for developers and founders who want to understand and reduce their LLM API spending.

The original assignment PDF in this repository is the primary source of truth. Read it completely before implementation and follow every mandatory requirement.

## 3. Preferred Technology Stack

### Frontend
- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS
- shadcn/ui
- Recharts

### Backend
- Node.js
- Express.js
- TypeScript
- REST APIs
- Zod

### Database
- Neon PostgreSQL
- Prisma ORM

### Integrations
- Gemini API for plain-English workload extraction only
- Resend for transactional emails

### Testing and tooling
- Vitest
- Supertest
- Playwright
- ESLint
- GitHub Actions
- Git and GitHub

### Deployment targets
- Vercel for frontend
- Render for backend
- Neon for database

Do not introduce unnecessary technologies or dependencies.

## 4. Architecture Rules

- Keep frontend and Express backend separate.
- Use TypeScript strict mode.
- Keep controllers thin.
- Put business logic inside services.
- Keep the cost engine independent of HTTP and UI layers.
- Use Zod for external input validation.
- Keep shared types and schemas reusable.
- Use Prisma for database access.
- Keep secrets exclusively on the server.
- Use clear error handling and consistent API responses.
- Avoid unnecessary abstractions and overengineering.

## 5. AI and Cost Engine Rules

- Gemini is only for converting plain-English descriptions into structured workload data.
- Validate every AI response before using it.
- Mark inferred values and allow users to review/edit them.
- Provide a manual fallback whenever AI fails or is disabled.
- All cost calculations and recommendations must be deterministic.
- Never ask an LLM to calculate prices or savings.
- Never invent model prices, benchmarks or provider capabilities.
- Every price must have an official source and verification date.
- Prevent double-counting across optimization levers.
- Enforce the assignment's hard $5/day LLM spending cap on the backend.

## 6. UI/UX Standards

- Build a polished B2B SaaS product, not a generic CRUD dashboard.
- Follow mobile-first responsive design.
- Use consistent spacing, typography, colors and components.
- Prioritize accessibility and performance.
- Avoid unnecessary animations and visual clutter.
- Ensure forms, charts and results work on mobile.
- Target the assignment's Lighthouse scores.

## 7. Development Workflow

- Work in small, reviewable phases.
- Inspect existing code before modifying it.
- Explain major architectural decisions briefly.
- Run relevant tests after implementation.
- Run linting and type-checking regularly.
- Never claim a feature works without verifying it.
- Keep documentation synchronized with actual implementation.
- Use meaningful Conventional Commit messages.
- Do not fabricate build logs, customer interviews, quotes, test results or retrospective experiences.

## 8. Assignment Documentation

Maintain all required root-level files:

- README.md
- ARCHITECTURE.md
- BUILD_LOG.md
- RETRO.md
- TESTS.md
- PRICING_SOURCES.md
- MODEL_TIERS.md
- PROMPTS.md
- GTM.md
- UNIT ECONOMICS.md
- CUSTOMER CONVERSATIONS.md
- LANDING COPY.md
- METRICS.md

Follow the exact formats and word limits specified in the assignment PDF.

## 9. Strict User Approval Rules

**Deployment is prohibited until I explicitly authorize it.**

Do not:
- Deploy to Vercel or Render.
- Push code to GitHub.
- Publish releases.
- Trigger production deployments.
- Perform remote publishing actions.

You may prepare deployment configurations and verify everything locally.

Never interpret project completion as permission to deploy or push.

## 10. Communication Preferences

- Explain unfamiliar concepts in beginner-friendly language.
- Keep explanations concise but technically accurate.
- Tell me why important decisions are made.
- Highlight potential risks and trade-offs.
- Help me understand code rather than blindly generating it.
- Preserve existing working code unless a change is necessary.
- Ask before making major architectural changes.
- Never hide incomplete requirements or failed tests.
# Architecture Context

## Stack

| Layer              | Technology                | Role                                                  |
| ------------------ | ------------------------- | ----------------------------------------------------- |
| Framework          | Next.js 16 + TypeScript   | Full-stack app with server/client boundaries|

| UI                 | Tailwind + shadcn/ui      | Component composition and styling |

| Auth               | Clerk                     | User identity and route protection |

| Database           | Prisma + PostgreSQL       | Relational metadata: projects, collaborators, specs, task runs |

| Artifact storage   | Vercel Blob               | Canvas snapshots and generated Markdown specs |

## System Boundaries

- `app/api` — Authenticated request handlers: input validation, roles checks, task triggering, and persistence.
- `lib` — Shared infrastructure: Prisma client, access control helpers, and utilities.
- `prisma` — Database schema and generated client output.

## Storage Model

- **Database**: metadata, ownership, relationships, and task run records.
- Project records, spec records, and task run records belong in PostgreSQL.

## Auth Model

- Every role only get its own page and can't access other roles page.

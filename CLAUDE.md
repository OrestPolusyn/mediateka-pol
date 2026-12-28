# mediateka-api

REST API for a personal media list. Each feature folder in `src/` is layered router → controller → service, with its Zod schemas in `*.schema.ts`.

## Docs

- `PRD.md`: product scope, business rules, agreed changes and open questions. Read it before adding a feature or changing what an endpoint accepts, returns or stores.
- `ROADMAP.md`: read it when choosing the next task.
- `docs/openapi.yaml`: the API description shown at `/docs`. Update it in the same change as an endpoint. `npm test` compares only endpoints and request schemas with it, so check responses, status codes and `refine()` rules yourself.
- `specs/`: feature specifications. Read a feature's spec before planning, building or changing that feature.

## Reuse

Extend these before writing a new helper or schema.

| Need                                    | Use                                                                                                |
| --------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Validate a body, query or params        | `validate({ body, query, params })` in `src/middleware/validate.ts`                                |
| Require a session, get the current user | `authenticate`, then `getAuthUser(res)` in `src/middleware/authenticate.ts`                        |
| Read, set or clear the session cookie   | `readSessionToken`, `setSessionCookie`, `clearSessionCookie` in `src/middleware/authenticate.ts`   |
| Hash a session token                    | `hashToken` in `src/helpers/hash-token.ts`                                                         |
| Derive status, rating and `completedAt` | `applyCompletionRule` in `src/media/completion-rule.ts`                                            |
| Validate a media type, status or rating | `mediaTypeSchema`, `mediaStatusSchema`, `ratingSchema` in `src/media/media.schema.ts`              |
| Validate a media request                | `createMediaSchema`, `updateMediaSchema`, `listMediaQuerySchema`, `mediaIdParamsSchema`, same file |
| Validate credentials                    | `registerSchema`, `loginSchema` in `src/auth/auth.schema.ts`                                       |
| Read an environment variable            | `env` in `src/config/env.ts`; add new variables to its schema                                      |
| Query the database, write a log         | `prisma` in `src/db/prisma.ts`, `logger` in `src/logger.ts`                                        |

Report failures by throwing: `createError(status, message)` from `http-errors`, or a `ZodError` for a 400 with per-field errors. Express 5 passes rejected promises to `errorHandler`, which builds every error response.

## Checks

A change is done when all three exit with 0:

```sh
npm run lint
npm run typecheck
npm run format:check
```

`format:check` covers Markdown too.

## Pitfalls

- **Node 24 is required.** On another major version `better-sqlite3` fails with a `NODE_MODULE_VERSION` error. If `node -v` shows 22 in the cloud container, run `export PATH=/opt/node24/bin:$PATH`.
- **`npm run db:reset` wipes `dev.db` without a prompt.** Ask the user first.
- **Tests write to disk.** `vitest.global-setup.ts` deletes `test.db` and migrates a new one, and the router tests delete all users before each test. Keep the `DATABASE_URL` override in `vitest.config.ts`: it is what protects `dev.db`.
- **`generated/prisma` is gitignored.** Lint and typecheck need it; `npm run setup` creates it.
- **Parsed query and params are in `res.locals.query` and `res.locals.params`.** `req.query` and `req.params` keep the raw strings. Only the body is replaced on `req`.
- **Unknown query parameters are dropped with a 200**, while unknown body fields give a 400. A new list filter needs all three: `listMediaQuerySchema`, the `list` controller (it picks fields by name) and the `where` in `list` in `media.service.ts`.
- **`applyCompletionRule` reads `rating: null` as "no change"**, because it uses `??`. Clearing a rating needs a change there as well as in the schema.
- **The database accepts any rating, type, status or title length.** Only Zod and `applyCompletionRule` enforce them, so send every write through both.
- **Every media query filters by `userId`**, and another user's item gives a 404, the same as a missing one.
- **Responses contain only the fields in `mediaSelect`** in `media.service.ts`. Add a new column there to expose it.

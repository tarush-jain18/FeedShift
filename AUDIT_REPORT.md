# Audit Report — FeedShift

Audit date: 2026-12-11 · Commit audited: `7dad761`

**Verified** = confirmed by reading the code. **Potential** = not reproduced.

## 1. Project overview

FeedShift is a gamified media-literacy app. Players open a "case" (a viral claim), inspect evidence, perform investigative actions that earn points, and submit a verdict that awards score and XP. The backend uses FastAPI, SQLAlchemy and PostgreSQL with JWT auth. The frontend is React (Vite), mostly in a single `feedshift-frontend.jsx` file.

## 2. Existing architecture

```
main.py ─► routes/auth.py          (register, login → JWT)
        ─► routes/cases.py         (list, detail incl. evidence)
        ─► routes/investigation.py (start, action, get, verdict)  [auth required]
        ─► routes/profile.py, routes/leaderboard.py
auth_utils.py  (JWT encode/decode, get_current_user)
models/models.py (User, Case, Evidence, Investigation, InvestigationAction)
database/connection.py (engine from DATABASE_URL), database/seed.py (1 case)
```

`Base.metadata.create_all()` runs at import. There are no migrations.

## 3. Current strengths

- Authorization checks exist on investigation routes: ownership (`investigation.user_id != current_user.id`) and completion state are both checked.
- Passwords are hashed with bcrypt via passlib.
- The correct verdict and explanation are *not* exposed by `/cases/{id}`.
- All queries go through the SQLAlchemy ORM, and no raw SQL was found, so SQL injection is not a concern in the current code.

## 4. Critical bugs

| ID | Priority | Status | Finding |
|---|---|---|---|
| FS-1 | **P0** | Verified | **Passwords travel in the URL.** `POST /auth/register` declares `username`, `email` and `password` as plain function parameters, which FastAPI treats as **query parameters**. Passwords end up in URLs, server access logs, proxies and browser history. |
| FS-2 | **P1** | Verified | **Unlimited score farming.** `POST /investigation/action` awards 10–25 points every time it is called. The same action on the same evidence can be repeated indefinitely, so the leaderboard can be inflated with a loop. |
| FS-3 | **P1** | Verified | **Cases can be replayed for XP.** `/investigation/start` only blocks a second *in-progress* investigation. After submitting a verdict, the same user can start the same case again, submit the now-known correct verdict and earn +500 score and +100 XP every time. |
| FS-4 | **P1** | Verified | **Errors return HTTP 200.** Every failure (invalid login, not found, forbidden, duplicate username) returns `200 OK` with `{"error": ...}`. Clients can't rely on status codes, and failed logins look like successes to monitoring. |
| FS-5 | P1 | Verified | **Missing configuration fails late.** If `SECRET_KEY` is unset, the app starts and only fails when it signs the first token. If `DATABASE_URL` is unset, `create_engine(None)` crashes at import with an unhelpful error. |
| FS-6 | P1 | Verified | **No input validation.** Email format, password length and username length are not validated. `register` accepts an empty password. |

## 5. Code quality issues

- `datetime.utcnow()` is deprecated in Python 3.12+.
- There are no Pydantic request or response models. Investigation and register inputs are query parameters rather than JSON bodies.
- `backend/package.json`, `backend/src/services/api.js` and `backend/node_modules` were frontend files misplaced in the backend (node_modules has since been untracked).
- `ruff` reports 2 unused imports.
- `requirements.txt` pins `bcrypt==4.0.1` together with `passlib` (a known-compatible pair, worth keeping).

## 6. Testing gaps

There are no tests at all: no auth, authorization, scoring or verdict tests.

## 7. Security concerns

FS-1, FS-2, FS-3 and FS-5 above, plus:
- There is no rate limiting on `/auth/login`, so it is open to brute force.
- *Potential:* tokens are stored in `localStorage` on the frontend (per `ARCHITECTURE.md`), which is a standard SPA trade-off and leaves them exposed to XSS.

## 8. Performance and scalability

- Leaderboard and profile queries are fine at this scale.
- `create_all` at import is not a migration strategy. Schema changes require dropping tables.

## 9. Reproducibility problems

- There is no `.env.example`.
- Only one case is seeded.
- Alembic or any migration tooling is missing.
- No Python version is documented.

## 10. Prioritized improvement plan

| Priority | Item |
|---|---|
| P0 | Accept register and login credentials in a JSON body or form, never the query string (FS-1). Keep `/auth/login` OAuth2-form compatible. |
| P1 | Award points only for the first time each (investigation, evidence, action) combination is performed (FS-2). Let a user complete each case at most once (FS-3). Return proper HTTP status codes with a consistent error shape (FS-4). Validate inputs with Pydantic (FS-6). Fail fast on missing configuration (FS-5). |
| P1 | Add a pytest suite using an in-memory SQLite database and `TestClient`: register and login, authorization boundaries, score farming and replay regressions, verdict scoring |
| P2 | `.env.example`, CI, Alembic migrations, structured logging, rate limiting on login |

## Status after fixes

FS-1 through FS-6 are fixed, each with a regression test (25 tests, 95% line coverage of the backend). Before fixing, FS-2, FS-3 and FS-4 were reproduced by running the code: five identical actions earned 125 points, replaying a solved case raised the score from 625 to 1125, and a wrong password returned HTTP 200. Still open (P2): Alembic migrations, rate limiting on login.

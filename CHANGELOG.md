# Changelog

## Unreleased

### Security
- `/auth/register` now takes credentials in a JSON body. Passwords sent as URL query parameters are rejected (422). **Breaking:** clients must send JSON; the bundled frontend is updated.

### Fixed
- Repeating the same action on the same evidence no longer adds points again (`score_change` is 0, `already_performed` is true).
- A completed case can no longer be restarted to collect the verdict reward again; `/investigation/start` returns 409 with the earlier `investigation_id`.
- Errors return proper HTTP status codes (401/403/404/409/422) instead of 200 with an `error` field. The `error` field is kept in the body.
- The app fails fast with a clear message when `DATABASE_URL` or `SECRET_KEY` is unset.

### Added
- Input validation for registration (email format, password length 8–72, non-blank username).
- Pytest suite (25 tests, SQLite, no external services), ruff config, GitHub Actions CI, `.env.example`.
- `explanation` is returned with the verdict result.

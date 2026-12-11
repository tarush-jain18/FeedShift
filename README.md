# FeedShift — Become a News Detective

FeedShift is a gamified media-literacy platform. Instead of being told what's fake, players investigate viral claims themselves: they open a case, examine evidence of varying credibility, choose investigative actions, and deliver a verdict. Correct, well-reasoned verdicts earn score and XP, and players climb a leaderboard.

**Live:** https://feed-shift.vercel.app

Built by **Team JAYASH** for Build with Bharat 2.0.

## Features

- **Case files** — real-world-style viral claims (e.g. "Scientists discovered water on Mars") with category and difficulty
- **Evidence board** — each case has evidence items (original post, research papers, news reports) with source, URL and credibility rating
- **Investigations** — start a case, log investigative actions, submit a verdict, get an explanation of the correct answer
- **Progression** — score, XP, levels, streaks and cases completed per player
- **Leaderboard** — rank against other detectives
- **Auth** — JWT-based register/login with bcrypt-hashed passwords

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | React 18, Vite 5, React Router, Tailwind CSS, Framer Motion, Axios, lucide-react |
| Backend | Python, FastAPI, SQLAlchemy 2, PostgreSQL (psycopg2), python-jose (JWT), passlib/bcrypt |
| Hosting | Vercel (frontend), Render (backend) |

## Repository structure

```
FeedShift/
├── backend/
│   ├── main.py              # FastAPI app ("News Detective API")
│   ├── auth_utils.py        # JWT + password hashing
│   ├── database/            # connection + seed data
│   ├── models/models.py     # User, Case, Evidence, Investigation, InvestigationAction
│   ├── routes/              # auth, cases, investigation, profile, leaderboard
│   └── requirements.txt
└── frontend/
    ├── feedshift-frontend.jsx   # main app
    ├── src/                     # entry point + styles
    ├── ARCHITECTURE.md
    ├── API_INTEGRATION_GUIDE.md
    └── SETUP_AND_INTEGRATION.md
```

## Getting started

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
```

Create `backend/.env`:

```env
DATABASE_URL=postgresql://user:password@localhost:5432/feedshift
SECRET_KEY=change-me
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
```

```bash
python -m database.seed        # load the sample case
uvicorn main:app --reload      # http://localhost:8000/docs
```

### Frontend

```bash
cd frontend
npm install
echo "VITE_API_URL=http://localhost:8000" > .env
npm run dev                    # http://localhost:5173
```

## API

| Method | Path | Purpose |
|---|---|---|
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Get a JWT |
| GET | `/cases/` | List cases |
| GET | `/cases/{case_id}` | Case with evidence |
| POST | `/investigation/start` | Open an investigation |
| POST | `/investigation/action` | Log an investigative action |
| GET | `/investigation/{id}` | Investigation state |
| POST | `/investigation/{id}/verdict` | Submit verdict and get scored |
| GET | `/profile/` | Current player's stats |
| GET | `/leaderboard/` | Rankings |

More detail in [`frontend/API_INTEGRATION_GUIDE.md`](frontend/API_INTEGRATION_GUIDE.md) and [`frontend/ARCHITECTURE.md`](frontend/ARCHITECTURE.md).

## Team

Team JAYASH — [Tarush Jain](https://github.com/tarush-jain18) and [Tanishka Singh](https://github.com/Tanscode24).

## License

[MIT](LICENSE)

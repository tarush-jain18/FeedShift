from fastapi import FastAPI

from database.connection import engine
from models.models import Base
from routes.cases import router as cases_router
from routes.investigation import router as investigation_router
from routes.profile import router as profile_router
from routes.leaderboard import router as leaderboard_router
from routes.auth import router as auth_router
from fastapi.middleware.cors import CORSMiddleware
Base.metadata.create_all(bind=engine)

app = FastAPI(title="News Detective API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://feed-shift.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(cases_router)
app.include_router(investigation_router)
app.include_router(profile_router)
app.include_router(leaderboard_router)
app.include_router(auth_router)

@app.get("/")
def home():
    return {
        "message": "News Detective Backend is running"
    }
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import CORS_ORIGINS
from database.connection import engine
from errors import register_error_handlers
from models.models import Base
from routes.auth import router as auth_router
from routes.cases import router as cases_router
from routes.investigation import router as investigation_router
from routes.leaderboard import router as leaderboard_router
from routes.profile import router as profile_router

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

# Creates missing tables. This does not migrate existing tables; see the README.
Base.metadata.create_all(bind=engine)

app = FastAPI(title="News Detective API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_error_handlers(app)

app.include_router(cases_router)
app.include_router(investigation_router)
app.include_router(profile_router)
app.include_router(leaderboard_router)
app.include_router(auth_router)


@app.get("/")
def home():
    return {"message": "News Detective Backend is running"}

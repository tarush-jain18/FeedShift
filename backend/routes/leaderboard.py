from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database.connection import get_db
from models.models import User


router = APIRouter(
    prefix="/leaderboard",
    tags=["Leaderboard"]
)


@router.get("/")
def get_leaderboard(
    db: Session = Depends(get_db)
):
    users = (
        db.query(User)
        .order_by(User.score.desc())
        .all()
    )

    leaderboard = []

    for rank, user in enumerate(users, start=1):
        leaderboard.append({
            "rank": rank,
            "username": user.username,
            "score": user.score,
            "xp": user.xp,
            "cases_completed": user.cases_completed
        })

    return leaderboard
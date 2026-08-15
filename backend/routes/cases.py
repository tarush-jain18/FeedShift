from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database.connection import get_db
from models.models import Case


router = APIRouter(
    prefix="/cases",
    tags=["Cases"]
)


@router.get("/")
def get_cases(db: Session = Depends(get_db)):
    cases = db.query(Case).all()

    return [
        {
            "id": case.id,
            "title": case.title,
            "category": case.category,
            "difficulty": case.difficulty
        }
        for case in cases
    ]

@router.get("/{case_id}")
def get_case(case_id: int, db: Session = Depends(get_db)):
    case = db.query(Case).filter(Case.id == case_id).first()

    if case is None:
        return {
            "error": "Case not found"
        }

    return {
        "id": case.id,
        "title": case.title,
        "content": case.content,
        "category": case.category,
        "difficulty": case.difficulty,
        "evidence": [
            {
                "id": evidence.id,
                "type": evidence.type,
                "title": evidence.title,
                "content": evidence.content,
                "source": evidence.source,
                "url": evidence.url,
                "credibility": evidence.credibility
            }
            for evidence in case.evidence
        ]
    }
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime
from database.connection import get_db
from auth_utils import get_current_user
from models.models import (
    User,
    Case,
    Evidence,
    Investigation,
    InvestigationAction
)


router = APIRouter(
    prefix="/investigation",
    tags=["Investigation"]
)


@router.post("/start")
def start_investigation(
    case_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user.id

    # Check if case exists
    case = (
        db.query(Case)
        .filter(Case.id == case_id)
        .first()
    )

    if case is None:
        return {
            "error": "Case not found"
        }

    # Check for existing active investigation
    existing_investigation = (
        db.query(Investigation)
        .filter(
            Investigation.user_id == user_id,
            Investigation.case_id == case_id,
            Investigation.status == "in_progress"
        )
        .first()
    )

    if existing_investigation is not None:
        return {
            "investigation_id": existing_investigation.id,
            "user_id": existing_investigation.user_id,
            "case_id": existing_investigation.case_id,
            "status": existing_investigation.status,
            "message": "Existing investigation resumed"
        }

    # Create new investigation
    investigation = Investigation(
        user_id=user_id,
        case_id=case_id,
        status="in_progress"
    )

    db.add(investigation)
    db.commit()
    db.refresh(investigation)

    return {
        "investigation_id": investigation.id,
        "user_id": investigation.user_id,
        "case_id": investigation.case_id,
        "status": investigation.status,
        "message": "New investigation started"
    }
@router.post("/action")
def investigation_action(
    investigation_id: int,
    action_type: str,
    evidence_id: Optional[int] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find investigation
    investigation = (
        db.query(Investigation)
        .filter(Investigation.id == investigation_id)
        .first()
    )

    if investigation is None:
        return {
            "error": "Investigation not found"
        }

    # Make sure this investigation belongs to the logged-in user
    if investigation.user_id != current_user.id:
        return {
            "error": "You do not have access to this investigation"
        }

    # Make sure investigation is active
    if investigation.status != "in_progress":
        return {
            "error": "Investigation is already completed"
        }

    # Allowed actions
    allowed_actions = [
        "OPEN_EVIDENCE",
        "CHECK_SOURCE",
        "CHECK_DATE"
    ]

    if action_type not in allowed_actions:
        return {
            "error": "Invalid action type",
            "allowed_actions": allowed_actions
        }

    # Evidence is required
    if evidence_id is None:
        return {
            "error": "evidence_id is required"
        }

    # Find evidence
    evidence = (
        db.query(Evidence)
        .filter(Evidence.id == evidence_id)
        .first()
    )

    if evidence is None:
        return {
            "error": "Evidence not found"
        }

    # Make sure evidence belongs to this case
    if evidence.case_id != investigation.case_id:
        return {
            "error": "Evidence does not belong to this case"
        }

    # Calculate score
    score_change = 0

    if action_type == "OPEN_EVIDENCE":
        score_change = 10

    elif action_type == "CHECK_SOURCE":
        score_change = 25

    elif action_type == "CHECK_DATE":
        score_change = 25

    # Update investigation score
    investigation.score += score_change

    # Save action
    action = InvestigationAction(
        investigation_id=investigation_id,
        evidence_id=evidence_id,
        action_type=action_type
    )

    db.add(action)
    db.commit()
    db.refresh(action)

    return {
        "action_id": action.id,
        "investigation_id": investigation_id,
        "action_type": action_type,
        "evidence_id": evidence_id,
        "score_change": score_change,
        "total_score": investigation.score,
        "message": "Investigation action recorded"
    }

@router.get("/{investigation_id}")
def get_investigation(
    investigation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find investigation
    investigation = (
        db.query(Investigation)
        .filter(Investigation.id == investigation_id)
        .first()
    )

    if investigation is None:
        return {
            "error": "Investigation not found"
        }

    # Make sure this investigation belongs to logged-in user
    if investigation.user_id != current_user.id:
        return {
            "error": "You do not have access to this investigation"
        }

    # Get actions
    actions = (
        db.query(InvestigationAction)
        .filter(
            InvestigationAction.investigation_id == investigation_id
        )
        .order_by(InvestigationAction.id)
        .all()
    )

    return {
        "investigation_id": investigation.id,
        "user_id": investigation.user_id,
        "case_id": investigation.case_id,
        "status": investigation.status,
        "final_verdict": investigation.final_verdict,
        "score": investigation.score,
        "started_at": investigation.started_at,
        "completed_at": investigation.completed_at,
        "actions": [
            {
                "id": action.id,
                "action_type": action.action_type,
                "evidence_id": action.evidence_id,
                "timestamp": action.timestamp
            }
            for action in actions
        ]
    }

@router.post("/{investigation_id}/verdict")
def submit_verdict(
    investigation_id: int,
    verdict: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Find investigation
    investigation = (
        db.query(Investigation)
        .filter(Investigation.id == investigation_id)
        .first()
    )

    if investigation is None:
        return {
            "error": "Investigation not found"
        }

    # Make sure this belongs to the logged-in user
    if investigation.user_id != current_user.id:
        return {
            "error": "You do not have access to this investigation"
        }

    # Make sure investigation is still active
    if investigation.status != "in_progress":
        return {
            "error": "Investigation is already completed"
        }

    # Allowed verdicts
    allowed_verdicts = [
        "TRUE",
        "FALSE",
        "MISLEADING",
        "UNVERIFIED"
    ]

    verdict = verdict.upper()

    if verdict not in allowed_verdicts:
        return {
            "error": "Invalid verdict",
            "allowed_verdicts": allowed_verdicts
        }

    # Get case
    case = (
        db.query(Case)
        .filter(Case.id == investigation.case_id)
        .first()
    )

    if case is None:
        return {
            "error": "Case not found"
        }

    # Check answer
    correct = verdict == case.correct_verdict

    # Current investigation score
    final_score = investigation.score

    # Verdict reward
    if correct:
        final_score += 500
        xp_earned = 100
    else:
        final_score -= 200
        xp_earned = 25

    # Prevent negative score
    if final_score < 0:
        final_score = 0

    # Complete investigation
    investigation.status = "completed"
    investigation.final_verdict = verdict
    investigation.score = final_score
    investigation.completed_at = datetime.utcnow()

    # Update logged-in user
    current_user.score += final_score
    current_user.xp += xp_earned
    current_user.cases_completed += 1

    db.commit()

    return {
        "investigation_id": investigation.id,
        "verdict": verdict,
        "correct": correct,
        "correct_verdict": case.correct_verdict,
        "score": final_score,
        "xp_earned": xp_earned,
        "status": "completed",
        "message": (
            "Investigation solved!"
            if correct
            else "Investigation completed. Better luck next time!"
        )
    }
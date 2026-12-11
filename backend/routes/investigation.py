import logging
from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from auth_utils import get_current_user
from database.connection import get_db
from errors import APIError
from models.models import Case, Evidence, Investigation, InvestigationAction, User

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/investigation", tags=["Investigation"])

# Points for each investigative action. Each (evidence, action) pair is
# rewarded once per investigation, so repeating an action cannot farm points.
ACTION_POINTS = {
    "OPEN_EVIDENCE": 10,
    "CHECK_SOURCE": 25,
    "CHECK_DATE": 25,
}

ALLOWED_VERDICTS = ("TRUE", "FALSE", "MISLEADING", "UNVERIFIED")

CORRECT_VERDICT_BONUS = 500
WRONG_VERDICT_PENALTY = 200
XP_CORRECT = 100
XP_WRONG = 25


def _utcnow() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _get_owned_investigation(db: Session, investigation_id: int, user: User) -> Investigation:
    investigation = db.query(Investigation).filter(Investigation.id == investigation_id).first()
    if investigation is None:
        raise APIError(404, "Investigation not found")
    if investigation.user_id != user.id:
        raise APIError(403, "You do not have access to this investigation")
    return investigation


@router.post("/start")
def start_investigation(
    case_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    case = db.query(Case).filter(Case.id == case_id).first()
    if case is None:
        raise APIError(404, "Case not found")

    existing = (
        db.query(Investigation)
        .filter(Investigation.user_id == current_user.id, Investigation.case_id == case_id)
        .order_by(Investigation.id.desc())
        .first()
    )

    if existing is not None and existing.status == "in_progress":
        return {
            "investigation_id": existing.id,
            "user_id": existing.user_id,
            "case_id": existing.case_id,
            "status": existing.status,
            "message": "Existing investigation resumed",
        }

    if existing is not None and existing.status == "completed":
        # Each case can be solved once per player; replaying a solved case
        # would let a player collect the verdict reward again with a known answer.
        raise APIError(
            409,
            "You have already completed this case",
            {"investigation_id": existing.id, "final_verdict": existing.final_verdict},
        )

    investigation = Investigation(user_id=current_user.id, case_id=case_id, status="in_progress")
    db.add(investigation)
    db.commit()
    db.refresh(investigation)

    return {
        "investigation_id": investigation.id,
        "user_id": investigation.user_id,
        "case_id": investigation.case_id,
        "status": investigation.status,
        "message": "New investigation started",
    }


@router.post("/action")
def investigation_action(
    investigation_id: int,
    action_type: str,
    evidence_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    investigation = _get_owned_investigation(db, investigation_id, current_user)

    if investigation.status != "in_progress":
        raise APIError(409, "Investigation is already completed")

    action_type = action_type.upper()
    if action_type not in ACTION_POINTS:
        raise APIError(422, "Invalid action type", {"allowed_actions": list(ACTION_POINTS)})

    if evidence_id is None:
        raise APIError(422, "evidence_id is required")

    evidence = db.query(Evidence).filter(Evidence.id == evidence_id).first()
    if evidence is None or evidence.case_id != investigation.case_id:
        raise APIError(404, "Evidence not found in this case")

    already_done = (
        db.query(InvestigationAction)
        .filter(
            InvestigationAction.investigation_id == investigation.id,
            InvestigationAction.evidence_id == evidence_id,
            InvestigationAction.action_type == action_type,
        )
        .first()
        is not None
    )

    score_change = 0 if already_done else ACTION_POINTS[action_type]
    investigation.score += score_change

    action = InvestigationAction(
        investigation_id=investigation.id,
        evidence_id=evidence_id,
        action_type=action_type,
    )
    db.add(action)
    db.commit()
    db.refresh(action)

    return {
        "action_id": action.id,
        "investigation_id": investigation.id,
        "action_type": action_type,
        "evidence_id": evidence_id,
        "score_change": score_change,
        "already_performed": already_done,
        "total_score": investigation.score,
        "message": "Investigation action recorded",
    }


@router.get("/{investigation_id}")
def get_investigation(
    investigation_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    investigation = _get_owned_investigation(db, investigation_id, current_user)

    actions = (
        db.query(InvestigationAction)
        .filter(InvestigationAction.investigation_id == investigation_id)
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
                "timestamp": action.timestamp,
            }
            for action in actions
        ],
    }


@router.post("/{investigation_id}/verdict")
def submit_verdict(
    investigation_id: int,
    verdict: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    investigation = _get_owned_investigation(db, investigation_id, current_user)

    if investigation.status != "in_progress":
        raise APIError(409, "Investigation is already completed")

    verdict = verdict.strip().upper()
    if verdict not in ALLOWED_VERDICTS:
        raise APIError(422, "Invalid verdict", {"allowed_verdicts": list(ALLOWED_VERDICTS)})

    case = db.query(Case).filter(Case.id == investigation.case_id).first()
    if case is None:
        raise APIError(404, "Case not found")

    correct = verdict == case.correct_verdict

    if correct:
        final_score = investigation.score + CORRECT_VERDICT_BONUS
        xp_earned = XP_CORRECT
    else:
        final_score = max(0, investigation.score - WRONG_VERDICT_PENALTY)
        xp_earned = XP_WRONG

    investigation.status = "completed"
    investigation.final_verdict = verdict
    investigation.score = final_score
    investigation.completed_at = _utcnow()

    current_user.score += final_score
    current_user.xp += xp_earned
    current_user.cases_completed += 1

    db.commit()
    logger.info("Verdict submitted investigation=%s correct=%s", investigation.id, correct)

    return {
        "investigation_id": investigation.id,
        "verdict": verdict,
        "correct": correct,
        "correct_verdict": case.correct_verdict,
        "explanation": case.explanation,
        "score": final_score,
        "xp_earned": xp_earned,
        "status": "completed",
        "message": "Investigation solved!" if correct else "Investigation completed. Better luck next time!",
    }

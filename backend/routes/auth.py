import logging
import re

from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from passlib.context import CryptContext
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from auth_utils import create_access_token
from database.connection import get_db
from errors import APIError
from models.models import User

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["Authentication"])

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class RegisterRequest(BaseModel):
    """Registration payload. Sent as a JSON body so credentials never appear in URLs or logs."""

    username: str = Field(min_length=1, max_length=50)
    email: str = Field(min_length=3, max_length=100)
    # bcrypt only uses the first 72 bytes of a password.
    password: str = Field(min_length=8, max_length=72)

    @field_validator("username")
    @classmethod
    def _strip_username(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("username must not be blank")
        return value

    @field_validator("email")
    @classmethod
    def _check_email(cls, value: str) -> str:
        value = value.strip().lower()
        if not _EMAIL_RE.match(value):
            raise ValueError("email is not a valid address")
        return value


@router.post("/register", status_code=201)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == payload.username).first():
        raise APIError(409, "Username already exists")

    if db.query(User).filter(User.email == payload.email).first():
        raise APIError(409, "Email already exists")

    user = User(
        username=payload.username,
        email=payload.email,
        password_hash=pwd_context.hash(payload.password),
        score=0,
        xp=0,
        cases_completed=0,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    logger.info("User registered id=%s", user.id)
    return {"message": "Registration successful", "user_id": user.id, "username": user.username}


@router.post("/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    # OAuth2 password flow: the email is sent in the form's "username" field.
    email = form_data.username.strip().lower()
    user = db.query(User).filter(User.email == email).first()

    if user is None or not pwd_context.verify(form_data.password, user.password_hash):
        logger.info("Failed login attempt")
        raise APIError(401, "Invalid email or password")

    return {
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user_id": user.id,
        "username": user.username,
    }

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from fastapi.security import OAuth2PasswordRequestForm

from database.connection import get_db
from models.models import User
from auth_utils import create_access_token


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)


@router.post("/register")
def register(
    username: str,
    email: str,
    password: str,
    db: Session = Depends(get_db)
):
    # Check username
    existing_username = (
        db.query(User)
        .filter(User.username == username)
        .first()
    )

    if existing_username:
        return {
            "error": "Username already exists"
        }

    # Check email
    existing_email = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if existing_email:
        return {
            "error": "Email already exists"
        }

    # Hash password
    password_hash = pwd_context.hash(password)

    # Create user
    user = User(
        username=username,
        email=email,
        password_hash=password_hash,
        score=0,
        xp=0,
        cases_completed=0
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "message": "Registration successful",
        "user_id": user.id,
        "username": user.username
    }


@router.post("/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    # Swagger sends the email through the "username" field
    email = form_data.username
    password = form_data.password

    # Find user
    user = (
        db.query(User)
        .filter(User.email == email)
        .first()
    )

    if user is None:
        return {
            "error": "Invalid email or password"
        }

    # Verify password
    password_correct = pwd_context.verify(
        password,
        user.password_hash
    )

    if not password_correct:
        return {
            "error": "Invalid email or password"
        }

    # Create JWT
    access_token = create_access_token(user.id)

    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": user.id,
        "username": user.username
    }
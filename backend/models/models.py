from datetime import datetime

from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, relationship


Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False)
    email = Column(String(100), unique=True, nullable=False)
    password_hash = Column(String(255), nullable=False)

    score = Column(Integer, default=0)
    xp = Column(Integer, default=0)
    cases_completed = Column(Integer, default=0)

    created_at = Column(DateTime, default=datetime.utcnow)

    investigations = relationship(
        "Investigation",
        back_populates="user"
    )


class Case(Base):
    __tablename__ = "cases"

    id = Column(Integer, primary_key=True, index=True)

    title = Column(String(200), nullable=False)
    content = Column(String, nullable=False)

    category = Column(String(50), nullable=False)
    difficulty = Column(String(20), nullable=False)

    correct_verdict = Column(String(20), nullable=False)
    explanation = Column(String, nullable=False)

    published_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    evidence = relationship(
        "Evidence",
        back_populates="case"
    )

    investigations = relationship(
        "Investigation",
        back_populates="case"
    )


class Evidence(Base):
    __tablename__ = "evidence"

    id = Column(Integer, primary_key=True, index=True)

    case_id = Column(
        Integer,
        ForeignKey("cases.id"),
        nullable=False
    )

    type = Column(String(30), nullable=False)
    title = Column(String(200), nullable=False)
    content = Column(String, nullable=False)

    source = Column(String(200), nullable=True)
    url = Column(String(500), nullable=True)

    credibility = Column(Integer, nullable=True)

    created_at = Column(DateTime, default=datetime.utcnow)

    case = relationship(
        "Case",
        back_populates="evidence"
    )

    actions = relationship(
        "InvestigationAction",
        back_populates="evidence"
    )


class Investigation(Base):
    __tablename__ = "investigations"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(
        Integer,
        ForeignKey("users.id"),
        nullable=False
    )

    case_id = Column(
        Integer,
        ForeignKey("cases.id"),
        nullable=False
    )

    status = Column(String(20), default="in_progress")

    final_verdict = Column(String(20), nullable=True)
    score = Column(Integer, default=0)

    started_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    user = relationship(
        "User",
        back_populates="investigations"
    )

    case = relationship(
        "Case",
        back_populates="investigations"
    )

    actions = relationship(
        "InvestigationAction",
        back_populates="investigation"
    )


class InvestigationAction(Base):
    __tablename__ = "investigation_actions"

    id = Column(Integer, primary_key=True, index=True)

    investigation_id = Column(
        Integer,
        ForeignKey("investigations.id"),
        nullable=False
    )

    evidence_id = Column(
        Integer,
        ForeignKey("evidence.id"),
        nullable=True
    )

    action_type = Column(String(50), nullable=False)

    timestamp = Column(DateTime, default=datetime.utcnow)

    investigation = relationship(
        "Investigation",
        back_populates="actions"
    )

    evidence = relationship(
        "Evidence",
        back_populates="actions"
    )
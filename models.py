"""SQLAlchemy models defining the database schema.

Tables: projects, cameras, lenses, shots.
All child tables cascade-delete when their parent project is removed.
"""

from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from database import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


# ---------------------------------------------------------------------------
# Project
# ---------------------------------------------------------------------------

class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String, unique=True, index=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    shots = relationship("Shot", back_populates="project", cascade="all, delete-orphan")
    cameras = relationship("Camera", back_populates="project", cascade="all, delete-orphan")
    lenses = relationship("Lens", back_populates="project", cascade="all, delete-orphan")


# ---------------------------------------------------------------------------
# Equipment
# ---------------------------------------------------------------------------

class Camera(Base):
    __tablename__ = "cameras"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), index=True)
    model_name = Column(String, index=True)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    project = relationship("Project", back_populates="cameras")


class Lens(Base):
    __tablename__ = "lenses"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), index=True)
    model_name = Column(String, index=True)
    lens_type = Column(String)  # "prime" or "zoom"
    focal_length = Column(Float, nullable=True)      # prime: fixed value
    focal_length_min = Column(Float, nullable=True)   # zoom: range start
    focal_length_max = Column(Float, nullable=True)   # zoom: range end
    description = Column(Text, nullable=True)
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    project = relationship("Project", back_populates="lenses")


# ---------------------------------------------------------------------------
# Shot
# ---------------------------------------------------------------------------

class Shot(Base):
    __tablename__ = "shots"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, ForeignKey("projects.id"), index=True)

    # Identification
    sequence = Column(String, index=True)
    shot_number = Column(Integer, index=True)
    description = Column(Text, nullable=True)

    # Camera & lens (stored as names, not foreign keys)
    camera_model = Column(String, nullable=True)
    lens_model = Column(String, nullable=True)
    # Type: 'shot' or 'lensgrid'
    shot_type = Column(String, default='shot')
    focal_length = Column(Float, nullable=True)
    t_stop = Column(Float, nullable=True)

    # Physical measurements
    camera_height = Column(Float, nullable=True)
    distance_to_subject = Column(Float, nullable=True)

    # Reference objects
    chromeball_recorded = Column(Boolean, default=False)
    greyball_recorded = Column(Boolean, default=False)

    # Notes
    notes = Column(Text, nullable=True)

    # Timestamps
    created_at = Column(DateTime, default=_utcnow)
    updated_at = Column(DateTime, default=_utcnow, onupdate=_utcnow)

    project = relationship("Project", back_populates="shots")
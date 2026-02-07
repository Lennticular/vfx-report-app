"""Pydantic schemas for request validation and response serialization.

Each resource (Project, Camera, Lens, Shot) has three schemas:
  - *Create  — fields accepted when creating a resource
  - *Update  — fields accepted when updating (all optional)
  - *Response — fields returned in API responses

Keep these in sync with models.py when adding new fields.
"""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel


# ---------------------------------------------------------------------------
# Project
# ---------------------------------------------------------------------------

class ProjectCreate(BaseModel):
    project_name: str
    description: Optional[str] = None


class ProjectUpdate(BaseModel):
    project_name: Optional[str] = None
    description: Optional[str] = None


class ProjectResponse(BaseModel):
    id: int
    project_name: str
    description: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProjectWithShots(ProjectResponse):
    """Project response including all its shots."""

    shots: list["ShotResponse"] = []


# ---------------------------------------------------------------------------
# Camera
# ---------------------------------------------------------------------------

class CameraCreate(BaseModel):
    model_name: str
    description: Optional[str] = None


class CameraUpdate(BaseModel):
    model_name: Optional[str] = None
    description: Optional[str] = None


class CameraResponse(BaseModel):
    id: int
    project_id: int
    model_name: str
    description: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Lens
# ---------------------------------------------------------------------------

class LensCreate(BaseModel):
    model_name: str
    lens_type: str  # "prime" or "zoom"
    focal_length: Optional[float] = None
    focal_length_min: Optional[float] = None
    focal_length_max: Optional[float] = None
    description: Optional[str] = None


class LensUpdate(BaseModel):
    model_name: Optional[str] = None
    lens_type: Optional[str] = None
    focal_length: Optional[float] = None
    focal_length_min: Optional[float] = None
    focal_length_max: Optional[float] = None
    description: Optional[str] = None


class LensResponse(BaseModel):
    id: int
    project_id: int
    model_name: str
    lens_type: str
    focal_length: Optional[float]
    focal_length_min: Optional[float]
    focal_length_max: Optional[float]
    description: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---------------------------------------------------------------------------
# Shot
# ---------------------------------------------------------------------------

class ShotCreate(BaseModel):
    """Fields for creating a shot. project_id comes from the URL path."""

    sequence: str
    shot_number: int
    description: Optional[str] = None
    camera_model: Optional[str] = None
    lens_model: Optional[str] = None
    focal_length: Optional[float] = None
    t_stop: Optional[float] = None
    camera_height: Optional[float] = None
    distance_to_subject: Optional[float] = None
    chromeball_recorded: bool = False
    greyball_recorded: bool = False
    notes: Optional[str] = None
    shot_type: Optional[str] = 'shot'


class ShotUpdate(BaseModel):
    sequence: Optional[str] = None
    shot_number: Optional[int] = None
    description: Optional[str] = None
    camera_model: Optional[str] = None
    lens_model: Optional[str] = None
    focal_length: Optional[float] = None
    t_stop: Optional[float] = None
    camera_height: Optional[float] = None
    distance_to_subject: Optional[float] = None
    chromeball_recorded: Optional[bool] = None
    greyball_recorded: Optional[bool] = None
    notes: Optional[str] = None
    shot_type: Optional[str] = None


class ShotResponse(BaseModel):
    id: int
    project_id: int
    sequence: str
    shot_number: int
    description: Optional[str]
    shot_type: Optional[str]
    camera_model: Optional[str]
    lens_model: Optional[str]
    focal_length: Optional[float]
    t_stop: Optional[float]
    camera_height: Optional[float]
    distance_to_subject: Optional[float]
    chromeball_recorded: bool
    greyball_recorded: bool
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

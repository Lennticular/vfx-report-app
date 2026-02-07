"""FastAPI application — all REST endpoints for the VFX Shot Logger."""

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

import models
import schemas
from database import SessionLocal, engine

# Create tables on startup
models.Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="VFX Shot Logger API",
    description="REST API for managing VFX shot reports organized by projects",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Dependencies & helpers
# ---------------------------------------------------------------------------

def get_db():
    """Yield a database session, closing it after the request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _get_or_404(db: Session, model, record_id: int, label: str = "Resource"):
    """Fetch a record by ID or raise 404."""
    obj = db.query(model).filter(model.id == record_id).first()
    if not obj:
        raise HTTPException(status_code=404, detail=f"{label} not found")
    return obj


def _apply_update(db: Session, obj, update_schema):
    """Apply non-null fields from an update schema to a model instance."""
    for field, value in update_schema.model_dump(exclude_unset=True).items():
        setattr(obj, field, value)
    db.commit()
    db.refresh(obj)
    return obj


# ---------------------------------------------------------------------------
# Projects
# ---------------------------------------------------------------------------

@app.post("/projects/", response_model=schemas.ProjectResponse)
def create_project(project: schemas.ProjectCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Project).filter(
        models.Project.project_name == project.project_name
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail=f"Project '{project.project_name}' already exists")

    new_project = models.Project(**project.model_dump())
    db.add(new_project)
    db.commit()
    db.refresh(new_project)
    return new_project


@app.get("/projects/", response_model=list[schemas.ProjectResponse])
def list_projects(db: Session = Depends(get_db)):
    return db.query(models.Project).all()


@app.get("/projects/{project_id}", response_model=schemas.ProjectWithShots)
def get_project(project_id: int, db: Session = Depends(get_db)):
    project = _get_or_404(db, models.Project, project_id, "Project")
    project.shots = sorted(project.shots, key=lambda s: (s.sequence, s.shot_number))
    return project


@app.put("/projects/{project_id}", response_model=schemas.ProjectResponse)
def update_project(project_id: int, update: schemas.ProjectUpdate, db: Session = Depends(get_db)):
    project = _get_or_404(db, models.Project, project_id, "Project")
    return _apply_update(db, project, update)


@app.delete("/projects/{project_id}")
def delete_project(project_id: int, db: Session = Depends(get_db)):
    project = _get_or_404(db, models.Project, project_id, "Project")
    db.delete(project)
    db.commit()
    return {"message": f"Project '{project.project_name}' deleted"}


# ---------------------------------------------------------------------------
# Cameras
# ---------------------------------------------------------------------------

@app.post("/projects/{project_id}/cameras/", response_model=schemas.CameraResponse)
def create_camera(project_id: int, camera: schemas.CameraCreate, db: Session = Depends(get_db)):
    _get_or_404(db, models.Project, project_id, "Project")
    new_camera = models.Camera(project_id=project_id, **camera.model_dump())
    db.add(new_camera)
    db.commit()
    db.refresh(new_camera)
    return new_camera


@app.get("/projects/{project_id}/cameras/", response_model=list[schemas.CameraResponse])
def list_cameras(project_id: int, db: Session = Depends(get_db)):
    _get_or_404(db, models.Project, project_id, "Project")
    return db.query(models.Camera).filter(models.Camera.project_id == project_id).all()


@app.put("/cameras/{camera_id}", response_model=schemas.CameraResponse)
def update_camera(camera_id: int, update: schemas.CameraUpdate, db: Session = Depends(get_db)):
    camera = _get_or_404(db, models.Camera, camera_id, "Camera")
    return _apply_update(db, camera, update)


@app.delete("/cameras/{camera_id}")
def delete_camera(camera_id: int, db: Session = Depends(get_db)):
    camera = _get_or_404(db, models.Camera, camera_id, "Camera")
    db.delete(camera)
    db.commit()
    return {"message": "Camera deleted"}


# ---------------------------------------------------------------------------
# Lenses
# ---------------------------------------------------------------------------

@app.post("/projects/{project_id}/lenses/", response_model=schemas.LensResponse)
def create_lens(project_id: int, lens: schemas.LensCreate, db: Session = Depends(get_db)):
    _get_or_404(db, models.Project, project_id, "Project")
    new_lens = models.Lens(project_id=project_id, **lens.model_dump())
    db.add(new_lens)
    db.commit()
    db.refresh(new_lens)
    return new_lens


@app.get("/projects/{project_id}/lenses/", response_model=list[schemas.LensResponse])
def list_lenses(project_id: int, db: Session = Depends(get_db)):
    _get_or_404(db, models.Project, project_id, "Project")
    return db.query(models.Lens).filter(models.Lens.project_id == project_id).all()


@app.put("/lenses/{lens_id}", response_model=schemas.LensResponse)
def update_lens(lens_id: int, update: schemas.LensUpdate, db: Session = Depends(get_db)):
    lens = _get_or_404(db, models.Lens, lens_id, "Lens")
    return _apply_update(db, lens, update)


@app.delete("/lenses/{lens_id}")
def delete_lens(lens_id: int, db: Session = Depends(get_db)):
    lens = _get_or_404(db, models.Lens, lens_id, "Lens")
    db.delete(lens)
    db.commit()
    return {"message": "Lens deleted"}


# ---------------------------------------------------------------------------
# Shots
# ---------------------------------------------------------------------------

@app.post("/projects/{project_id}/shots/", response_model=schemas.ShotResponse)
def create_shot(project_id: int, shot: schemas.ShotCreate, db: Session = Depends(get_db)):
    _get_or_404(db, models.Project, project_id, "Project")

    duplicate = db.query(models.Shot).filter(
        models.Shot.project_id == project_id,
        models.Shot.sequence == shot.sequence,
        models.Shot.shot_number == shot.shot_number,
    ).first()
    if duplicate:
        raise HTTPException(
            status_code=400,
            detail=f"Shot {shot.sequence}-{shot.shot_number} already exists in this project",
        )

    new_shot = models.Shot(project_id=project_id, **shot.model_dump())
    db.add(new_shot)
    db.commit()
    db.refresh(new_shot)
    return new_shot


@app.get("/projects/{project_id}/shots/", response_model=list[schemas.ShotResponse])
def list_shots(project_id: int, db: Session = Depends(get_db)):
    _get_or_404(db, models.Project, project_id, "Project")
    return (
        db.query(models.Shot)
        .filter(models.Shot.project_id == project_id)
        .order_by(models.Shot.sequence, models.Shot.shot_number)
        .all()
    )


@app.get("/shots/{shot_id}", response_model=schemas.ShotResponse)
def get_shot(shot_id: int, db: Session = Depends(get_db)):
    return _get_or_404(db, models.Shot, shot_id, "Shot")


@app.put("/shots/{shot_id}", response_model=schemas.ShotResponse)
def update_shot(shot_id: int, update: schemas.ShotUpdate, db: Session = Depends(get_db)):
    shot = _get_or_404(db, models.Shot, shot_id, "Shot")
    return _apply_update(db, shot, update)


@app.delete("/shots/{shot_id}")
def delete_shot(shot_id: int, db: Session = Depends(get_db)):
    shot = _get_or_404(db, models.Shot, shot_id, "Shot")
    db.delete(shot)
    db.commit()
    return {"message": "Shot deleted"}


# ---------------------------------------------------------------------------
# Search
# ---------------------------------------------------------------------------

@app.get("/projects/{project_id}/shots/search/{term}", response_model=list[schemas.ShotResponse])
def search_shots(project_id: int, term: str, db: Session = Depends(get_db)):
    """Search shots by description, sequence, notes, or camera model."""
    return (
        db.query(models.Shot)
        .filter(
            models.Shot.project_id == project_id,
            (
                models.Shot.description.contains(term)
                | models.Shot.sequence.contains(term)
                | models.Shot.notes.contains(term)
                | models.Shot.camera_model.contains(term)
            ),
        )
        .order_by(models.Shot.sequence, models.Shot.shot_number)
        .all()
    )


# ---------------------------------------------------------------------------
# Root
# ---------------------------------------------------------------------------

@app.get("/")
def root():
    return {
        "name": "VFX Shot Logger API",
        "version": "2.0.0",
        "docs": "/docs",
    }

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
import models
from database import SessionLocal, engine

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/shots/")
def create_shot(shot_data: dict, db: Session = Depends(get_db)):
    new_shot = models.Shot(**shot_data)
    db.add(new_shot)
    db.commit()
    db.refresh(new_shot)
    return new_shot

@app.get("/shots/")
def get_shots(db: Session = Depends(get_db)):
    return db.query(models.Shot).all()
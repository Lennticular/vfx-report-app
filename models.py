from sqlalchemy import Column, Integer, String, Float
from database import Base

class Shot(Base):
    __tablename__ = "shots"

    id = Column(Integer, primary_key=True, index=True)
    shot_name = Column(String, unique=True, index=True)
    camera_model = Column(String)
    lens_model = Column(String)
    focal_length = Column(Float)
    t_stop = Column(Float)
    camera_height = Column(Float)
    distance_to_subject = Column(Float)
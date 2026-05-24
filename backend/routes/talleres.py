from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/talleres", tags=["talleres"])

@router.get("/", response_model=List[schemas.TallerResponse])
def read_talleres(db: Session = Depends(get_db)):
    talleres = db.query(models.Taller).all()
    return talleres

@router.get("/{taller_id}", response_model=schemas.TallerResponse)
def read_taller(taller_id: int, db: Session = Depends(get_db)):
    taller = db.query(models.Taller).filter(models.Taller.id == taller_id).first()
    if not taller:
        raise HTTPException(status_code=404, detail="Taller no encontrado")
    return taller

@router.post("/", response_model=schemas.TallerResponse, status_code=status.HTTP_201_CREATED)
def create_taller(taller: schemas.TallerCreate, db: Session = Depends(get_db)):
    db_taller = models.Taller(
        nombre=taller.nombre,
        svg_plano=taller.svg_plano
    )
    db.session.add(db_taller)
    db.session.commit()
    db.session.refresh(db_taller)
    return db_taller

@router.put("/{taller_id}", response_model=schemas.TallerResponse)
def update_taller(taller_id: int, taller_update: schemas.TallerCreate, db: Session = Depends(get_db)):
    taller = db.query(models.Taller).filter(models.Taller.id == taller_id).first()
    if not taller:
        raise HTTPException(status_code=404, detail="Taller no encontrado")
    
    taller.nombre = taller_update.nombre
    taller.svg_plano = taller_update.svg_plano
    
    db.session.commit()
    db.session.refresh(taller)
    return taller

@router.delete("/{taller_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_taller(taller_id: int, db: Session = Depends(get_db)):
    taller = db.query(models.Taller).filter(models.Taller.id == taller_id).first()
    if not taller:
        raise HTTPException(status_code=404, detail="Taller no encontrado")
    db.session.delete(taller)
    db.session.commit()
    return None

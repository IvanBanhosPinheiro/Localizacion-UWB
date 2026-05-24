from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/zonas", tags=["zonas"])

@router.get("/", response_model=List[schemas.ZonaResponse])
def read_zonas(taller_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(models.Zona)
    if taller_id:
        query = query.filter(models.Zona.taller_id == taller_id)
    return query.all()

@router.get("/{zona_id}", response_model=schemas.ZonaResponse)
def read_zona(zona_id: int, db: Session = Depends(get_db)):
    zona = db.query(models.Zona).filter(models.Zona.id == zona_id).first()
    if not zona:
        raise HTTPException(status_code=404, detail="Zona no encontrada")
    return zona

@router.post("/", response_model=schemas.ZonaResponse, status_code=status.HTTP_201_CREATED)
def create_zona(zona: schemas.ZonaCreate, db: Session = Depends(get_db)):
    # Verificar si el taller existe
    taller = db.query(models.Taller).filter(models.Taller.id == zona.taller_id).first()
    if not taller:
        raise HTTPException(status_code=400, detail="El taller especificado no existe")
        
    db_zona = models.Zona(
        nombre=zona.nombre,
        tipo=zona.tipo,
        color_hex=zona.color_hex,
        taller_id=zona.taller_id
    )
    db.session.add(db_zona)
    db.session.commit()
    db.session.refresh(db_zona)
    return db_zona

@router.put("/{zona_id}", response_model=schemas.ZonaResponse)
def update_zona(zona_id: int, zona_update: schemas.ZonaCreate, db: Session = Depends(get_db)):
    zona = db.query(models.Zona).filter(models.Zona.id == zona_id).first()
    if not zona:
        raise HTTPException(status_code=404, detail="Zona no encontrada")
        
    # Verificar si el taller existe si cambia
    taller = db.query(models.Taller).filter(models.Taller.id == zona_update.taller_id).first()
    if not taller:
        raise HTTPException(status_code=400, detail="El taller especificado no existe")
        
    zona.nombre = zona_update.nombre
    zona.tipo = zona_update.tipo
    zona.color_hex = zona_update.color_hex
    zona.taller_id = zona_update.taller_id
    
    db.session.commit()
    db.session.refresh(zona)
    return zona

@router.delete("/{zona_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_zona(zona_id: int, db: Session = Depends(get_db)):
    zona = db.query(models.Zona).filter(models.Zona.id == zona_id).first()
    if not zona:
        raise HTTPException(status_code=404, detail="Zona no encontrada")
    db.session.delete(zona)
    db.session.commit()
    return None

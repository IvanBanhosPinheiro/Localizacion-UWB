from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/planos", tags=["planos"])

@router.get("/", response_model=List[schemas.PlanoResponse])
def read_planos(zona_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(models.Plano)
    if zona_id is not None:
        query = query.filter(models.Plano.zona_id == zona_id)
    return query.all()

@router.get("/{plano_id}", response_model=schemas.PlanoResponse)
def read_plano(plano_id: int, db: Session = Depends(get_db)):
    plano = db.query(models.Plano).filter(models.Plano.id == plano_id).first()
    if not plano:
        raise HTTPException(status_code=404, detail="Plano no encontrado")
    return plano

@router.post("/", response_model=schemas.PlanoResponse, status_code=status.HTTP_201_CREATED)
def create_plano(plano: schemas.PlanoCreate, db: Session = Depends(get_db)):
    # Verificar si la zona existe
    zona = db.query(models.Zona).filter(models.Zona.id == plano.zona_id).first()
    if not zona:
        raise HTTPException(status_code=400, detail="La zona especificada no existe")
        
    db_plano = models.Plano(
        nombre=plano.nombre,
        zona_id=plano.zona_id,
        svg=plano.svg
    )
    db.session.add(db_plano)
    db.session.commit()
    db.session.refresh(db_plano)
    return db_plano

@router.put("/{plano_id}", response_model=schemas.PlanoResponse)
def update_plano(plano_id: int, plano_update: schemas.PlanoCreate, db: Session = Depends(get_db)):
    plano = db.query(models.Plano).filter(models.Plano.id == plano_id).first()
    if not plano:
        raise HTTPException(status_code=404, detail="Plano no encontrado")
        
    # Verificar si la zona existe
    zona = db.query(models.Zona).filter(models.Zona.id == plano_update.zona_id).first()
    if not zona:
        raise HTTPException(status_code=400, detail="La zona especificada no existe")
        
    plano.nombre = plano_update.nombre
    plano.zona_id = plano_update.zona_id
    plano.svg = plano_update.svg
    
    db.session.commit()
    db.session.refresh(plano)
    return plano

@router.delete("/{plano_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_plano(plano_id: int, db: Session = Depends(get_db)):
    plano = db.query(models.Plano).filter(models.Plano.id == plano_id).first()
    if not plano:
        raise HTTPException(status_code=404, detail="Plano no encontrado")
    db.session.delete(plano)
    db.session.commit()
    return None

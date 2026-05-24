from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/anchors", tags=["anchors"])

@router.get("/", response_model=List[schemas.AnchorResponse])
def read_anchors(
    taller_id: Optional[int] = None,
    zona_id: Optional[int] = None,
    activo: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.Anchor)
    if taller_id is not None:
        query = query.filter(models.Anchor.taller_id == taller_id)
    if zona_id is not None:
        query = query.filter(models.Anchor.zona_id == zona_id)
    if activo is not None:
        query = query.filter(models.Anchor.activo == activo)
    return query.all()

@router.get("/{anchor_id}", response_model=schemas.AnchorResponse)
def read_anchor(anchor_id: int, db: Session = Depends(get_db)):
    anchor = db.query(models.Anchor).filter(models.Anchor.id == anchor_id).first()
    if not anchor:
        raise HTTPException(status_code=404, detail="Anchor no encontrado")
    return anchor

@router.post("/", response_model=schemas.AnchorResponse, status_code=status.HTTP_201_CREATED)
def create_anchor(anchor: schemas.AnchorCreate, db: Session = Depends(get_db)):
    # Validaciones de existencia de taller y zona
    if anchor.taller_id and not db.query(models.Taller).filter(models.Taller.id == anchor.taller_id).first():
        raise HTTPException(status_code=400, detail="El taller especificado no existe")
    if anchor.zona_id and not db.query(models.Zona).filter(models.Zona.id == anchor.zona_id).first():
        raise HTTPException(status_code=400, detail="La zona especificada no existe")
    
    # Validar MAC única
    existing = db.query(models.Anchor).filter(models.Anchor.mac == anchor.mac).first()
    if existing:
        raise HTTPException(status_code=400, detail="La dirección MAC ya está registrada")
        
    db_anchor = models.Anchor(
        nombre=anchor.nombre,
        mac=anchor.mac,
        x=anchor.x,
        y=anchor.y,
        z_coordenada=anchor.z_coordenada,
        canal_rf=anchor.canal_rf,
        zona_id=anchor.zona_id,
        taller_id=anchor.taller_id,
        activo=anchor.activo
    )
    db.session.add(db_anchor)
    db.session.commit()
    db.session.refresh(db_anchor)
    return db_anchor

@router.put("/{anchor_id}", response_model=schemas.AnchorResponse)
def update_anchor(anchor_id: int, anchor_update: schemas.AnchorCreate, db: Session = Depends(get_db)):
    anchor = db.query(models.Anchor).filter(models.Anchor.id == anchor_id).first()
    if not anchor:
        raise HTTPException(status_code=404, detail="Anchor no encontrado")
        
    # Validar relaciones si cambian
    if anchor_update.taller_id and not db.query(models.Taller).filter(models.Taller.id == anchor_update.taller_id).first():
        raise HTTPException(status_code=400, detail="El taller especificado no existe")
    if anchor_update.zona_id and not db.query(models.Zona).filter(models.Zona.id == anchor_update.zona_id).first():
        raise HTTPException(status_code=400, detail="La zona especificada no existe")
        
    # Validar MAC única si cambia
    if anchor_update.mac != anchor.mac:
        existing = db.query(models.Anchor).filter(models.Anchor.mac == anchor_update.mac).first()
        if existing:
            raise HTTPException(status_code=400, detail="La dirección MAC ya está registrada")
            
    anchor.nombre = anchor_update.nombre
    anchor.mac = anchor_update.mac
    anchor.x = anchor_update.x
    anchor.y = anchor_update.y
    anchor.z_coordenada = anchor_update.z_coordenada
    anchor.canal_rf = anchor_update.canal_rf
    anchor.zona_id = anchor_update.zona_id
    anchor.taller_id = anchor_update.taller_id
    anchor.activo = anchor_update.activo
    
    db.session.commit()
    db.session.refresh(anchor)
    return anchor

@router.delete("/{anchor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_anchor(anchor_id: int, db: Session = Depends(get_db)):
    anchor = db.query(models.Anchor).filter(models.Anchor.id == anchor_id).first()
    if not anchor:
        raise HTTPException(status_code=404, detail="Anchor no encontrado")
    db.session.delete(anchor)
    db.session.commit()
    return None

@router.put("/{anchor_id}/toggle-activo", response_model=schemas.AnchorResponse)
def toggle_activo(anchor_id: int, db: Session = Depends(get_db)):
    anchor = db.query(models.Anchor).filter(models.Anchor.id == anchor_id).first()
    if not anchor:
        raise HTTPException(status_code=404, detail="Anchor no encontrado")
    anchor.activo = not anchor.activo
    db.session.commit()
    db.session.refresh(anchor)
    return anchor

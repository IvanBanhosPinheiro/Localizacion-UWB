from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/posiciones", tags=["posiciones"])

@router.get("/", response_model=List[schemas.PosicionResponse])
def read_posiciones(
    tag_id: Optional[int] = None,
    zona_id: Optional[int] = None,
    hours: Optional[int] = None,
    limit: int = Query(100, ge=1, le=1000),
    db: Session = Depends(get_db)
):
    query = db.query(models.Posicion)
    
    if tag_id is not None:
        query = query.filter(models.Posicion.tag_id == tag_id)
    if zona_id is not None:
        query = query.filter(models.Posicion.zona_id == zona_id)
    if hours is not None:
        time_threshold = datetime.utcnow() - timedelta(hours=hours)
        query = query.filter(models.Posicion.timestamp >= time_threshold)
        
    return query.order_by(models.Posicion.timestamp.desc()).limit(limit).all()

# Obtener la última posición de cada tag activo
@router.get("/latest", response_model=List[schemas.PosicionResponse])
def read_latest_positions(db: Session = Depends(get_db)):
    """
    Retorna la posición más reciente de cada uno de los tags registrados en el sistema.
    """
    # Subconsulta para obtener el ID de la última posición de cada tag
    subquery = db.query(
        models.Posicion.tag_id,
        models.func.max(models.Posicion.timestamp).label("max_ts")
    ).group_by(models.Posicion.tag_id).subquery()
    
    posiciones = db.query(models.Posicion).join(
        subquery,
        (models.Posicion.tag_id == subquery.c.tag_id) & 
        (models.Posicion.timestamp == subquery.c.max_ts)
    ).all()
    
    return posiciones

@router.get("/tag/{tag_id}/ultima", response_model=schemas.PosicionResponse)
def read_ultima_posicion_tag(tag_id: int, db: Session = Depends(get_db)):
    # Verificar que el tag existe
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="El tag especificado no existe")
        
    ultima_pos = db.query(models.Posicion).filter(
        models.Posicion.tag_id == tag_id
    ).order_by(models.Posicion.timestamp.desc()).first()
    
    if not ultima_pos:
        raise HTTPException(status_code=404, detail="No hay posiciones registradas para este tag")
        
    return ultima_pos

@router.get("/tag/{tag_id}/history", response_model=List[schemas.PosicionResponse])
def read_historial_posiciones_tag(
    tag_id: int, 
    limit: int = 100, 
    db: Session = Depends(get_db)
):
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="El tag especificado no existe")
        
    historial = db.query(models.Posicion).filter(
        models.Posicion.tag_id == tag_id
    ).order_by(models.Posicion.timestamp.desc()).limit(limit).all()
    
    return historial

@router.post("/", response_model=schemas.PosicionResponse, status_code=status.HTTP_201_CREATED)
def create_posicion(posicion: schemas.PosicionCreate, db: Session = Depends(get_db)):
    if not db.query(models.Tag).filter(models.Tag.id == posicion.tag_id).first():
        raise HTTPException(status_code=400, detail="El tag especificado no existe")
        
    if posicion.zona_id and not db.query(models.Zona).filter(models.Zona.id == posicion.zona_id).first():
        raise HTTPException(status_code=400, detail="La zona especificada no existe")
        
    db_posicion = models.Posicion(
        tag_id=posicion.tag_id,
        x=posicion.x,
        y=posicion.y,
        zona_id=posicion.zona_id
    )
    db.session.add(db_posicion)
    db.session.commit()
    db.session.refresh(db_posicion)
    return db_posicion

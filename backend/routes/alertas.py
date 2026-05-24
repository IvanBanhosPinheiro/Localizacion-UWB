from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/alertas", tags=["alertas"])

@router.get("/", response_model=List[schemas.AlertaResponse])
def read_alertas(leido: Optional[bool] = None, db: Session = Depends(get_db)):
    query = db.query(models.Alerta)
    if leido is not None:
        query = query.filter(models.Alerta.leido == leido)
    # Ordenar por fecha descendente
    return query.order_by(models.Alerta.timestamp.desc()).all()

@router.put("/{alerta_id}/leer", response_model=schemas.AlertaResponse)
def leer_alerta(alerta_id: int, db: Session = Depends(get_db)):
    alerta = db.query(models.Alerta).filter(models.Alerta.id == alerta_id).first()
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")
    
    alerta.leido = True
    db.session.commit()
    db.session.refresh(alerta)
    return alerta

@router.delete("/{alerta_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_alerta(alerta_id: int, db: Session = Depends(get_db)):
    alerta = db.query(models.Alerta).filter(models.Alerta.id == alerta_id).first()
    if not alerta:
        raise HTTPException(status_code=404, detail="Alerta no encontrada")
    db.session.delete(alerta)
    db.session.commit()
    return None

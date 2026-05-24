from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/tags", tags=["tags"])

@router.get("/", response_model=List[schemas.TagResponse])
def read_tags(estado: Optional[str] = None, db: Session = Depends(get_db)):
    query = db.query(models.Tag)
    if estado:
        query = query.filter(models.Tag.estado == estado)
    return query.all()

@router.get("/available", response_model=List[schemas.TagResponse])
def read_available_tags(db: Session = Depends(get_db)):
    return db.query(models.Tag).filter(models.Tag.estado == "libre").all()

@router.get("/{tag_id}", response_model=schemas.TagResponse)
def read_tag(tag_id: int, db: Session = Depends(get_db)):
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag no encontrado")
    return tag

@router.post("/", response_model=schemas.TagResponse, status_code=status.HTTP_201_CREATED)
def create_tag(tag: schemas.TagCreate, db: Session = Depends(get_db)):
    # Validar código y MAC únicas
    if db.query(models.Tag).filter(models.Tag.codigo == tag.codigo).first():
        raise HTTPException(status_code=400, detail="El código de tag ya está registrado")
    if db.query(models.Tag).filter(models.Tag.mac == tag.mac).first():
        raise HTTPException(status_code=400, detail="La dirección MAC ya está registrada")
        
    db_tag = models.Tag(
        codigo=tag.codigo,
        mac=tag.mac,
        estado=tag.estado,
        bateria=tag.bateria,
        sleep_interval=tag.sleep_interval,
        observaciones=tag.observaciones
    )
    db.session.add(db_tag)
    db.session.commit()
    db.session.refresh(db_tag)
    return db_tag

@router.put("/{tag_id}", response_model=schemas.TagResponse)
def update_tag(tag_id: int, tag_update: schemas.TagCreate, db: Session = Depends(get_db)):
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag no encontrado")
        
    # Validar código y MAC únicos si cambian
    if tag_update.codigo != tag.codigo and db.query(models.Tag).filter(models.Tag.codigo == tag_update.codigo).first():
        raise HTTPException(status_code=400, detail="El código de tag ya está en uso")
    if tag_update.mac != tag.mac and db.query(models.Tag).filter(models.Tag.mac == tag_update.mac).first():
        raise HTTPException(status_code=400, detail="La dirección MAC ya está en uso")
        
    tag.codigo = tag_update.codigo
    tag.mac = tag_update.mac
    tag.estado = tag_update.estado
    tag.bateria = tag_update.bateria
    tag.sleep_interval = tag_update.sleep_interval
    tag.observaciones = tag_update.observaciones
    
    db.session.commit()
    db.session.refresh(tag)
    return tag

# Liberar un tag (poner estado a libre y desasociarlo de vehículos)
@router.put("/{tag_id}/release", response_model=schemas.TagResponse)
def release_tag(tag_id: int, db: Session = Depends(get_db)):
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag no encontrado")
        
    tag.estado = "libre"
    
    # Desasociar del vehículo si existe
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.tag_id == tag_id).first()
    if vehiculo:
        vehiculo.tag_id = None
        
    db.session.commit()
    db.session.refresh(tag)
    return tag

# Configurar intervalo de sleep (frecuencia de refresco)
@router.put("/{tag_id}/config-sleep", response_model=schemas.TagResponse)
def configure_sleep(tag_id: int, config: schemas.TagConfigUpdate, db: Session = Depends(get_db)):
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag no encontrado")
    
    tag.sleep_interval = config.sleep_interval
    db.session.commit()
    db.session.refresh(tag)
    return tag

@router.delete("/{tag_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_tag(tag_id: int, db: Session = Depends(get_db)):
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=404, detail="Tag no encontrado")
    db.session.delete(tag)
    db.session.commit()
    return None

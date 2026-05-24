from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import List, Optional
from database import get_db
import models
import schemas

router = APIRouter(prefix="/api/vehiculos", tags=["vehículos"])

@router.get("/", response_model=List[schemas.VehiculoResponse])
def read_vehiculos(
    estado: Optional[str] = None,
    con_tag: Optional[bool] = None,
    db: Session = Depends(get_db)
):
    query = db.query(models.Vehiculo)
    if estado:
        query = query.filter(models.Vehiculo.estado == estado)
    
    vehiculos = query.all()
    
    if con_tag is not None:
        if con_tag:
            vehiculos = [v for v in vehiculos if v.tag_id is not None]
        else:
            vehiculos = [v for v in vehiculos if v.tag_id is None]
            
    return vehiculos

@router.get("/buscar", response_model=List[schemas.VehiculoResponse])
def buscar_vehiculo(termino: str, db: Session = Depends(get_db)):
    if not termino:
        raise HTTPException(status_code=400, detail="El término de búsqueda es obligatorio")
    
    vehiculos = db.query(models.Vehiculo).filter(
        (models.Vehiculo.matricula.ilike(f"%{termino}%")) |
        (models.Vehiculo.bastidor.ilike(f"%{termino}%")) |
        (models.Vehiculo.referencia.ilike(f"%{termino}%"))
    ).all()
    
    return vehiculos

@router.get("/{vehiculo_id}", response_model=schemas.VehiculoResponse)
def read_vehiculo(vehiculo_id: int, db: Session = Depends(get_db)):
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    return vehiculo

@router.post("/", response_model=schemas.VehiculoResponse, status_code=status.HTTP_201_CREATED)
def create_vehiculo(vehiculo: schemas.VehiculoCreate, db: Session = Depends(get_db)):
    if not vehiculo.matricula and not vehiculo.bastidor:
        raise HTTPException(status_code=400, detail="Se requiere al menos matrícula o bastidor")
        
    if vehiculo.bastidor:
        existing = db.query(models.Vehiculo).filter(models.Vehiculo.bastidor == vehiculo.bastidor).first()
        if existing:
            raise HTTPException(status_code=400, detail=f"Ya existe un vehículo con el bastidor {vehiculo.bastidor}")
            
    # Validar tag libre si se proporciona
    if vehiculo.tag_id:
        tag = db.query(models.Tag).filter(models.Tag.id == vehiculo.tag_id).first()
        if not tag:
            raise HTTPException(status_code=400, detail="El tag especificado no existe")
        if tag.estado != "libre":
            raise HTTPException(status_code=400, detail="El tag especificado ya está asignado a otro vehículo")
        tag.estado = "asignado"
        
    db_vehiculo = models.Vehiculo(
        matricula=vehiculo.matricula,
        bastidor=vehiculo.bastidor,
        referencia=vehiculo.referencia,
        tag_id=vehiculo.tag_id,
        estado=vehiculo.estado or "activo"
    )
    db.session.add(db_vehiculo)
    db.session.commit()
    db.session.refresh(db_vehiculo)
    return db_vehiculo

@router.put("/{vehiculo_id}", response_model=schemas.VehiculoResponse)
def update_vehiculo(vehiculo_id: int, vehiculo_update: schemas.VehiculoCreate, db: Session = Depends(get_db)):
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
        
    if vehiculo_update.bastidor != vehiculo.bastidor and vehiculo_update.bastidor:
        existing = db.query(models.Vehiculo).filter(models.Vehiculo.bastidor == vehiculo_update.bastidor).first()
        if existing:
            raise HTTPException(status_code=400, detail=f"Ya existe un vehículo con el bastidor {vehiculo_update.bastidor}")
            
    # Si cambia el tag asignado
    if vehiculo_update.tag_id != vehiculo.tag_id:
        # Liberar tag viejo
        if vehiculo.tag_id:
            tag_viejo = db.query(models.Tag).filter(models.Tag.id == vehiculo.tag_id).first()
            if tag_viejo:
                tag_viejo.estado = "libre"
        # Ocupar tag nuevo
        if vehiculo_update.tag_id:
            tag_nuevo = db.query(models.Tag).filter(models.Tag.id == vehiculo_update.tag_id).first()
            if not tag_nuevo:
                raise HTTPException(status_code=400, detail="El tag especificado no existe")
            tag_nuevo.estado = "asignado"
            
    vehiculo.matricula = vehiculo_update.matricula
    vehiculo.bastidor = vehiculo_update.bastidor
    vehiculo.referencia = vehiculo_update.referencia
    vehiculo.tag_id = vehiculo_update.tag_id
    vehiculo.estado = vehiculo_update.estado
    
    db.session.commit()
    db.session.refresh(vehiculo)
    return vehiculo

@router.put("/{vehiculo_id}/assign-tag")
def assign_tag(vehiculo_id: int, tag_id: Optional[int] = None, db: Session = Depends(get_db)):
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
        
    # Si viene tag_id como None, desasignar
    if tag_id is None:
        if vehiculo.tag_id:
            tag = db.query(models.Tag).filter(models.Tag.id == vehiculo.tag_id).first()
            if tag:
                tag.estado = "libre"
            vehiculo.tag_id = None
            db.session.commit()
        return {"mensaje": "Tag desasignado del vehículo con éxito"}
        
    tag = db.query(models.Tag).filter(models.Tag.id == tag_id).first()
    if not tag:
        raise HTTPException(status_code=400, detail="El tag especificado no existe")
    if tag.estado != "libre" and vehiculo.tag_id != tag_id:
        raise HTTPException(status_code=400, detail="El tag especificado ya está asignado a otro vehículo")
        
    # Liberar tag viejo si tenía
    if vehiculo.tag_id and vehiculo.tag_id != tag_id:
        tag_viejo = db.query(models.Tag).filter(models.Tag.id == vehiculo.tag_id).first()
        if tag_viejo:
            tag_viejo.estado = "libre"
            
    vehiculo.tag_id = tag_id
    tag.estado = "asignado"
    db.session.commit()
    return {"mensaje": "Tag asignado al vehículo con éxito", "vehiculo_id": vehiculo.id, "tag_id": tag.id}

@router.get("/{vehiculo_id}/tag", response_model=schemas.TagResponse)
def get_vehiculo_tag(vehiculo_id: int, db: Session = Depends(get_db)):
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    if not vehiculo.tag:
        raise HTTPException(status_code=404, detail="El vehículo no tiene un tag asignado")
    return vehiculo.tag

@router.get("/{vehiculo_id}/position")
def get_vehiculo_position(vehiculo_id: int, db: Session = Depends(get_db)):
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    if not vehiculo.tag_id:
        raise HTTPException(status_code=400, detail="El vehículo no tiene un tag asignado")
        
    ultima_pos = db.query(models.Posicion).filter(models.Posicion.tag_id == vehiculo.tag_id).order_by(models.Posicion.timestamp.desc()).first()
    if not ultima_pos:
        raise HTTPException(status_code=404, detail="No hay posiciones registradas para el tag de este vehículo")
        
    return ultima_pos.to_dict()

@router.delete("/{vehiculo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehiculo(vehiculo_id: int, db: Session = Depends(get_db)):
    vehiculo = db.query(models.Vehiculo).filter(models.Vehiculo.id == vehiculo_id).first()
    if not vehiculo:
        raise HTTPException(status_code=404, detail="Vehículo no encontrado")
    if vehiculo.tag_id:
        raise HTTPException(status_code=400, detail="No se puede eliminar un vehículo con un tag asignado. Desasigne primero el tag.")
        
    db.session.delete(vehiculo)
    db.session.commit()
    return None

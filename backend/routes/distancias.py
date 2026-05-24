from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from database import get_db
import models
import schemas
from config import settings
from trilateration import compensar_altura_3d_a_2d, trilateracion_2d_lsq

router = APIRouter(prefix="/api/distancias", tags=["distancias"])

@router.get("/raw", response_model=List[schemas.MedicionResponse])
def get_raw_mediciones(tag_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(models.MedicionRaw)
    if tag_id:
        query = query.filter(models.MedicionRaw.tag_id == tag_id)
    return query.order_by(models.MedicionRaw.timestamp.desc()).limit(100).all()

@router.post("/reportar", status_code=status.HTTP_201_CREATED)
def reportar_distancia(reporte: schemas.ReporteMedicion, db: Session = Depends(get_db)):
    """
    Endpoint para recibir lecturas individuales de distancia enviadas por los Anchors gateways.
    Si se recolectan suficientes lecturas (>= 3 anchors diferentes) en los últimos 15 segundos,
    se gatilla la trilateración 3D->2D y se guarda la nueva posición.
    """
    # 1. Buscar el Anchor por MAC o por Nombre
    anchor = db.query(models.Anchor).filter(
        (models.Anchor.mac == reporte.anchor_mac) | 
        (models.Anchor.nombre == reporte.anchor_mac)
    ).first()
    if not anchor:
        raise HTTPException(status_code=404, detail=f"Anchor {reporte.anchor_mac} no encontrado")
    if not anchor.activo:
        return {"mensaje": f"El anchor {anchor.nombre} está inactivo, ignorando reporte"}

    # 2. Buscar el Tag por MAC o por Código
    tag = db.query(models.Tag).filter(
        (models.Tag.mac == reporte.tag_mac) | 
        (models.Tag.codigo == reporte.tag_mac)
    ).first()
    if not tag:
        raise HTTPException(status_code=404, detail=f"Tag {reporte.tag_mac} no encontrado")
        
    # Convertir metros a centímetros para los cálculos
    distancia_cm = reporte.distancia_m * 100.0

    # 3. Registrar la medición raw en la base de datos
    nueva_medicion = models.MedicionRaw(
        tag_id=tag.id,
        anchor_id=anchor.id,
        distancia=distancia_cm
    )
    db.session.add(nueva_medicion)
    
    # Actualizar última comunicación y nivel de batería (simulado o si se añade en el protocolo)
    tag.ultima_comunicacion = datetime.utcnow()
    db.session.commit()

    # 4. Buscar mediciones recientes (últimos 15 segundos) para el mismo tag de otros anchors
    umbral_tiempo = datetime.utcnow() - timedelta(seconds=15)
    mediciones_recientes = db.query(models.MedicionRaw).filter(
        models.MedicionRaw.tag_id == tag.id,
        models.MedicionRaw.timestamp >= umbral_tiempo
    ).order_by(models.MedicionRaw.timestamp.desc()).all()

    # Agrupar las mediciones más recientes de cada anchor distinto
    mediciones_por_anchor: Dict[int, models.MedicionRaw] = {}
    for med in mediciones_recientes:
        if med.anchor_id not in mediciones_por_anchor:
            mediciones_por_anchor[med.anchor_id] = med

    # Si tenemos mediciones de al menos 3 anchors distintos, podemos triangular
    posicion_calculada = None
    if len(mediciones_por_anchor) >= 3:
        anchors_coords = []
        distancias_2d = []
        
        # Obtenemos la altura del tag desde los settings globales
        z_tag = float(settings.DEFAULT_TAG_HEIGHT_CM) 
        
        for anchor_id, med in mediciones_por_anchor.items():
            anc = db.query(models.Anchor).filter(models.Anchor.id == anchor_id).first()
            if anc and anc.x is not None and anc.y is not None:
                # 1. Compensación de altura 3D a 2D
                d_2d = compensar_altura_3d_a_2d(
                    distancia_3d_cm=med.distancia,
                    z_anchor_cm=anc.z_coordenada,
                    z_tag_cm=z_tag
                )
                anchors_coords.append((float(anc.x), float(anc.y)))
                distancias_2d.append(d_2d)

        # 2. Ejecutar trilateración robusta de Mínimos Cuadrados
        if len(anchors_coords) >= 3:
            resultado = trilateracion_2d_lsq(anchors_coords, distancias_2d)
            if resultado:
                x_pos, y_pos = resultado
                x_int, y_int = int(round(x_pos)), int(round(y_pos))
                
                # Asignar la zona basándonos en el anchor con mayor peso (el más cercano)
                anchor_mas_cercano_id = min(mediciones_por_anchor.keys(), key=lambda aid: mediciones_por_anchor[aid].distancia)
                anchor_cercano = db.query(models.Anchor).filter(models.Anchor.id == anchor_mas_cercano_id).first()
                zona_id = anchor_cercano.zona_id if anchor_cercano else None

                # Crear nueva posición
                nueva_posicion = models.Posicion(
                    tag_id=tag.id,
                    x=x_int,
                    y=y_int,
                    zona_id=zona_id
                )
                db.session.add(nueva_posicion)
                db.session.commit()
                posicion_calculada = {"x": x_int, "y": y_int, "zona_id": zona_id}
                print(f"Posición triangulada para Tag {tag.codigo}: ({x_int}, {y_int})")

    # Retornar respuesta con el sleep_interval configurado para el tag.
    # El anchor puede leer este valor y transmitirlo de vuelta al tag UWB.
    return {
        "mensaje": "Medición registrada",
        "posicion_triangulada": posicion_calculada,
        "sleep_interval": tag.sleep_interval
    }

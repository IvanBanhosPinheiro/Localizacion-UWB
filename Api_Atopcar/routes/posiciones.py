from flask import Blueprint, request, jsonify
from extensions import db
from models.posicion import Posicion
from models.tag import Tag
from models.zona import Zona
from sqlalchemy import desc
from datetime import datetime, timedelta
from models.anchor import Anchor
import numpy as np
import traceback

# Crear el blueprint para las posiciones
posicion_bp = Blueprint('posiciones', __name__, url_prefix='/api/posiciones')

# Obtener todas las posiciones
@posicion_bp.route('/', methods=['GET'])
def get_all_posiciones():
    # Filtrar por tag_id
    tag_id = request.args.get('tag_id', type=int)
    # Filtrar por zona_id
    zona_id = request.args.get('zona_id', type=int)
    # Filtrar por fecha (últimas N horas)
    hours = request.args.get('hours', type=int)
    # Limitar número de resultados
    limit = request.args.get('limit', type=int, default=100)
    
    query = Posicion.query
    
    if tag_id:
        query = query.filter_by(tag_id=tag_id)
    if zona_id:
        query = query.filter_by(zona_id=zona_id)
    if hours:
        time_threshold = datetime.utcnow() - timedelta(hours=hours)
        query = query.filter(Posicion.timestamp >= time_threshold)
    
    # Ordenar por timestamp descendente (más recientes primero)
    query = query.order_by(desc(Posicion.timestamp)).limit(limit)
    
    posiciones = query.all()
    return jsonify([posicion.to_dict() for posicion in posiciones])

# Obtener una posición específica
@posicion_bp.route('/<int:id>', methods=['GET'])
def get_posicion(id):
    posicion = Posicion.query.get_or_404(id)
    return jsonify(posicion.to_dict())

# Crear una nueva posición
@posicion_bp.route('/', methods=['POST'])
def create_posicion():
    data = request.json
    
    # Verificar que el tag existe
    tag_id = data.get('tag_id')
    if tag_id and not Tag.query.get(tag_id):
        return jsonify({"error": "El tag especificado no existe"}), 400
    
    # Verificar que la zona existe
    zona_id = data.get('zona_id')
    if zona_id and not Zona.query.get(zona_id):
        return jsonify({"error": "La zona especificada no existe"}), 400
    
    # Verificar que se proporcionan las coordenadas
    if 'x' not in data or 'y' not in data:
        return jsonify({"error": "Las coordenadas x e y son obligatorias"}), 400
    
    nueva_posicion = Posicion(
        tag_id=tag_id,
        x=data['x'],
        y=data['y'],
        zona_id=zona_id
    )
    
    db.session.add(nueva_posicion)
    db.session.commit()
    
    return jsonify(nueva_posicion.to_dict()), 201

# Actualizar una posición
@posicion_bp.route('/<int:id>', methods=['PUT'])
def update_posicion(id):
    posicion = Posicion.query.get_or_404(id)
    data = request.json
    
    # Verificar que el tag existe si se actualiza
    if 'tag_id' in data and data['tag_id'] and not Tag.query.get(data['tag_id']):
        return jsonify({"error": "El tag especificado no existe"}), 400
    
    # Verificar que la zona existe si se actualiza
    if 'zona_id' in data and data['zona_id'] and not Zona.query.get(data['zona_id']):
        return jsonify({"error": "La zona especificada no existe"}), 400
    
    # Actualizar campos
    if 'tag_id' in data:
        posicion.tag_id = data['tag_id']
    if 'x' in data:
        posicion.x = data['x']
    if 'y' in data:
        posicion.y = data['y']
    if 'zona_id' in data:
        posicion.zona_id = data['zona_id']
    
    db.session.commit()
    
    return jsonify(posicion.to_dict())

# Eliminar una posición
@posicion_bp.route('/<int:id>', methods=['DELETE'])
def delete_posicion(id):
    posicion = Posicion.query.get_or_404(id)
    db.session.delete(posicion)
    db.session.commit()
    
    return '', 204

# Obtener la última posición de un tag específico
@posicion_bp.route('/tag/<int:tag_id>/ultima', methods=['GET'])
def get_ultima_posicion(tag_id):
    # Verificar que el tag existe
    if not Tag.query.get(tag_id):
        return jsonify({"error": "El tag especificado no existe"}), 404
    
    ultima_posicion = Posicion.query.filter_by(tag_id=tag_id).order_by(desc(Posicion.timestamp)).first()
    
    if not ultima_posicion:
        return jsonify({"error": "No hay posiciones registradas para este tag"}), 404
    
    return jsonify(ultima_posicion.to_dict())



# Función de triangulación (se puede llamar desde el módulo de distancias)
def triangular_posicion(tag_id, anchor1_id, anchor1_dist, anchor2_id, anchor2_dist, anchor3_id, anchor3_dist):
    try:
        # Obtener las coordenadas de los anchors
        anchor1 = Anchor.query.get(anchor1_id)
        anchor2 = Anchor.query.get(anchor2_id)
        anchor3 = Anchor.query.get(anchor3_id)
        
        if not (anchor1 and anchor2 and anchor3):
            print(f"Error: No se encontraron todos los anchors ({anchor1_id}, {anchor2_id}, {anchor3_id})")
            return None
            
        # Verificar que todas las coordenadas son válidas
        if None in (anchor1.x, anchor1.y, anchor2.x, anchor2.y, anchor3.x, anchor3.y):
            print("Error: Coordenadas de anchors nulas")
            return None
            
        print(f"Anchor1 ({anchor1.nombre}): ({anchor1.x}, {anchor1.y}) dist: {anchor1_dist}")
        print(f"Anchor2 ({anchor2.nombre}): ({anchor2.x}, {anchor2.y}) dist: {anchor2_dist}")
        print(f"Anchor3 ({anchor3.nombre}): ({anchor3.x}, {anchor3.y}) dist: {anchor3_dist}")
        
        # Método basado en solución de ecuaciones lineales
        # Ecuaciones para trilateración: 
        # (x-x1)² + (y-y1)² = r1²
        # (x-x2)² + (y-y2)² = r2²
        # (x-x3)² + (y-y3)² = r3²
        
        # Restamos primera ecuación de las otras y resolvemos sistema lineal
        A = np.array([
            [2*(anchor2.x-anchor1.x), 2*(anchor2.y-anchor1.y)],
            [2*(anchor3.x-anchor1.x), 2*(anchor3.y-anchor1.y)]
        ])
        
        b = np.array([
            pow(anchor1_dist, 2) - pow(anchor2_dist, 2) - pow(anchor1.x, 2) + pow(anchor2.x, 2) - pow(anchor1.y, 2) + pow(anchor2.y, 2),
            pow(anchor1_dist, 2) - pow(anchor3_dist, 2) - pow(anchor1.x, 2) + pow(anchor3.x, 2) - pow(anchor1.y, 2) + pow(anchor3.y, 2)
        ])
        
        try:
            # Resolver sistema de ecuaciones
            position = np.linalg.solve(A, b)
            x, y = position[0], position[1]
            
            print(f"Posición calculada: ({x:.2f}, {y:.2f})")
            
            # Redondear a enteros para guardar en la base de datos
            x_int, y_int = int(round(x)), int(round(y))
            
            # Determinar zona (simplemente usamos la zona del anchor más cercano)
            zona_id = anchor1.zona_id
            
            # Crear nueva posición
            nueva_posicion = Posicion(
                tag_id=tag_id,
                x=x_int,
                y=y_int,
                zona_id=zona_id
            )
            
            db.session.add(nueva_posicion)
            db.session.commit()
            
            return nueva_posicion
            
        except np.linalg.LinAlgError:
            # Si el sistema no tiene solución única, usar método alternativo
            print("No se pudo resolver el sistema de ecuaciones. Usando método alternativo...")
            # Implementar método de minimización de errores aquí
            
            # Método simple: posición promedio ponderada por inverso de distancias
            total_weight = 1/anchor1_dist + 1/anchor2_dist + 1/anchor3_dist
            x = (anchor1.x/anchor1_dist + anchor2.x/anchor2_dist + anchor3.x/anchor3_dist) / total_weight
            y = (anchor1.y/anchor1_dist + anchor2.y/anchor2_dist + anchor3.y/anchor3_dist) / total_weight
            
            x_int, y_int = int(round(x)), int(round(y))
            
            zona_id = anchor1.zona_id
            
            nueva_posicion = Posicion(
                tag_id=tag_id,
                x=x_int,
                y=y_int,
                zona_id=zona_id
            )
            
            db.session.add(nueva_posicion)
            db.session.commit()
            
            return nueva_posicion
            
    except Exception as e:
        print(f"Error en triangulación: {str(e)}")
        traceback.print_exc()  # Imprime el traceback completo
        db.session.rollback()
        return None

# def triangular_posicion(tag_id, anchor1_id, anchor1_dist, anchor2_id, anchor2_dist, anchor3_id, anchor3_dist):
#     """
#     Calcula la posición (x,y) usando trilateración linealizada (mínimos cuadrados) 
#     dados tres anchors y sus distancias medidas.
#     Guarda la posición en la base de datos y retorna el objeto Posicion.
#     """
#     try:
#         # Recuperar anchors
#         anchor1 = Anchor.query.get(anchor1_id)
#         anchor2 = Anchor.query.get(anchor2_id)
#         anchor3 = Anchor.query.get(anchor3_id)
#         if not (anchor1 and anchor2 and anchor3):
#             print(f"Error: No se encontraron todos los anchors ({anchor1_id}, {anchor2_id}, {anchor3_id})")
#             return None
#         # Verificar coordenadas
#         if None in (anchor1.x, anchor1.y, anchor2.x, anchor2.y, anchor3.x, anchor3.y):
#             print("Error: Coordenadas de anchors nulas")
#             return None

#         print(f"Anchor1 ({anchor1.nombre}): ({anchor1.x}, {anchor1.y}) dist: {anchor1_dist}")
#         print(f"Anchor2 ({anchor2.nombre}): ({anchor2.x}, {anchor2.y}) dist: {anchor2_dist}")
#         print(f"Anchor3 ({anchor3.nombre}): ({anchor3.x}, {anchor3.y}) dist: {anchor3_dist}")

#         # Matriz A y vector b para la forma linealizada:
#         # (x-x1)^2+(y-y1)^2 - (x-xi)^2-(y-yi)^2 = di^2 - d1^2  --> 2*(xi-x1)x + 2*(yi-y1)y = (d1^2 - di^2) + (xi^2 - x1^2) + (yi^2 - y1^2)
#         A = np.array([
#             [2*(anchor2.x - anchor1.x), 2*(anchor2.y - anchor1.y)],
#             [2*(anchor3.x - anchor1.x), 2*(anchor3.y - anchor1.y)]
#         ])
#         b = np.array([
#             anchor1_dist**2 - anchor2_dist**2 + anchor2.x**2 - anchor1.x**2 + anchor2.y**2 - anchor1.y**2,
#             anchor1_dist**2 - anchor3_dist**2 + anchor3.x**2 - anchor1.x**2 + anchor3.y**2 - anchor1.y**2
#         ])

#         # Resolver por mínimos cuadrados linealizados
#         sol, residuals, rank, s = np.linalg.lstsq(A, b, rcond=None)
#         if rank < 2:
#             print("Sistema mal condicionado (rank < 2). Usando fallback de fallback ponderado...")
#             raise np.linalg.LinAlgError
#         x, y = sol
#         print(f"Posición linealizada: ({x:.2f}, {y:.2f})  |  residuals: {residuals}")

#         # Redondeo para guardar
#         x_int, y_int = int(round(x)), int(round(y))
#         zona_id = anchor1.zona_id  # o lógica de zona adicional

#         # Crear y guardar registro
#         nueva_posicion = Posicion(tag_id=tag_id, x=x_int, y=y_int, zona_id=zona_id)
#         db.session.add(nueva_posicion)
#         db.session.commit()
#         return nueva_posicion

#     except np.linalg.LinAlgError:
#         # Fallback: promedio ponderado inverso de distancias
#         total_w = 1/anchor1_dist + 1/anchor2_dist + 1/anchor3_dist
#         x = (anchor1.x/anchor1_dist + anchor2.x/anchor2_dist + anchor3.x/anchor3_dist) / total_w
#         y = (anchor1.y/anchor1_dist + anchor2.y/anchor2_dist + anchor3.y/anchor3_dist) / total_w
#         x_int, y_int = int(round(x)), int(round(y))
#         print(f"Posición fallback (promedio ponderado): ({x_int}, {y_int})")

#         nueva_posicion = Posicion(tag_id=tag_id, x=x_int, y=y_int, zona_id=anchor1.zona_id)
#         db.session.add(nueva_posicion)
#         db.session.commit()
#         return nueva_posicion

#     except Exception as e:
#         print(f"Error en triangulación: {e}")
#         traceback.print_exc()
#         db.session.rollback()
#         return None

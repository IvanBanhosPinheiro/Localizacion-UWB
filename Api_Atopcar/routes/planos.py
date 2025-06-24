from flask import Blueprint, request, jsonify
from extensions import db
from models.plano import Plano
from models.zona import Zona

plano_bp = Blueprint('planos', __name__, url_prefix='/api/planos')

# Obtener todos los planos (opcionalmente filtrados por zona)
@plano_bp.route('/', methods=['GET'])
def get_all_planos():
    zona_id = request.args.get('zona_id', type=int)
    query = Plano.query
    if zona_id:
        query = query.filter_by(zona_id=zona_id)
    planos = query.all()
    return jsonify([plano.to_dict() for plano in planos])

# Obtener un plano específico
@plano_bp.route('/<int:id>', methods=['GET'])
def get_plano(id):
    plano = Plano.query.get_or_404(id)
    return jsonify(plano.to_dict())

# Crear un nuevo plano
@plano_bp.route('', methods=['POST'])
@plano_bp.route('/', methods=['POST'])
def create_plano():
    data = request.get_json()
    nombre = data.get('nombre')
    zona_id = data.get('zona_id')
    svg = data.get('svg')

    # Validación obligatoria
    if not nombre or not svg or not zona_id:
        return jsonify({"error": "nombre, zona_id y svg son obligatorios"}), 400

    # Verificar que la zona existe
    if not Zona.query.get(zona_id):
        return jsonify({"error": "La zona especificada no existe"}), 400

    nuevo_plano = Plano(
        nombre=nombre,
        zona_id=zona_id,
        svg=svg
    )
    db.session.add(nuevo_plano)
    db.session.commit()
    return jsonify(nuevo_plano.to_dict()), 201

# Actualizar un plano
@plano_bp.route('/<int:id>', methods=['PUT'])
def update_plano(id):
    plano = Plano.query.get_or_404(id)
    data = request.get_json()

    if 'nombre' in data:
        plano.nombre = data['nombre']
    if 'zona_id' in data:
        if not Zona.query.get(data['zona_id']):
            return jsonify({"error": "La zona especificada no existe"}), 400
        plano.zona_id = data['zona_id']
    if 'svg' in data:
        plano.svg = data['svg']

    db.session.commit()
    return jsonify(plano.to_dict())

# Eliminar un plano
@plano_bp.route('/<int:id>', methods=['DELETE'])
def delete_plano(id):
    plano = Plano.query.get_or_404(id)
    db.session.delete(plano)
    db.session.commit()
    return '', 204

from extensions import db

class Zona(db.Model):
    __tablename__ = 'zonas'
    
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    nombre = db.Column(db.String(50), nullable=False)
    tipo = db.Column(db.String(20))
    color_hex = db.Column(db.String(7))
    taller_id = db.Column(db.Integer, db.ForeignKey('talleres.id'))
    
    # Relación
    taller = db.relationship('Taller', backref=db.backref('zonas', lazy=True))

    # Lista de tipos permitidos según el constraint de la tabla SQL
    TIPOS_PERMITIDOS = ['entrada', 'lavado', 'espera', 'salida', 'elevador', 'otros']

    def __init__(self, nombre=None, tipo=None, color_hex=None, taller_id=None):
        self.nombre = nombre
        # Si tipo no es válido, asigna 'otros'
        self.tipo = tipo if tipo in self.TIPOS_PERMITIDOS else 'otros'
        self.color_hex = color_hex
        self.taller_id = taller_id

    def to_dict(self):
        return {
            'id': self.id,
            'nombre': self.nombre,
            'tipo': self.tipo,
            'color_hex': self.color_hex,
            'taller_id': self.taller_id
        }
    
    def __repr__(self):
        return f'<Zona {self.id}: {self.nombre}>'

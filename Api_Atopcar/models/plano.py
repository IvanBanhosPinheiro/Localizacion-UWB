from extensions import db

class Plano(db.Model):
    __tablename__ = 'planos'

    id = db.Column(db.BigInteger, primary_key=True, autoincrement=True)
    zona_id = db.Column(db.Integer, db.ForeignKey('zonas.id'), nullable=False)
    nombre = db.Column(db.String(100), nullable=False)
    svg = db.Column(db.Text, nullable=False)
    creado = db.Column(db.DateTime, server_default=db.func.now())

    # Relación con zona
    zona = db.relationship('Zona', backref=db.backref('planos', lazy=True))

    def __init__(self, nombre=None, zona_id=None, svg=None):
        self.nombre = nombre
        self.zona_id = zona_id
        self.svg = svg

    def to_dict(self):
        return {
            'id': self.id,
            'zona_id': self.zona_id,
            'nombre': self.nombre,
            'svg': self.svg,
            'creado': self.creado.isoformat() if self.creado else None
        }
    
    def __repr__(self):
        return f'<Plano {self.id}: {self.nombre}>'

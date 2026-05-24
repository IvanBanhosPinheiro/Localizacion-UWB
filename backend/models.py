from sqlalchemy import Column, Integer, String, Boolean, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func
from database import Base

class Usuario(Base):
    __tablename__ = "usuarios"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, nullable=False, index=True)
    password_hash = Column(Text, nullable=False)
    nombre_completo = Column(String(100))
    rol = Column(String(20), nullable=False) # admin, recepcionista, mecanico, supervisor
    activo = Column(Boolean, default=True)

    def to_dict(self):
        return {
            "id": self.id,
            "username": self.username,
            "nombre_completo": self.nombre_completo,
            "rol": self.rol,
            "activo": self.activo
        }

class Taller(Base):
    __tablename__ = "talleres"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(50), nullable=False)
    svg_plano = Column(Text, nullable=True)
    creado_en = Column(DateTime, server_default=func.now())

    zonas = relationship("Zona", back_populates="taller", cascade="all, delete-orphan")
    anchors = relationship("Anchor", back_populates="taller")

    def to_dict(self):
        return {
            "id": self.id,
            "nombre": self.nombre,
            "svg_plano": self.svg_plano,
            "creado_en": self.creado_en.isoformat() if self.creado_en else None
        }

class Zona(Base):
    __tablename__ = "zonas"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(50), nullable=False)
    tipo = Column(String(20)) # entrada, lavado, espera, salida, elevador, otros
    color_hex = Column(String(7))
    taller_id = Column(Integer, ForeignKey("talleres.id", ondelete="CASCADE"), nullable=False)

    taller = relationship("Taller", back_populates="zonas")
    anchors = relationship("Anchor", back_populates="zona")
    posiciones = relationship("Posicion", back_populates="zona")

    def to_dict(self):
        return {
            "id": self.id,
            "nombre": self.nombre,
            "tipo": self.tipo,
            "color_hex": self.color_hex,
            "taller_id": self.taller_id
        }

class Anchor(Base):
    __tablename__ = "anchors"

    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String(50))
    mac = Column(String(50), unique=True, nullable=False, index=True)
    x = Column(Integer, nullable=True)
    y = Column(Integer, nullable=True)
    z_coordenada = Column(Integer, default=300) # Altura física del anchor en cm
    canal_rf = Column(String(10))
    zona_id = Column(Integer, ForeignKey("zonas.id", ondelete="SET NULL"), nullable=True)
    taller_id = Column(Integer, ForeignKey("talleres.id", ondelete="SET NULL"), nullable=True)
    activo = Column(Boolean, default=True)

    zona = relationship("Zona", back_populates="anchors")
    taller = relationship("Taller", back_populates="anchors")
    mediciones = relationship("MedicionRaw", back_populates="anchor", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "nombre": self.nombre,
            "mac": self.mac,
            "x": self.x,
            "y": self.y,
            "z_coordenada": self.z_coordenada,
            "canal_rf": self.canal_rf,
            "zona_id": self.zona_id,
            "taller_id": self.taller_id,
            "activo": self.activo
        }

class Tag(Base):
    __tablename__ = "tags"

    id = Column(Integer, primary_key=True, index=True)
    codigo = Column(String(10), unique=True, nullable=False, index=True)
    mac = Column(String(50), unique=True, nullable=False, index=True)
    estado = Column(String(20), nullable=False) # libre, asignado, en_prueba, fuera_de_servicio
    bateria = Column(Integer, default=100)
    sleep_interval = Column(Integer, default=900) # En segundos
    ultima_comunicacion = Column(DateTime, server_default=func.now(), onupdate=func.now())
    observaciones = Column(Text, nullable=True)

    vehiculo = relationship("Vehiculo", uselist=False, back_populates="tag")
    posiciones = relationship("Posicion", back_populates="tag", cascade="all, delete-orphan")
    mediciones = relationship("MedicionRaw", back_populates="tag", cascade="all, delete-orphan")
    alertas = relationship("Alerta", back_populates="tag", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "codigo": self.codigo,
            "mac": self.mac,
            "estado": self.estado,
            "bateria": self.bateria,
            "sleep_interval": self.sleep_interval,
            "ultima_comunicacion": self.ultima_comunicacion.isoformat() if self.ultima_comunicacion else None,
            "observaciones": self.observaciones
        }

class Vehiculo(Base):
    __tablename__ = "vehiculos"

    id = Column(Integer, primary_key=True, index=True)
    matricula = Column(String(20), nullable=True)
    bastidor = Column(String(50), unique=True, nullable=True, index=True)
    referencia = Column(String(100), nullable=True)
    tag_id = Column(Integer, ForeignKey("tags.id", ondelete="SET NULL"), unique=True, nullable=True)
    estado = Column(String(20), default="activo") # activo, entregado, baja

    tag = relationship("Tag", back_populates="vehiculo")
    alertas = relationship("Alerta", back_populates="vehiculo")

    def to_dict(self):
        return {
            "id": self.id,
            "matricula": self.matricula,
            "bastidor": self.bastidor,
            "referencia": self.referencia,
            "tag_id": self.tag_id,
            "estado": self.estado
        }

class Posicion(Base):
    __tablename__ = "posiciones"

    id = Column(Integer, primary_key=True, index=True)
    tag_id = Column(Integer, ForeignKey("tags.id", ondelete="CASCADE"), nullable=False)
    x = Column(Integer, nullable=False)
    y = Column(Integer, nullable=False)
    zona_id = Column(Integer, ForeignKey("zonas.id", ondelete="SET NULL"), nullable=True)
    timestamp = Column(DateTime, server_default=func.now())

    tag = relationship("Tag", back_populates="posiciones")
    zona = relationship("Zona", back_populates="posiciones")

    def to_dict(self):
        return {
            "id": self.id,
            "tag_id": self.tag_id,
            "x": self.x,
            "y": self.y,
            "zona_id": self.zona_id,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None
        }

class MedicionRaw(Base):
    __tablename__ = "mediciones_raw"

    id = Column(Integer, primary_key=True, index=True)
    tag_id = Column(Integer, ForeignKey("tags.id", ondelete="CASCADE"), nullable=False)
    anchor_id = Column(Integer, ForeignKey("anchors.id", ondelete="CASCADE"), nullable=False)
    distancia = Column(Float, nullable=False) # Distancia medida 3D en cm
    timestamp = Column(DateTime, server_default=func.now())

    tag = relationship("Tag", back_populates="mediciones")
    anchor = relationship("Anchor", back_populates="mediciones")

    def to_dict(self):
        return {
            "id": self.id,
            "tag_id": self.tag_id,
            "anchor_id": self.anchor_id,
            "distancia": self.distancia,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None
        }

class Alerta(Base):
    __tablename__ = "alertas"

    id = Column(Integer, primary_key=True, index=True)
    tag_id = Column(Integer, ForeignKey("tags.id", ondelete="CASCADE"), nullable=True)
    vehiculo_id = Column(Integer, ForeignKey("vehiculos.id", ondelete="SET NULL"), nullable=True)
    tipo = Column(String(30), nullable=False) # desconexion, bateria_baja, fuera_de_area, otros
    descripcion = Column(Text, nullable=True)
    timestamp = Column(DateTime, server_default=func.now())
    leido = Column(Boolean, default=False)

    tag = relationship("Tag", back_populates="alertas")
    vehiculo = relationship("Vehiculo", back_populates="alertas")

    def to_dict(self):
        return {
            "id": self.id,
            "tag_id": self.tag_id,
            "vehiculo_id": self.vehiculo_id,
            "tipo": self.tipo,
            "descripcion": self.descripcion,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "leido": self.leido
        }

class Plano(Base):
    __tablename__ = "planos"

    id = Column(Integer, primary_key=True, index=True)
    zona_id = Column(Integer, ForeignKey("zonas.id", ondelete="CASCADE"), nullable=False)
    nombre = Column(String(100), nullable=False)
    svg = Column(Text, nullable=False)
    creado = Column(DateTime, server_default=func.now())

    zona = relationship("Zona")

    def to_dict(self):
        return {
            "id": self.id,
            "zona_id": self.zona_id,
            "nombre": self.nombre,
            "svg": self.svg,
            "creado": self.creado.isoformat() if self.creado else None
        }


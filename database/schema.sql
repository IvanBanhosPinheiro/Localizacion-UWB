-- Creación de la base de datos (Ejecutar en postgres)
-- CREATE DATABASE atopcar;
-- \c atopcar;

-- Tabla de usuarios del sistema
CREATE TABLE usuarios (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  nombre_completo VARCHAR(100),
  rol VARCHAR(20) CHECK (rol IN ('admin', 'recepcionista', 'mecanico', 'supervisor')) NOT NULL,
  activo BOOLEAN DEFAULT TRUE
);

-- Tabla de talleres
CREATE TABLE talleres (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL,
  svg_plano TEXT,
  creado_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de zonas dentro de un taller
CREATE TABLE zonas (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50) NOT NULL,
  tipo VARCHAR(20) CHECK (tipo IN ('entrada', 'lavado', 'espera', 'salida', 'elevador', 'otros')),
  color_hex VARCHAR(7),
  taller_id INT REFERENCES talleres(id) ON DELETE CASCADE
);

-- Tabla de anchors (anclas fijas con coordenada Z de altura)
CREATE TABLE anchors (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(50),
  mac VARCHAR(50) UNIQUE NOT NULL,
  x INT,
  y INT,
  z_coordenada INT DEFAULT 300, -- Altura en centímetros por defecto (3 metros)
  canal_rf VARCHAR(10),
  zona_id INT REFERENCES zonas(id) ON DELETE SET NULL,
  taller_id INT REFERENCES talleres(id) ON DELETE SET NULL,
  activo BOOLEAN DEFAULT TRUE
);

-- Tabla de tags (dispositivos móviles asignados a vehículos)
CREATE TABLE tags (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(10) UNIQUE NOT NULL,  -- T0001, etc.
  mac VARCHAR(50) UNIQUE NOT NULL,
  estado VARCHAR(20) CHECK (estado IN ('libre', 'asignado', 'en_prueba', 'fuera_de_servicio')) NOT NULL,
  bateria INT DEFAULT 100,
  sleep_interval INT DEFAULT 900, -- Intervalo de sueño en segundos por defecto (15 min)
  ultima_comunicacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  observaciones TEXT
);

-- Tabla de vehículos
CREATE TABLE vehiculos (
  id SERIAL PRIMARY KEY,
  matricula VARCHAR(20),
  bastidor VARCHAR(50) UNIQUE,
  referencia VARCHAR(100),
  tag_id INT UNIQUE REFERENCES tags(id) ON DELETE SET NULL,
  estado VARCHAR(20) CHECK (estado IN ('activo', 'entregado', 'baja')) DEFAULT 'activo'
);

-- Tabla de posiciones (histórico de ubicaciones trilateradas en 2D)
CREATE TABLE posiciones (
  id SERIAL PRIMARY KEY,
  tag_id INT REFERENCES tags(id) ON DELETE CASCADE,
  x INT NOT NULL,
  y INT NOT NULL,
  zona_id INT REFERENCES zonas(id) ON DELETE SET NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla para almacenar mediciones de distancia individuales (Gateway de anclas)
CREATE TABLE mediciones_raw (
  id SERIAL PRIMARY KEY,
  tag_id INT REFERENCES tags(id) ON DELETE CASCADE,
  anchor_id INT REFERENCES anchors(id) ON DELETE CASCADE,
  distancia FLOAT NOT NULL, -- Distancia directa en cm (3D slant range)
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tabla de alertas
CREATE TABLE alertas (
  id SERIAL PRIMARY KEY,
  tag_id INT REFERENCES tags(id) ON DELETE CASCADE,
  vehiculo_id INT REFERENCES vehiculos(id) ON DELETE SET NULL,
  tipo VARCHAR(30) CHECK (tipo IN ('desconexion', 'bateria_baja', 'fuera_de_area', 'otros')),
  descripcion TEXT,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  leido BOOLEAN DEFAULT FALSE
);

-- Tabla de planos (Plantillas de layouts SVG asociadas a zonas)
CREATE TABLE planos (
  id SERIAL PRIMARY KEY,
  zona_id INT NOT NULL REFERENCES zonas(id) ON DELETE CASCADE,
  nombre VARCHAR(100) NOT NULL,
  svg TEXT NOT NULL,
  creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

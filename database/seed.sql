-- Insertar taller central
INSERT INTO talleres (nombre) VALUES ('Taller Central');

-- Insertar zona de trabajo asociada al taller
INSERT INTO zonas (nombre, tipo, color_hex, taller_id)
VALUES ('Zona Espera', 'espera', '#FFA500', 1);

-- Insertar anclas fijas (con coordenadas en cm y altura Z)
-- Asumimos un plano de 10x6 metros (1000x600 cm)
INSERT INTO anchors (nombre, mac, x, y, z_coordenada, canal_rf, taller_id, zona_id, activo)
VALUES 
('5BA3', '34:6A:86:00:12:FF:5B:A3', 10, 10, 300, '5', 1, 1, TRUE),
('2219', '28:FF:0C:01:7F:4E:22:19', 990, 10, 300, '5', 1, 1, TRUE),
('234B', '9C:DA:3E:FF:FE:80:23:4B', 445, 590, 300, '5', 1, 1, TRUE);

-- Insertar tags móviles (con sleep_interval configurado en segundos)
INSERT INTO tags (codigo, mac, estado, bateria, sleep_interval, observaciones)
VALUES 
('T0001', 'C8:2C:2A:FF:FE:11:06:5E', 'libre', 100, 900, 'Tag en parabrisas, asignado a 6A34'),
('T0002', 'C7:3C:2A:FF:FE:11:03:4A', 'libre', 95, 900, 'Tag en espejo, asignado a FF28'),
('T0003', 'C6:4C:2A:FF:FE:11:16:2B', 'libre', 80, 1800, 'Tag de prueba de batería baja');

-- Insertar usuarios administrativos
-- Nota: En producción, estas contraseñas deben estar hasheadas con bcrypt.
INSERT INTO usuarios (username, password_hash, nombre_completo, rol, activo)
VALUES 
('admin', '$2b$12$R6aC7U6WwR61R6R6R6R6Re2V9.z5Wz.WzWzWzWzWzWzWzWzWzWzWz', 'Ana Administradora', 'admin', TRUE),
('recepcion', '$2b$12$R6aC7U6WwR61R6R6R6R6Re2V9.z5Wz.WzWzWzWzWzWzWzWzWzWzWz', 'Rosa Recepcionista', 'recepcionista', TRUE),
('mecanico', '$2b$12$R6aC7U6WwR61R6R6R6R6Re2V9.z5Wz.WzWzWzWzWzWzWzWzWzWzWz', 'Mario Mecánico', 'mecanico', TRUE);

-- Insertar vehículo de prueba sin tag inicialmente
INSERT INTO vehiculos (matricula, bastidor, referencia, tag_id, estado)
VALUES ('1255-ABC', 'VF7N1XYZ987654123', 'Citroën C4 azul', NULL, 'activo');

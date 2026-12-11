-- SaludAgenda - esquema inicial para la migración a MySQL
CREATE DATABASE IF NOT EXISTS saludagenda
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE saludagenda;

CREATE TABLE IF NOT EXISTS usuarios (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(70) NOT NULL,
  correo VARCHAR(150) NOT NULL UNIQUE,
  contrasena VARCHAR(255) NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS citas (
  id CHAR(36) PRIMARY KEY,
  usuario_id INT UNSIGNED NOT NULL,
  paciente VARCHAR(70) NOT NULL,
  especialidad VARCHAR(80) NOT NULL,
  profesional VARCHAR(100) NOT NULL,
  fecha DATE NOT NULL,
  hora TIME NOT NULL,
  observaciones VARCHAR(180) NULL,
  estado ENUM('Pendiente', 'Confirmada') NOT NULL DEFAULT 'Pendiente',
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_citas_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT uq_cita_profesional_horario UNIQUE (usuario_id, profesional, fecha, hora)
);

CREATE INDEX idx_citas_usuario_fecha ON citas (usuario_id, fecha, hora);

-- Datos ficticios para la demostración académica (opcional)
INSERT INTO usuarios (nombre, correo, contrasena)
VALUES ('Usuario de prueba', 'prueba@saludagenda.local', 'demo1234')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

-- Ejecutar una sola vez sobre una base saludagenda ya creada.
USE saludagenda;

CREATE TABLE IF NOT EXISTS especialidades (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(80) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS profesionales (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  especialidad_id INT UNSIGNED NOT NULL,
  CONSTRAINT fk_profesionales_especialidad FOREIGN KEY (especialidad_id) REFERENCES especialidades(id),
  CONSTRAINT uq_profesional_especialidad UNIQUE (nombre, especialidad_id)
);

INSERT INTO especialidades (nombre) VALUES
  ('Medicina general'), ('Odontología'), ('Psicología'), ('Pediatría'), ('Dermatología')
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

INSERT INTO profesionales (nombre, especialidad_id)
SELECT datos.nombre, e.id
FROM (
  SELECT 'Dra. Camila Ruiz' nombre, 'Medicina general' especialidad
  UNION ALL SELECT 'Dr. Andrés Herrera', 'Medicina general'
  UNION ALL SELECT 'Dra. Valentina Rojas', 'Odontología'
  UNION ALL SELECT 'Dr. Felipe Mora', 'Odontología'
  UNION ALL SELECT 'Dra. Laura Méndez', 'Psicología'
  UNION ALL SELECT 'Dr. Santiago Gil', 'Psicología'
  UNION ALL SELECT 'Dra. Natalia Castro', 'Pediatría'
  UNION ALL SELECT 'Dr. Mateo León', 'Pediatría'
  UNION ALL SELECT 'Dra. Paula Torres', 'Dermatología'
  UNION ALL SELECT 'Dr. Juan David López', 'Dermatología'
) datos JOIN especialidades e ON e.nombre = datos.especialidad
ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);

ALTER TABLE citas ADD COLUMN especialidad_id INT UNSIGNED NULL;
ALTER TABLE citas ADD COLUMN profesional_id INT UNSIGNED NULL;

UPDATE citas c
JOIN especialidades e ON e.nombre = c.especialidad
JOIN profesionales p ON p.nombre = c.profesional AND p.especialidad_id = e.id
SET c.especialidad_id = e.id, c.profesional_id = p.id;

ALTER TABLE citas ADD CONSTRAINT fk_citas_especialidad FOREIGN KEY (especialidad_id) REFERENCES especialidades(id);
ALTER TABLE citas ADD CONSTRAINT fk_citas_profesional FOREIGN KEY (profesional_id) REFERENCES profesionales(id);

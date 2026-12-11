const path = require('node:path');
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
const port = Number(process.env.PORT || 3000);
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'saludagenda',
  waitForConnections: true,
  connectionLimit: 5,
});

app.use(cors());
app.use(express.json());
app.use(express.static(__dirname));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, database: 'saludagenda' });
  } catch (error) {
    res.status(503).json({ ok: false, message: 'No se pudo conectar con MySQL.' });
  }
});

app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ message: 'Todos los campos son obligatorios.' });
  try {
    const [result] = await pool.execute(
      'INSERT INTO usuarios (nombre, correo, contrasena) VALUES (?, LOWER(?), ?)',
      [name.trim(), email.trim(), password]
    );
    res.status(201).json({ id: result.insertId, name: name.trim(), email: email.trim().toLowerCase() });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Ya existe una cuenta con ese correo.' });
    res.status(500).json({ message: 'No se pudo crear la cuenta.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  const [rows] = await pool.execute(
    'SELECT id, nombre AS name, correo AS email FROM usuarios WHERE correo = LOWER(?) AND contrasena = ?',
    [email, password]
  );
  if (!rows.length) return res.status(401).json({ message: 'Correo o contraseña incorrectos.' });
  res.json(rows[0]);
});

app.get('/api/appointments', async (req, res) => {
  const [rows] = await pool.execute(
    `SELECT c.id, c.usuario_id AS userId, u.correo AS userEmail, c.paciente AS patient, c.especialidad AS specialty,
            c.profesional AS doctor, DATE_FORMAT(c.fecha, '%Y-%m-%d') AS date,
            TIME_FORMAT(c.hora, '%H:%i') AS time, c.observaciones AS notes, c.estado AS status
       FROM citas c JOIN usuarios u ON u.id = c.usuario_id
      WHERE c.usuario_id = ? ORDER BY c.fecha, c.hora`,
    [req.query.userId]
  );
  res.json(rows);
});

app.put('/api/appointments/:id', async (req, res) => {
  const a = req.body;
  try {
    const [result] = await pool.execute(
      `UPDATE citas SET especialidad_id = (SELECT id FROM especialidades WHERE nombre = ?),
                        profesional_id = (SELECT id FROM profesionales WHERE nombre = ?),
                        paciente = ?, especialidad = ?, profesional = ?, fecha = ?, hora = ?, observaciones = ?, estado = ?
       WHERE id = ? AND usuario_id = ?`,
      [a.specialty, a.doctor, a.patient, a.specialty, a.doctor, a.date, a.time, a.notes || null, a.status || 'Pendiente', a.id, a.userId]
    );
    if (!result.affectedRows) return res.status(404).json({ message: 'Cita no encontrada.' });
    res.json(a);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Ese profesional ya tiene una cita en ese horario.' });
    res.status(500).json({ message: 'No se pudo actualizar la cita.' });
  }
});

app.delete('/api/appointments/:id', async (req, res) => {
  const [result] = await pool.execute(
    'DELETE FROM citas WHERE id = ? AND usuario_id = ?',
    [req.params.id, req.query.userId]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Cita no encontrada.' });
  res.status(204).end();
});

app.post('/api/appointments', async (req, res) => {
  const a = req.body;
  try {
    await pool.execute(
      `INSERT INTO citas (id, usuario_id, especialidad_id, profesional_id, paciente, especialidad, profesional, fecha, hora, observaciones, estado)
       VALUES (?, ?, (SELECT id FROM especialidades WHERE nombre = ?),
                    (SELECT id FROM profesionales WHERE nombre = ?), ?, ?, ?, ?, ?, ?, ?)`,
      [a.id, a.userId, a.specialty, a.doctor, a.patient, a.specialty, a.doctor, a.date, a.time, a.notes || null, a.status || 'Pendiente']
    );
    res.status(201).json(a);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Ese profesional ya tiene una cita en ese horario.' });
    res.status(500).json({ message: 'No se pudo guardar la cita.' });
  }
});

app.listen(port, () => console.log(`SaludAgenda disponible en http://localhost:${port}`));

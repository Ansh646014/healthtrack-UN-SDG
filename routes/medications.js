const express = require('express');
const router  = express.Router();
const db      = require('../config/database');
const auth    = require('../middleware/auth');

// GET /api/medications
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM medications WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/medications
router.post('/', auth, async (req, res) => {
  try {
    const { name, dosage, frequency, time_of_day, start_date, end_date, notes } = req.body;
    if (!name || !dosage || !frequency || !time_of_day || !start_date)
      return res.status(400).json({ error: 'name, dosage, frequency, time_of_day and start_date are required.' });
    const [result] = await db.execute(
      'INSERT INTO medications (user_id, name, dosage, frequency, time_of_day, start_date, end_date, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, name, dosage, frequency, time_of_day, start_date, end_date || null, notes || null]
    );
    res.status(201).json({ message: 'Medication added.', id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/medications/:id
router.patch('/:id', auth, async (req, res) => {
  try {
    const { name, dosage, frequency, time_of_day, start_date, end_date, notes, is_active } = req.body;
    await db.execute(
      'UPDATE medications SET name=?, dosage=?, frequency=?, time_of_day=?, start_date=?, end_date=?, notes=?, is_active=? WHERE id=? AND user_id=?',
      [name, dosage, frequency, time_of_day, start_date, end_date || null, notes || null, is_active ?? 1, req.params.id, req.user.id]
    );
    res.json({ message: 'Medication updated.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/medications/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await db.execute('DELETE FROM medications WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Medication deleted.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/medications/logs
router.get('/logs', auth, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT ml.*, m.name AS med_name, m.dosage
       FROM medication_logs ml
       JOIN medications m ON ml.medication_id = m.id
       WHERE ml.user_id = ?
       ORDER BY ml.log_date DESC, ml.created_at DESC
       LIMIT 100`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/medications/logs
router.post('/logs', auth, async (req, res) => {
  try {
    const { medication_id, status, log_date, log_time, notes } = req.body;
    if (!medication_id || !status || !log_date)
      return res.status(400).json({ error: 'medication_id, status and log_date are required.' });
    const [result] = await db.execute(
      'INSERT INTO medication_logs (medication_id, user_id, status, log_date, log_time, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [medication_id, req.user.id, status, log_date, log_time || null, notes || null]
    );
    res.status(201).json({ message: 'Log saved.', id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

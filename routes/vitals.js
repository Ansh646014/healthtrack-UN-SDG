const express = require('express');
const router  = express.Router();
const db      = require('../config/database');
const auth    = require('../middleware/auth');

// GET /api/vitals — List vitals for authenticated user
router.get('/', auth, async (req, res) => {
  try {
    const { type } = req.query;
    let query = 'SELECT * FROM health_vitals WHERE user_id = ?';
    const params = [req.user.id];
    if (type && type !== 'all') {
      query += ' AND vital_type = ?';
      params.push(type);
    }
    query += ' ORDER BY recorded_at DESC';
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/vitals — Record a new vital
router.post('/', auth, async (req, res) => {
  try {
    const { vital_type, value1, value2, unit, recorded_at, notes } = req.body;
    if (!vital_type || !value1 || !unit || !recorded_at)
      return res.status(400).json({ error: 'vital_type, value1, unit and recorded_at are required.' });

    const [result] = await db.execute(
      'INSERT INTO health_vitals (user_id, vital_type, value1, value2, unit, recorded_at, notes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, vital_type, value1, value2 || null, unit, recorded_at, notes || null]
    );
    res.status(201).json({ message: 'Vital recorded successfully.', id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/vitals/:id — Delete a vital record
router.delete('/:id', auth, async (req, res) => {
  try {
    await db.execute('DELETE FROM health_vitals WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ message: 'Vital deleted.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

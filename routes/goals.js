const express = require('express');
const router  = express.Router();
const db      = require('../config/database');
const auth    = require('../middleware/auth');

// GET /api/goals
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.execute('SELECT * FROM health_goals WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/goals
router.post('/', auth, async (req, res) => {
  try {
    const { goal_type, description, target_value, target_date } = req.body;
    if (!goal_type || !description)
      return res.status(400).json({ error: 'goal_type and description are required.' });
    const [result] = await db.execute(
      'INSERT INTO health_goals (user_id, goal_type, description, target_value, target_date) VALUES (?, ?, ?, ?, ?)',
      [req.user.id, goal_type, description, target_value || null, target_date || null]
    );
    res.status(201).json({ message: 'Goal added successfully.', id: result.insertId });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/goals/:id
router.patch('/:id', auth, async (req, res) => {
  try {
    const { goal_type, description, target_value, target_date, status } = req.body;
    await db.execute(
      'UPDATE health_goals SET goal_type=?, description=?, target_value=?, target_date=?, status=? WHERE id=? AND user_id=?',
      [goal_type, description, target_value || null, target_date || null, status, req.params.id, req.user.id]
    );
    res.json({ message: 'Goal updated.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// DELETE /api/goals/:id
router.delete('/:id', auth, async (req, res) => {
  try {
    await db.execute('DELETE FROM health_goals WHERE id=? AND user_id=?', [req.params.id, req.user.id]);
    res.json({ message: 'Goal deleted.' });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;

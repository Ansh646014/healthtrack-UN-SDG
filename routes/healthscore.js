const express = require('express');
const router  = express.Router();
const db      = require('../config/database');
const auth    = require('../middleware/auth');

// GET /api/healthscore — Calculate overall health score
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.id;

    // Fetch latest reading of each vital type
    const [bpRows]    = await db.execute(`SELECT value1, value2 FROM health_vitals WHERE user_id=? AND vital_type='blood_pressure' ORDER BY recorded_at DESC LIMIT 1`, [userId]);
    const [sugarRows] = await db.execute(`SELECT value1 FROM health_vitals WHERE user_id=? AND vital_type='blood_sugar'    ORDER BY recorded_at DESC LIMIT 1`, [userId]);
    const [wtRows]    = await db.execute(`SELECT value1 FROM health_vitals WHERE user_id=? AND vital_type='weight'         ORDER BY recorded_at DESC LIMIT 1`, [userId]);
    const [userRows]  = await db.execute(`SELECT age, height FROM users WHERE id=?`, [userId]);

    // Medication adherence over last 7 days
    const [logRows] = await db.execute(
      `SELECT status, COUNT(*) AS cnt FROM medication_logs
       WHERE user_id=? AND log_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
       GROUP BY status`,
      [userId]
    );

    let score = 0;
    const breakdown = {};
    const warnings  = [];
    const advice    = [];

    // ── Blood Pressure (25 pts) ──────────────────────────────
    if (bpRows.length > 0) {
      const sys = parseFloat(bpRows[0].value1);
      const dia = parseFloat(bpRows[0].value2);
      breakdown.bp = { sys, dia };

      if (sys < 120 && dia < 80) {
        score += 25; breakdown.bp.status = 'Normal';
      } else if (sys < 130 && dia < 80) {
        score += 18; breakdown.bp.status = 'Elevated';
        warnings.push('Blood pressure is slightly elevated.');
        advice.push('Reduce sodium intake and aim for 30 minutes of walking daily.');
      } else if (sys < 140 || dia < 90) {
        score += 10; breakdown.bp.status = 'High-1';
        warnings.push('Stage 1 high blood pressure detected.');
        advice.push('Consult your doctor. Reduce stress and follow a DASH diet.');
      } else {
        score += 0; breakdown.bp.status = 'High-2';
        warnings.push('Blood pressure is critically high! ⚠️');
        advice.push('Seek medical attention immediately. Avoid salt, caffeine, and alcohol.');
      }
    } else {
      breakdown.bp = { status: 'Not Recorded' };
      advice.push('Record your blood pressure to include it in your health score.');
    }

    // ── Blood Sugar (25 pts) ─────────────────────────────────
    if (sugarRows.length > 0) {
      const sugar = parseFloat(sugarRows[0].value1);
      breakdown.sugar = { value: sugar };

      if (sugar >= 70 && sugar <= 99) {
        score += 25; breakdown.sugar.status = 'Normal';
      } else if (sugar >= 100 && sugar <= 125) {
        score += 15; breakdown.sugar.status = 'Pre-Diabetic';
        warnings.push(`Blood sugar ${sugar} mg/dL is in the pre-diabetic range.`);
        advice.push('Reduce sugar and refined carbs. Get regular checkups.');
      } else if (sugar > 125) {
        score += 5; breakdown.sugar.status = 'High';
        warnings.push(`Blood sugar ${sugar} mg/dL is high. ⚠️`);
        advice.push('Consult a doctor. Follow a low-sugar diet and increase physical activity.');
      } else {
        score += 5; breakdown.sugar.status = 'Low';
        warnings.push(`Blood sugar ${sugar} mg/dL is low — hypoglycemia risk.`);
        advice.push('Have a small snack with fast-acting carbs. Consult your doctor.');
      }
    } else {
      breakdown.sugar = { status: 'Not Recorded' };
      advice.push('Record your blood sugar level to include it in your health score.');
    }

    // ── BMI / Weight (25 pts) ────────────────────────────────
    const userInfo = userRows[0] || {};
    if (wtRows.length > 0 && userInfo.height) {
      const wt  = parseFloat(wtRows[0].value1);
      const ht  = parseFloat(userInfo.height) / 100;
      const bmi = wt / (ht * ht);
      breakdown.bmi = { value: bmi.toFixed(1), weight: wt };

      if (bmi >= 18.5 && bmi < 25) {
        score += 25; breakdown.bmi.status = 'Normal';
      } else if (bmi >= 25 && bmi < 30) {
        score += 15; breakdown.bmi.status = 'Overweight';
        warnings.push(`BMI ${bmi.toFixed(1)} is in the overweight range.`);
        advice.push('Try 45 minutes of cardio daily. Focus on portion control.');
      } else if (bmi >= 30) {
        score += 5; breakdown.bmi.status = 'Obese';
        warnings.push(`BMI ${bmi.toFixed(1)} is in the obese range. ⚠️`);
        advice.push('Consult a dietitian. A low-carb diet and regular exercise are essential.');
      } else {
        score += 10; breakdown.bmi.status = 'Underweight';
        warnings.push(`BMI ${bmi.toFixed(1)} — you are underweight.`);
        advice.push('Increase protein and calorie intake. Ask your doctor for a weight gain plan.');
      }
    } else {
      breakdown.bmi = { status: 'Height not set' };
      advice.push('Set your height in your profile to enable BMI tracking.');
    }

    // ── Medication Adherence (25 pts) ────────────────────────
    let taken = 0, total = 0;
    logRows.forEach(r => {
      total += parseInt(r.cnt);
      if (r.status === 'taken') taken += parseInt(r.cnt);
    });
    const adherence = total > 0 ? Math.round((taken / total) * 100) : null;
    breakdown.adherence = { taken, total, percent: adherence };

    if (adherence === null) {
      breakdown.adherence.status = 'No Logs';
      advice.push('Start logging your medication intake to track adherence.');
    } else if (adherence >= 90) {
      score += 25; breakdown.adherence.status = 'Excellent';
    } else if (adherence >= 70) {
      score += 15; breakdown.adherence.status = 'Good';
      advice.push('Medication adherence could be improved. Try setting daily reminders.');
    } else {
      score += 5; breakdown.adherence.status = 'Poor';
      warnings.push('You are missing medications frequently!');
      advice.push('Use a pill reminder app. Ask your doctor if your schedule needs adjustment.');
    }

    // ── Grade ────────────────────────────────────────────────
    let grade, gradeColor, summary;
    if (score >= 85) {
      grade = 'A'; gradeColor = '#10b981';
      summary = 'Excellent health! You are doing a great job. Keep it up! 🌟';
    } else if (score >= 65) {
      grade = 'B'; gradeColor = '#3b82f6';
      summary = 'Good health! A few improvements will get you to the top. 👍';
    } else if (score >= 45) {
      grade = 'C'; gradeColor = '#f59e0b';
      summary = 'Fair health. Some areas need attention — check the advice below. 📈';
    } else {
      grade = 'D'; gradeColor = '#ef4444';
      summary = 'Your health needs attention. Please consult a doctor soon. ⚠️';
    }

    if (advice.length === 0) {
      advice.push('Everything looks great! Keep maintaining your healthy lifestyle. 🎉');
    }

    res.json({ score, grade, gradeColor, summary, breakdown, warnings, advice });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/healthscore/trends — Chart data for last N days
router.get('/trends', auth, async (req, res) => {
  try {
    const userId = req.user.id;
    const days   = parseInt(req.query.days) || 7;

    const [bp] = await db.execute(
      `SELECT DATE(recorded_at) as date, AVG(value1) as sys, AVG(value2) as dia
       FROM health_vitals WHERE user_id=? AND vital_type='blood_pressure'
       AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY DATE(recorded_at) ORDER BY date ASC`,
      [userId, days]
    );
    const [sugar] = await db.execute(
      `SELECT DATE(recorded_at) as date, AVG(value1) as value
       FROM health_vitals WHERE user_id=? AND vital_type='blood_sugar'
       AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY DATE(recorded_at) ORDER BY date ASC`,
      [userId, days]
    );
    const [weight] = await db.execute(
      `SELECT DATE(recorded_at) as date, AVG(value1) as value
       FROM health_vitals WHERE user_id=? AND vital_type='weight'
       AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY DATE(recorded_at) ORDER BY date ASC`,
      [userId, days]
    );
    const [hr] = await db.execute(
      `SELECT DATE(recorded_at) as date, AVG(value1) as value
       FROM health_vitals WHERE user_id=? AND vital_type='heart_rate'
       AND recorded_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY DATE(recorded_at) ORDER BY date ASC`,
      [userId, days]
    );

    res.json({ bp, sugar, weight, hr });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

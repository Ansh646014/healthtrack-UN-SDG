const express    = require('express');
const cors       = require('cors');
const bodyParser = require('body-parser');
const path       = require('path');
require('dotenv').config();

const app  = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth',        require('./routes/auth'));
app.use('/api/medications', require('./routes/medications'));
app.use('/api/vitals',      require('./routes/vitals'));
app.use('/api/goals',       require('./routes/goals'));
app.use('/api/healthscore', require('./routes/healthscore'));

// Health check
app.get('/api/health', (req, res) => res.json({ status: 'OK', version: '2.0' }));

// Serve frontend for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n✅  HealthTrack Advanced is running → http://localhost:${PORT}`);
  console.log(`🔐  JWT Auth  |  🏆 Health Score  |  📈 Trend Charts`);
  console.log(`🌱  SDG 3: Good Health & Well-Being\n`);
});

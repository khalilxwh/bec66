require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const path = require('path');

const { init: initDb } = require('./database/db');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

app.use('/api/articles', require('./routes/articles'));
app.use('/api/translate', require('./routes/translate'));
app.use('/api/notes', require('./routes/notes'));

app.use(express.static(path.join(__dirname, '../frontend')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

async function startServer() {
  try {
    await initDb();

    let articleGenerator;
    try { articleGenerator = require('./services/articleGenerator'); } catch (e) {}

    const genTime = process.env.ARTICLE_GENERATION_TIME || '08:30';
    const [hr, min] = genTime.split(':').map(Number);

    cron.schedule(`${min || 0} ${hr || 1} * * *`, async () => {
      try { if (articleGenerator) await articleGenerator.generateArticle(); }
      catch (e) { console.error('Article gen failed:', e.message); }
    });

    app.listen(PORT, () => { console.log(`Server running on port ${PORT}`); });
  } catch (err) {
    console.error('Failed to start:', err.message);
    process.exit(1);
  }
}

startServer();

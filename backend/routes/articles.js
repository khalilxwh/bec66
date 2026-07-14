const express = require('express');
const router = express.Router();
const { all, run } = require('../database/db');
const articleGenerator = require('../services/articleGenerator');

function getTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatArticle(row) {
  let sources = [];
  if (row.sources) {
    try { sources = JSON.parse(row.sources); } catch (e) { sources = []; }
  }
  return {
    date: row.date,
    title: row.title,
    content: row.content,
    summary: row.summary,
    wordCount: row.wordCount,
    sources
  };
}

router.get('/today', async (req, res) => {
  try {
    const today = getTodayDate();

    const rows = await all('SELECT * FROM articles WHERE date = ?', [today]);
    if (rows.length > 0) {
      return res.json(formatArticle(rows[0]));
    }

    const article = await articleGenerator.generateArticle();

    await run(
      'INSERT INTO articles (date, title, content, summary, wordCount, sources, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [article.date, article.title, article.content, article.summary, article.wordCount, JSON.stringify(article.sources || []), new Date().toISOString()]
    );

    res.json(article);
  } catch (error) {
    console.error('GET /today error:', error);
    res.status(500).json({ error: '获取今日文章失败', message: error.message });
  }
});

router.get('/:date', async (req, res) => {
  try {
    const { date } = req.params;
    const rows = await all('SELECT * FROM articles WHERE date = ?', [date]);

    if (rows.length === 0) {
      return res.status(404).json({ error: '文章不存在', date });
    }

    res.json(formatArticle(rows[0]));
  } catch (error) {
    console.error('GET /:date error:', error);
    res.status(500).json({ error: '获取文章详情失败', message: error.message });
  }
});

router.get('/', async (req, res) => {
  try {
    const rows = await all('SELECT date, title, wordCount FROM articles ORDER BY date DESC');
    res.json(rows);
  } catch (error) {
    console.error('GET / error:', error);
    res.status(500).json({ error: '获取文章列表失败', message: error.message });
  }
});

module.exports = router;

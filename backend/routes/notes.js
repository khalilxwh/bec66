const express = require('express');
const router = express.Router();
const { all, run } = require('../database/db');

router.post('/', async (req, res) => {
  try {
    const { articleDate, selectedText, note, startOffset, endOffset } = req.body;

    if (!articleDate || !selectedText) {
      return res.status(400).json({ error: '缺少必要参数: articleDate 和 selectedText' });
    }

    const result = await run(
      'INSERT INTO notes (articleDate, selectedText, note, startOffset, endOffset, createdAt) VALUES (?, ?, ?, ?, ?, ?)',
      [
        articleDate,
        selectedText,
        note || '',
        typeof startOffset === 'number' ? startOffset : null,
        typeof endOffset === 'number' ? endOffset : null,
        new Date().toISOString()
      ]
    );

    res.status(201).json({
      id: result.id,
      message: '笔记添加成功'
    });
  } catch (error) {
    console.error('POST /notes error:', error);
    res.status(500).json({ error: '添加笔记失败', message: error.message });
  }
});

router.get('/:articleDate', async (req, res) => {
  try {
    const { articleDate } = req.params;

    const rows = await all(
      'SELECT id, selectedText, note, startOffset, endOffset FROM notes WHERE articleDate = ? ORDER BY id DESC',
      [articleDate]
    );

    res.json(rows);
  } catch (error) {
    console.error('GET /notes/:articleDate error:', error);
    res.status(500).json({ error: '获取笔记失败', message: error.message });
  }
});

router.delete('/:noteId', async (req, res) => {
  try {
    const { noteId } = req.params;
    await run('DELETE FROM notes WHERE id = ?', [noteId]);
    res.json({ message: '笔记删除成功' });
  } catch (error) {
    console.error('DELETE /notes/:noteId error:', error);
    res.status(500).json({ error: '删除笔记失败', message: error.message });
  }
});

module.exports = router;

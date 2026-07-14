const express = require('express');
const router = express.Router();
const deeplTranslator = require('../services/deeplTranslator');
const { generateExamples } = require('../services/exampleGenerator');

function isSingleWord(text) {
  return /^[a-zA-Z\-']+$/.test(text.trim()) && text.trim().split(/\s+/).length === 1;
}

router.post('/', async (req, res) => {
  try {
    const { text, sourceLang, targetLang } = req.body;

    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: '缺少text参数或格式不正确' });
    }

    const result = await deeplTranslator.translate(text, sourceLang, targetLang);

    // 如果是单词，调用百炼生成动态例句
    let examples = result.examples || [];
    if (isSingleWord(text) && result.translation && result.translation !== '翻译服务暂时不可用') {
      try {
        const dynamicExamples = await generateExamples(text, result.translation);
        if (dynamicExamples.length > 0) {
          examples = dynamicExamples;
        }
      } catch (err) {
        // 生成例句失败，使用默认例句
        console.log('Dynamic example generation failed, using fallback:', err.message);
      }
    }

    res.json({
      translation: result.translation,
      detectedSourceLanguage: result.detectedSourceLanguage,
      examples
    });
  } catch (error) {
    console.error('POST /translate error:', error);
    res.status(500).json({ error: '翻译失败', message: error.message });
  }
});

module.exports = router;

const https = require('https');

const API_ENDPOINT = 'dashscope.aliyuncs.com';
const API_PATH = '/api/v1/services/aigc/text-generation/generation';

// 内存缓存，避免重复请求同一单词
const cache = {};

function callDashScopeAPI(prompt) {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.DASHSCOPE_API_KEY;
    const model = process.env.DASHSCOPE_MODEL || 'qwen-turbo';

    if (!apiKey) {
      reject(new Error('DASHSCOPE_API_KEY not configured'));
      return;
    }

    const postData = JSON.stringify({
      model: model,
      input: {
        messages: [
          { role: 'system', content: 'You are an English vocabulary expert for business English learners. Always respond with valid JSON only, no extra text.' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: {
        result_format: 'message',
        max_tokens: 500
      }
    });

    const options = {
      hostname: API_ENDPOINT,
      path: API_PATH,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'Content-Length': Buffer.byteLength(postData)
      },
      timeout: 15000
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.output && json.output.choices && json.output.choices[0] && json.output.choices[0].message) {
            resolve(json.output.choices[0].message.content);
          } else if (json.message) {
            reject(new Error(json.message));
          } else {
            reject(new Error('Unexpected API response format'));
          }
        } catch (e) {
          reject(new Error(`Failed to parse API response: ${e.message}`));
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('API request timeout'));
    });

    req.write(postData);
    req.end();
  });
}

async function generateExamples(word, translation) {
  const normalizedWord = word.toLowerCase().trim().replace(/[^a-z\-']/g, '');

  // 先查缓存
  if (cache[normalizedWord]) {
    return cache[normalizedWord];
  }

  const prompt = `For the English word "${normalizedWord}" (Chinese meaning: "${translation}"), provide 3 example sentences used in business contexts.
Each example must be a complete sentence. One example should be a shorter common usage, one should be a business context sentence.

Respond ONLY with valid JSON in this exact format, no other text:
[
  {"source": "English sentence with the word", "target": "Chinese translation of the sentence"},
  {"source": "Another English sentence", "target": "Chinese translation"},
  {"source": "Third English sentence", "target": "Chinese translation"}
]`;

  try {
    const raw = await callDashScopeAPI(prompt);
    let examples = [];

    // 尝试解析JSON
    try {
      // 清理可能的markdown代码块标记
      const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
      examples = JSON.parse(cleaned);
    } catch (e) {
      // 解析失败，尝试从文本中提取句子
      const sentenceMatches = raw.match(/"source"\s*:\s*"([^"]+)"/g);
      const targetMatches = raw.match(/"target"\s*:\s*"([^"]+)"/g);
      if (sentenceMatches && targetMatches) {
        examples = sentenceMatches.map((s, i) => ({
          source: s.replace(/"source"\s*:\s*"/, '').replace(/"$/, ''),
          target: (targetMatches[i] || '').replace(/"target"\s*:\s*"/, '').replace(/"$/, '')
        }));
      }
    }

    // 验证格式
    if (Array.isArray(examples)) {
      examples = examples
        .filter(e => e.source && e.target)
        .slice(0, 3)
        .map(e => ({ source: e.source, target: e.target }));
    } else {
      examples = [];
    }

    // 如果成功获取则缓存
    if (examples.length > 0) {
      cache[normalizedWord] = examples;
    }

    return examples;
  } catch (error) {
    console.error('Example generation failed:', error.message);
    return [];
  }
}

module.exports = { generateExamples };

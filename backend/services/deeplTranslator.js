const https = require('https');

const API_ENDPOINT = 'api-free.deepl.com';
const API_PATH = '/v2/translate';

const EXAMPLE_SENTENCES = {
  negotiation: {
    source: 'The negotiation reached a deadlock until both parties compromised on the pricing structure.',
    target: '谈判陷入僵局，直到双方在定价结构上达成妥协。'
  },
  revenue: {
    source: 'The company reported a 15% increase in quarterly revenue compared to the previous fiscal year.',
    target: '该公司报告称，与上一财年相比，季度收入增长了15%。'
  },
  acquisition: {
    source: 'The acquisition of the rival firm strengthened our market position significantly.',
    target: '收购竞争对手的公司显著增强了我们的市场地位。'
  },
  merger: {
    source: 'The merger between the two corporations created the largest entity in the industry.',
    target: '这两家公司的合并创造了该行业最大的实体。'
  },
  leverage: {
    source: 'We can leverage our existing distribution network to launch the new product line.',
    target: '我们可以利用现有的分销网络来推出新产品线。'
  },
  procurement: {
    source: 'The procurement department is responsible for sourcing raw materials at competitive prices.',
    target: '采购部门负责以具有竞争力的价格采购原材料。'
  },
  stakeholder: {
    source: 'All stakeholders must be consulted before making a final decision on the investment.',
    target: '在投资做出最终决定之前，必须征求所有利益相关者的意见。'
  },
  compliance: {
    source: 'Strict compliance with regulatory requirements is essential to avoid hefty fines.',
    target: '严格遵守监管要求对于避免巨额罚款至关重要。'
  },
  divestment: {
    source: 'The divestment of non-core assets allowed the company to focus on its primary business.',
    target: '剥离非核心资产使公司能够专注于其主要业务。'
  },
  default: {
    source: 'Effective communication is essential for successful business collaboration.',
    target: '有效的沟通对于成功的商业合作至关重要。'
  }
};

function getExamplesForWord(text) {
  const word = text.toLowerCase().trim().replace(/[^a-z]/g, '');
  if (EXAMPLE_SENTENCES[word]) {
    return [EXAMPLE_SENTENCES[word]];
  }

  for (const key of Object.keys(EXAMPLE_SENTENCES)) {
    if (word.includes(key) || key.includes(word)) {
      return [EXAMPLE_SENTENCES[key]];
    }
  }

  return [EXAMPLE_SENTENCES.default];
}

function isSingleWord(text) {
  return /^[a-zA-Z\-]+$/.test(text.trim()) && text.trim().split(/\s+/).length === 1;
}

function callDeepLAPI(text, sourceLang, targetLang) {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.DEEPL_API_KEY;

    if (!apiKey) {
      reject(new Error('DEEPL_API_KEY not configured'));
      return;
    }

    const params = new URLSearchParams();
    params.append('text', text);
    params.append('target_lang', targetLang || 'ZH');
    if (sourceLang) {
      params.append('source_lang', sourceLang);
    }

    const postData = params.toString();

    const options = {
      hostname: API_ENDPOINT,
      path: API_PATH,
      method: 'POST',
      headers: {
        'Authorization': `DeepL-Auth-Key ${apiKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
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
          if (json.translations && json.translations.length > 0) {
            resolve({
              translation: json.translations[0].text,
              detectedSourceLanguage: json.translations[0].detected_source_language || (sourceLang || 'EN')
            });
          } else if (json.message) {
            reject(new Error(json.message));
          } else {
            reject(new Error('Unexpected DeepL API response format'));
          }
        } catch (e) {
          reject(new Error(`Failed to parse DeepL response: ${e.message}`));
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('DeepL API request timeout'));
    });

    req.write(postData);
    req.end();
  });
}

async function translate(text, sourceLang, targetLang) {
  if (!text || typeof text !== 'string') {
    return {
      translation: '',
      detectedSourceLanguage: sourceLang || 'EN',
      examples: []
    };
  }

  const target = targetLang || 'ZH';
  const source = sourceLang || 'EN';

  try {
    const result = await callDeepLAPI(text, source, target);
    const examples = isSingleWord(text) ? getExamplesForWord(text) : [];
    return {
      translation: result.translation,
      detectedSourceLanguage: result.detectedSourceLanguage,
      examples
    };
  } catch (error) {
    console.error('DeepL translation failed:', error.message);
    return {
      translation: '翻译服务暂时不可用',
      detectedSourceLanguage: source,
      examples: isSingleWord(text) ? getExamplesForWord(text) : []
    };
  }
}

module.exports = {
  translate,
  isSingleWord,
  getExamplesForWord
};

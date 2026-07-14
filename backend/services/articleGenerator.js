const https = require('https');

const API_ENDPOINT = 'dashscope.aliyuncs.com';
const API_PATH = '/api/v1/services/aigc/text-generation/generation';
const FALLBACK_ARTICLE = {
  title: 'The Art of Negotiation in International Trade',
  content: `In the contemporary global marketplace, the ability to negotiate effectively has become an indispensable skill for business professionals. International trade negotiations, in particular, demand a sophisticated understanding of cultural nuances, legal frameworks, and strategic communication techniques. This article explores the critical elements that contribute to successful cross-border commercial agreements.

Preparation constitutes the cornerstone of any successful negotiation. Prior to engaging with international counterparts, astute negotiators conduct exhaustive research regarding the target market, regulatory environment, and the cultural conventions that govern business interactions. Understanding whether a prospective partner hails from a high-context culture, where implicit communication and relationship-building predominate, or a low-context culture, characterized by directness and explicit contractual terms, can significantly influence one's strategic approach.

During the negotiation process, flexibility and creativity often prove more valuable than rigid adherence to initial positions. The concept of principled negotiation, pioneered at the Harvard Negotiation Project, advocates for separating the people from the problem, focusing on interests rather than positions, generating a variety of options before deciding, and insisting that the result be based on some objective standard. These principles hold particular relevance in international settings, where differing legal systems and business practices can create seemingly insurmountable obstacles.

Risk management represents another crucial dimension of trade negotiations. Astute professionals meticulously assess potential liabilities, including currency fluctuations, political instability, and supply chain disruptions. Instruments such as letters of credit, forward contracts, and comprehensive insurance policies serve as essential tools for mitigating these exposures. Furthermore, the incorporation of force majeure clauses and dispute resolution mechanisms into contractual documentation provides additional safeguards against unforeseen contingencies.

The cultivation of long-term relationships frequently trumps the pursuit of short-term gains in international commerce. Partners who demonstrate reliability, integrity, and mutual respect are more likely to secure favorable terms and repeat business opportunities. Consequently, investing time in building rapport and understanding the strategic objectives of one's counterparts can yield substantial dividends over the duration of the commercial relationship.

In conclusion, mastering the art of negotiation in international trade requires a multifaceted approach that integrates thorough preparation, cultural sensitivity, strategic flexibility, and robust risk management. Professionals who develop these competencies position themselves to capitalize upon the myriad opportunities presented by the global economy while navigating its inherent complexities with confidence and acumen.

Key Vocabulary:
1. indispensable /ˌɪndɪˈspensəbl/ adj. 必不可少的，不可或缺的
2. nuanced /ˈnjuːɑːnst/ adj. 微妙的，有细微差别的
3. astute /əˈstjuːt/ adj. 精明的，敏锐的
4. predominant /prɪˈdɒmɪnənt/ adj. 占主导地位的，普遍的
5. mitigate /ˈmɪtɪɡeɪt/ v. 减轻，缓和
6. contingency /kənˈtɪndʒənsi/ n. 偶发事件， contingencies 意外情况
7. rapport /ræˈpɔːr/ n. 融洽关系，亲善
8. acumen /ˈækjəmən/ n. 敏锐，精明`,
  wordCount: 298,
  sources: ['Fallback article - pre-built content']
};

function getTodayDate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function buildPrompt(date) {
  return `今天是${date}。你是一位专业的商务英语教育内容编辑，请完成以下任务：

【第一步】通过联网搜索，获取过去24小时内国内外重大新闻，优先关注以下领域：
- 科技行业（AI、半导体、互联网、新能源、航空航天等）
- 国际商业与贸易
- 金融市场与经济政策
- 跨国企业动态

【第二步】基于搜索到的真实新闻，撰写一篇BEC高级（C1/C2级别）难度的商务英语阅读材料。

具体要求：
1. **标题**：简洁专业的英文标题，反映文章主题
2. **中文摘要**：2-3句话的中文摘要，概括文章核心内容
3. **正文**：300-400词，基于真实新闻事件进行分析和评论
4. **重点词汇**：文末列出5-8个文中出现的商务/专业词汇，包含音标和中文释义
5. **信息来源**：文末列明参考的新闻来源（至少2个），格式如 "Reuters: xxx" 或 "Bloomberg: xxx"
6. **准确性**：确保所有事实、数据、公司名称、人名均为真实信息，不得编造

注意事项：
- 语言要地道、专业，符合商务英语写作规范
- 不要出现语法错误或不地道的表达
- 文章观点要客观中立

请严格按照以下JSON格式返回，不要添加任何其他内容：
{
  "title": "英文标题",
  "summary": "中文摘要（2-3句话）",
  "content": "正文内容（末尾附Key Vocabulary和信息来源）",
  "sources": ["来源1", "来源2"],
  "wordCount": 正文字数数字
}`;
}

function callDashScopeAPI(prompt) {
  return new Promise((resolve, reject) => {
    const apiKey = process.env.DASHSCOPE_API_KEY;
    const model = process.env.DASHSCOPE_MODEL || 'qwen-plus';

    if (!apiKey) {
      reject(new Error('DASHSCOPE_API_KEY not configured'));
      return;
    }

    const postData = JSON.stringify({
      model: model,
      input: {
        messages: [
          { role: 'system', content: 'You are a professional business English content editor with expertise in BEC advanced level materials. You have access to real-time web search. Always respond with valid JSON only.' },
          { role: 'user', content: prompt }
        ]
      },
      parameters: {
        result_format: 'message',
        max_tokens: 3000,
        enable_search: true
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
      timeout: 60000
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          if (json.output && json.output.choices && json.output.choices[0] && json.output.choices[0].message) {
            const content = json.output.choices[0].message.content;
            resolve(content);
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

function parseArticleResult(rawContent, date) {
  let title = '';
  let content = rawContent.trim();
  let summary = '';
  let sources = [];

  try {
    const parsed = JSON.parse(rawContent);
    if (parsed.title) title = parsed.title;
    if (parsed.content) content = parsed.content;
    if (parsed.summary) summary = parsed.summary;
    if (parsed.sources && Array.isArray(parsed.sources)) sources = parsed.sources;
  } catch (e) {
    // 尝试从文本中提取信息
    const titleMatch = rawContent.match(/^#?\s*(Title|标题)?[:：]?\s*(.+?)(\n|$)/i);
    if (titleMatch) {
      title = titleMatch[2].trim();
    }
  }

  if (!title) {
    const firstLine = rawContent.split('\n')[0].trim();
    title = firstLine.replace(/^#+\s*/, '').substring(0, 100);
  }

  const textOnly = content.replace(/[#*\-_]/g, ' ').replace(/\s+/g, ' ').trim();
  const wordCount = content.split(/\s+/).length;

  if (!summary) {
    summary = textOnly.substring(0, 150) + (textOnly.length > 150 ? '...' : '');
  }

  return {
    date,
    title,
    content,
    summary,
    wordCount,
    sources
  };
}

async function generateArticle() {
  const date = getTodayDate();

  try {
    const prompt = buildPrompt(date);
    const rawContent = await callDashScopeAPI(prompt);
    const article = parseArticleResult(rawContent, date);

    // 验证文章质量
    if (!article.title || article.title.length < 3) {
      console.warn('Generated article has invalid title, using fallback');
      throw new Error('Invalid article title');
    }
    if (!article.content || article.content.length < 100) {
      console.warn('Generated article content too short, using fallback');
      throw new Error('Article content too short');
    }

    return article;
  } catch (error) {
    console.error('Article generation failed, using fallback:', error.message);
    const fallback = { ...FALLBACK_ARTICLE, date };
    fallback.summary = fallback.content.substring(0, 150).replace(/\n/g, ' ') + '...';
    return fallback;
  }
}

module.exports = {
  generateArticle,
  getTodayDate
};

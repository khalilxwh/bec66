# Daily Business English 商务英语每日阅读

一个每日推送商务英语高级阅读材料的网页应用，支持选中翻译、做笔记、历史记录查看。公共可访问，适合所有商务英语学习者。

## 功能特性

- **每日文章推送**：每天自动生成一篇 BEC 高级难度的商务英语阅读材料
- **选中即翻译**：选中文章中的单词或句子，弹出浮层显示中文翻译和例句
- **做笔记**：对重点内容添加笔记，高亮标注，悬停查看
- **历史记录**：按日期归档，随时回顾过往阅读材料
- **公共访问**：部署后任何人都可以使用

## 技术栈

- **前端**：纯 HTML + CSS + JavaScript（无构建工具，轻量快速）
- **后端**：Node.js + Express
- **数据库**：SQLite（文件型，无需额外安装）
- **文章生成**：阿里云百炼（通义千问）
- **翻译服务**：DeepL API（国内可访问，每月50万字符免费额度）

## 项目结构

```
business-english-reader/
├── backend/
│   ├── database/
│   │   └── db.js              # SQLite 数据库封装
│   ├── routes/
│   │   ├── articles.js        # 文章相关 API
│   │   ├── translate.js       # 翻译 API
│   │   └── notes.js           # 笔记 API
│   ├── services/
│   │   ├── articleGenerator.js # 调用百炼生成文章
│   │   └── deeplTranslator.js  # 调用 DeepL 翻译
│   ├── server.js              # 服务器入口
│   ├── package.json           # 依赖配置
│   └── .env.example           # 环境变量模板
├── frontend/
│   ├── index.html             # 页面结构
│   ├── css/
│   │   └── style.css          # 样式
│   └── js/
│       └── app.js             # 前端逻辑
└── README.md
```

## 本地运行步骤

### 1. 安装依赖

```bash
cd backend
npm install
```

### 2. 配置 API 密钥

复制环境变量模板：

```bash
cp .env.example .env
```

编辑 `.env` 文件，填入你的 API 密钥：

```env
PORT=3001

# 阿里云百炼（文章生成）
# 获取地址：https://bailian.aliyun.com/
DASHSCOPE_API_KEY=你的阿里云百炼API密钥
DASHSCOPE_MODEL=qwen-turbo

# DeepL 翻译
# 获取地址：https://www.deepl.com/pro-api
DEEPL_API_KEY=你的DeepL API密钥

# 文章生成时间（每天几点自动生成，默认凌晨1点）
ARTICLE_GENERATION_HOUR=1
```

### 3. 启动服务器

```bash
npm start
```

服务器启动后：
- 前端页面访问：`http://localhost:3001`
- API 地址：`http://localhost:3001/api/...`

### 4. 首次使用

打开浏览器访问 `http://localhost:3001`，系统会自动生成今日文章（如果没有配置百炼密钥，会显示预设备用文章）。

## API 接口说明

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/articles/today` | 获取今日文章（无则自动生成） |
| GET | `/api/articles/:date` | 获取指定日期文章，如 `/api/articles/2026-07-14` |
| GET | `/api/articles` | 获取历史文章列表 |
| POST | `/api/translate` | 翻译文本，body: `{text, sourceLang, targetLang}` |
| POST | `/api/notes` | 添加笔记，body: `{articleDate, selectedText, note, startOffset, endOffset}` |
| GET | `/api/notes/:articleDate` | 获取某篇文章的笔记 |

## 部署到公网（公共访问）

### 方案：Railway（后端 + 数据库）+ Vercel（前端）

**Railway 部署后端：**

1. 注册 Railway 账号（https://railway.app），用 GitHub 登录
2. 创建新项目，上传 backend 文件夹代码
3. 在 Railway 的 "Variables" 面板填入你的 API 密钥
4. Railway 会自动分配公网域名，如 `https://your-app.railway.app`

**Vercel 部署前端：**

1. 注册 Vercel 账号（https://vercel.com），用 GitHub 登录
2. 导入项目，选择 frontend 文件夹
3. 在 Vercel 设置环境变量（如有需要）
4. 部署后获得公网地址

**更简单的方式：** 如果 Railway 的资源足够，也可以直接把整个项目放在 Railway 上运行，前后端都在一个服务里（当前代码已支持）。

## 获取 API 密钥教程

### 阿里云百炼

1. 访问 https://bailian.aliyun.com/
2. 用阿里云账号登录
3. 进入控制台，创建 API Key
4. 复制密钥填入 `.env` 的 `DASHSCOPE_API_KEY`

### DeepL 翻译 API

1. 访问 https://www.deepl.com/pro-api
2. 注册开发者账号
3. 申请 API 免费版（每月50万字符）
4. 复制密钥填入 `.env` 的 `DEEPL_API_KEY`

> DeepL 在国内大部分地区可直接访问，如遇网络不稳定，代码已内置降级处理。

## 注意事项

1. **密钥安全**：`.env` 文件已加入 `.gitignore`，切勿将真实密钥提交到代码仓库
2. **免费额度**：
   - DeepL 免费版：每月50万字符
   - 阿里云百炼：新用户有免费额度，具体查看官网
3. **定时任务**：服务器每天凌晨自动调用百炼生成新文章，无需手动操作
4. **数据库**：SQLite 文件存储在 `backend/database/articles.db`，可定期备份

## 许可证

MIT License

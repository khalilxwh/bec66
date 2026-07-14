/**
 * Daily Business English Reader - Main Application
 * Pure Vanilla JavaScript, no frameworks or build tools required.
 */

(function () {
    'use strict';

    // ==================== 全局状态 ====================
    const state = {
        currentArticle: null,
        currentView: 'today',
        selectedText: '',
        selectionRange: null,
        notes: [],
        historyData: [],
        isTranslating: false,
        isSidebarOpen: false
    };

    const API_BASE = '';

    // ==================== DOM 元素缓存 ====================
    const els = {};

    function cacheElements() {
        els.currentDate = document.getElementById('currentDate');
        els.articleTitle = document.getElementById('articleTitle');
        els.articleDate = document.getElementById('articleDate');
        els.wordCount = document.getElementById('wordCount');
        els.articleContent = document.getElementById('articleContent');
        els.vocabularyList = document.getElementById('vocabularyList');
        els.historyList = document.getElementById('historyList');
        els.sidebar = document.getElementById('sidebar');
        els.translatePopup = document.getElementById('translatePopup');
        els.popupSource = document.getElementById('popupSource');
        els.popupTranslation = document.getElementById('popupTranslation');
        els.popupExamples = document.getElementById('popupExamples');
        els.popupClose = document.getElementById('popupClose');
        els.pronounceBtn = document.getElementById('pronounceBtn');
        els.addNoteBtn = document.getElementById('addNoteBtn');
        els.noteModalOverlay = document.getElementById('noteModalOverlay');
        els.noteSourceText = document.getElementById('noteSourceText');
        els.noteInput = document.getElementById('noteInput');
        els.modalClose = document.getElementById('modalClose');
        els.btnCancel = document.getElementById('btnCancel');
        els.btnSave = document.getElementById('btnSave');
        els.mobileMenuBtn = document.getElementById('mobileMenuBtn');
        els.navTabs = document.querySelectorAll('.nav-tab');
        els.articleSummary = document.getElementById('articleSummary');
        els.summaryText = document.getElementById('summaryText');
        els.articleSources = document.getElementById('articleSources');
        els.sourcesList = document.getElementById('sourcesList');
    }

    // ==================== 工具函数 ====================

    function formatDate(dateStr) {
        const d = new Date(dateStr);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
        const weekday = weekdays[d.getDay()];
        return `${year}年${month}月${day}日 ${weekday}`;
    }

    function formatDateShort(dateStr) {
        const d = new Date(dateStr);
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${month}-${day}`;
    }

    function getYearMonth(dateStr) {
        const d = new Date(dateStr);
        return `${d.getFullYear()}年${d.getMonth() + 1}月`;
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function showLoading(element, message) {
        element.innerHTML = `
            <div class="loading-state">
                <div class="loading-spinner"></div>
                <p>${escapeHtml(message)}</p>
            </div>
        `;
    }

    function showError(element, message, onRetry) {
        element.innerHTML = `
            <div class="error-state">
                <p>${escapeHtml(message)}</p>
                ${onRetry ? '<button class="retry-btn" id="retryBtn">重试</button>' : ''}
            </div>
        `;
        const retryBtn = element.querySelector('#retryBtn');
        if (retryBtn && onRetry) {
            retryBtn.addEventListener('click', onRetry);
        }
    }

    async function apiFetch(url, options = {}) {
        const res = await fetch(API_BASE + url, {
            headers: { 'Content-Type': 'application/json' },
            ...options
        });
        if (!res.ok) {
            const errText = await res.text().catch(() => 'Unknown error');
            throw new Error(`HTTP ${res.status}: ${errText}`);
        }
        if (res.status === 204) return null;
        return res.json();
    }

    // ==================== Range / 偏移量工具 ====================

    /**
     * 获取选区相对于 articleContent 的字符偏移量。
     * 计算方式是遍历文章内容的文本节点，累加文本长度。
     */
    function getOffsetsFromRange(range) {
        const container = els.articleContent;
        let startOffset = 0;
        let endOffset = 0;
        let foundStart = false;
        let foundEnd = false;

        function walk(node) {
            if (foundStart && foundEnd) return;
            if (node.nodeType === Node.TEXT_NODE) {
                const textLen = node.textContent.length;
                if (!foundStart) {
                    if (range.startContainer === node) {
                        startOffset += range.startOffset;
                        foundStart = true;
                    } else {
                        startOffset += textLen;
                    }
                }
                if (!foundEnd) {
                    if (range.endContainer === node) {
                        endOffset += range.endOffset;
                        foundEnd = true;
                    } else {
                        endOffset += textLen;
                    }
                }
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                // 跳过 script/style 等不显示元素
                if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
                for (let i = 0; i < node.childNodes.length; i++) {
                    walk(node.childNodes[i]);
                    if (foundStart && foundEnd) return;
                }
            }
        }

        walk(container);
        return { startOffset, endOffset };
    }

    /**
     * 根据字符偏移量在 articleContent 中定位对应的文本节点和节点内偏移。
     */
    function findNodeAndOffset(container, charOffset) {
        let currentOffset = 0;
        let result = null;

        function walk(node) {
            if (result) return;
            if (node.nodeType === Node.TEXT_NODE) {
                const textLen = node.textContent.length;
                if (currentOffset + textLen >= charOffset) {
                    result = { node, offset: charOffset - currentOffset };
                    return;
                }
                currentOffset += textLen;
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
                for (let i = 0; i < node.childNodes.length; i++) {
                    walk(node.childNodes[i]);
                    if (result) return;
                }
            }
        }

        walk(container);
        return result;
    }

    // ==================== 笔记高亮 ====================

    /**
     * 渲染笔记高亮：将文章纯文本中的笔记区间用 <mark> 包裹。
     * 实现思路：先把所有已有高亮标记去掉，恢复纯文本段落结构，
     * 然后按偏移量重新插入高亮节点。为了简化，按 startOffset 排序后
     * 从后往前（或从前往后）分段重建文本节点。
     */
    function renderNoteHighlights() {
        const container = els.articleContent;
        // 1. 先收集纯文本，并去除旧的高亮
        let fullText = '';
        const textNodes = [];

        function collectText(node) {
            if (node.nodeType === Node.TEXT_NODE) {
                fullText += node.textContent;
                textNodes.push({ node, text: node.textContent });
            } else if (node.nodeType === Node.ELEMENT_NODE) {
                if (node.classList && node.classList.contains('note-highlight')) {
                    // 展开高亮元素内部的文本
                    const childText = node.textContent;
                    fullText += childText;
                    textNodes.push({ node: node.firstChild || node, text: childText, isInsideHighlight: true });
                    return;
                }
                if (node.tagName === 'SCRIPT' || node.tagName === 'STYLE') return;
                Array.from(node.childNodes).forEach(collectText);
            }
        }

        // 由于直接替换子节点会破坏迭代，采用重建法：
        // 先获取所有段落的纯文本，再重建段落结构
        const paragraphs = Array.from(container.querySelectorAll('p'));
        const paragraphTexts = paragraphs.map(p => {
            // 去除内部的 note-highlight 包装，只取文本
            const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT, null, false);
            let text = '';
            while (walker.nextNode()) {
                text += walker.currentNode.textContent;
            }
            return text;
        });

        // 计算每个段落的起始偏移量
        let cumulative = 0;
        const paraOffsets = paragraphTexts.map(text => {
            const start = cumulative;
            cumulative += text.length;
            return { start, end: cumulative, text };
        });

        // 重建段落内容，插入高亮
        paragraphs.forEach((p, idx) => {
            const { start, end, text } = paraOffsets[idx];
            // 找到落在此段落内的笔记
            const paraNotes = state.notes
                .filter(n => n.startOffset < end && n.endOffset > start)
                .sort((a, b) => a.startOffset - b.startOffset);

            p.innerHTML = '';
            let cursor = start;

            paraNotes.forEach(note => {
                const ns = Math.max(note.startOffset, start);
                const ne = Math.min(note.endOffset, end);

                if (ns > cursor) {
                    p.appendChild(document.createTextNode(text.substring(cursor - start, ns - start)));
                }
                const mark = document.createElement('mark');
                mark.className = 'note-highlight';
                mark.title = note.note;
                mark.dataset.noteId = note.id;
                mark.textContent = text.substring(ns - start, ne - start);

                // 点击高亮文本显示笔记详情和删除按钮
                mark.addEventListener('click', (e) => {
                    e.stopPropagation();
                    showNoteTooltip(e, note);
                });

                p.appendChild(mark);
                cursor = ne;
            });

            if (cursor < end) {
                p.appendChild(document.createTextNode(text.substring(cursor - start, end - start)));
            }
        });
    }

    // ==================== 翻译弹窗 ====================

    function hideTranslatePopup() {
        els.translatePopup.style.display = 'none';
        // 只有在笔记弹窗未打开时才清除选区信息
        if (els.noteModalOverlay.style.display === 'none' || els.noteModalOverlay.style.display === '') {
            state.selectedText = '';
            state.selectionRange = null;
        }
    }

    function showTranslatePopup(rect, data) {
        const popup = els.translatePopup;
        els.popupSource.textContent = data.source;
        els.popupTranslation.textContent = data.translation || '翻译中...';
        els.popupExamples.innerHTML = '';

        if (data.examples && data.examples.length > 0) {
            data.examples.forEach(ex => {
                const item = document.createElement('div');
                item.className = 'popup-example-item';
                item.innerHTML = `
                    <div class="popup-example-source">${escapeHtml(ex.source)}</div>
                    <div class="popup-example-target">${escapeHtml(ex.target)}</div>
                `;
                els.popupExamples.appendChild(item);
            });
        }

        popup.style.display = 'block';

        // 定位：尽量在选区下方，如果空间不够则向上
        const popupRect = popup.getBoundingClientRect();
        const viewportW = window.innerWidth;
        const viewportH = window.innerHeight;

        let left = rect.left + window.scrollX;
        let top = rect.bottom + window.scrollY + 8;

        // 右边界检测
        if (left + popupRect.width > viewportW - 16) {
            left = viewportW - popupRect.width - 16;
        }
        if (left < 16) left = 16;

        // 下边界检测
        if (top + popupRect.height > window.scrollY + viewportH - 16) {
            top = rect.top + window.scrollY - popupRect.height - 8;
        }

        popup.style.left = left + 'px';
        popup.style.top = top + 'px';
    }

    async function handleTextSelection() {
        const selection = window.getSelection();
        const text = selection.toString().trim();

        if (!text) {
            hideTranslatePopup();
            return;
        }

        // 只处理在 articleContent 内的选区
        const range = selection.getRangeAt(0);
        if (!els.articleContent.contains(range.commonAncestorContainer)) {
            hideTranslatePopup();
            return;
        }

        state.selectedText = text;
        state.selectionRange = range.cloneRange();

        const rect = range.getBoundingClientRect();

        // 判断是单词还是短语/句子
        const isWord = /^[^\s]+$/.test(text);

        // 先显示弹窗（loading 状态）
        showTranslatePopup(rect, { source: text, translation: '翻译中...', examples: [] });

        try {
            const result = await apiFetch('/api/translate', {
                method: 'POST',
                body: JSON.stringify({
                    text: text,
                    sourceLang: 'EN',
                    targetLang: 'ZH'
                })
            });
            showTranslatePopup(rect, {
                source: text,
                translation: result.translation,
                examples: result.examples || []
            });
        } catch (err) {
            showTranslatePopup(rect, {
                source: text,
                translation: '翻译失败：' + err.message,
                examples: []
            });
        }
    }

    // ==================== 笔记弹窗 ====================

    function openNoteModal() {
        els.noteSourceText.textContent = state.selectedText;
        els.noteInput.value = '';
        els.noteModalOverlay.style.display = 'flex';
        els.noteInput.focus();
        // 保存选区偏移量快照（点击按钮后浏览器会清除真实选区）
        if (state.selectionRange) {
            state.noteOffsets = getOffsetsFromRange(state.selectionRange);
        }
    }

    function closeNoteModal() {
        els.noteModalOverlay.style.display = 'none';
    }

    async function saveNote() {
        const noteText = els.noteInput.value.trim();
        if (!noteText) {
            alert('请输入笔记内容');
            return;
        }
        if (!state.currentArticle || !state.selectedText) return;

        // 使用之前保存的偏移量快照
        const offsets = state.noteOffsets || { startOffset: 0, endOffset: 0 };

        try {
            await apiFetch('/api/notes', {
                method: 'POST',
                body: JSON.stringify({
                    articleDate: state.currentArticle.date,
                    selectedText: state.selectedText,
                    note: noteText,
                    startOffset: offsets.startOffset,
                    endOffset: offsets.endOffset
                })
            });

            // 刷新笔记
            await loadNotes(state.currentArticle.date);
            renderNoteHighlights();
            closeNoteModal();
            hideTranslatePopup();
        } catch (err) {
            alert('保存笔记失败：' + err.message);
        }
    }

    // ==================== 笔记详情/删除 ====================

    let activeNoteTooltip = null;

    function showNoteTooltip(e, note) {
        removeNoteTooltip();
        hideTranslatePopup();

        const tooltip = document.createElement('div');
        tooltip.className = 'note-tooltip';

        const noteContent = document.createElement('div');
        noteContent.className = 'note-tooltip-content';
        noteContent.innerHTML = `<strong>选中内容：</strong>${escapeHtml(note.selectedText)}<br><strong>笔记：</strong>${escapeHtml(note.note || '(无)')}`;
        tooltip.appendChild(noteContent);

        const btnGroup = document.createElement('div');
        btnGroup.className = 'note-tooltip-actions';

        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'note-delete-btn';
        deleteBtn.textContent = '删除笔记';
        deleteBtn.addEventListener('click', async () => {
            if (!confirm('确定要删除这条笔记吗？')) return;
            try {
                await apiFetch('/api/notes/' + note.id, { method: 'DELETE' });
                await loadNotes(state.currentArticle.date);
                renderNoteHighlights();
                removeNoteTooltip();
            } catch (err) {
                alert('删除失败：' + err.message);
            }
        });
        btnGroup.appendChild(deleteBtn);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'note-close-btn';
        closeBtn.textContent = '关闭';
        closeBtn.addEventListener('click', removeNoteTooltip);
        btnGroup.appendChild(closeBtn);

        tooltip.appendChild(btnGroup);

        // 定位
        const rect = e.target.getBoundingClientRect();
        tooltip.style.left = rect.left + window.scrollX + 'px';
        tooltip.style.top = (rect.bottom + window.scrollY + 8) + 'px';

        document.body.appendChild(tooltip);
        activeNoteTooltip = tooltip;

        // 如果超出底部则翻到上方
        const tooltipRect = tooltip.getBoundingClientRect();
        if (tooltipRect.bottom > window.scrollY + window.innerHeight - 16) {
            tooltip.style.top = (rect.top + window.scrollY - tooltipRect.height - 8) + 'px';
        }
    }

    function removeNoteTooltip() {
        if (activeNoteTooltip && activeNoteTooltip.parentNode) {
            activeNoteTooltip.parentNode.removeChild(activeNoteTooltip);
        }
        activeNoteTooltip = null;
    }

    // ==================== 发音（模拟） ====================

    function playPronunciation() {
        if (!state.selectedText) return;
        if ('speechSynthesis' in window) {
            const utterance = new SpeechSynthesisUtterance(state.selectedText);
            utterance.lang = 'en-US';
            utterance.rate = 0.9;
            window.speechSynthesis.speak(utterance);
        } else {
            console.log('Speech synthesis not supported');
        }
    }

    // ==================== 数据加载 ====================

    async function loadTodayArticle() {
        showLoading(els.articleContent, '正在加载今日文章...');
        try {
            const article = await apiFetch('/api/articles/today');
            state.currentArticle = article;
            renderArticle(article);
            await loadNotes(article.date);
            renderNoteHighlights();
            highlightHistoryItem(article.date);
        } catch (err) {
            showError(els.articleContent, '加载文章失败：' + err.message, loadTodayArticle);
        }
    }

    async function loadArticleByDate(date) {
        showLoading(els.articleContent, '正在加载文章...');
        try {
            const article = await apiFetch('/api/articles/' + encodeURIComponent(date));
            state.currentArticle = article;
            renderArticle(article);
            await loadNotes(date);
            renderNoteHighlights();
            highlightHistoryItem(date);
            // 切换到今日阅读视图
            switchView('today');
            // 移动端关闭侧边栏
            if (window.innerWidth <= 768) {
                toggleSidebar(false);
            }
        } catch (err) {
            showError(els.articleContent, '加载文章失败：' + err.message, () => loadArticleByDate(date));
        }
    }

    async function loadHistory() {
        try {
            const articles = await apiFetch('/api/articles');
            state.historyData = articles || [];
            renderHistory(articles || []);
        } catch (err) {
            els.historyList.innerHTML = `
                <div class="empty-state">加载历史记录失败</div>
            `;
        }
    }

    async function loadNotes(articleDate) {
        try {
            const notes = await apiFetch('/api/notes/' + encodeURIComponent(articleDate));
            state.notes = notes || [];
        } catch (err) {
            state.notes = [];
        }
    }

    // ==================== 渲染函数 ====================

    function renderArticle(article) {
        els.articleTitle.textContent = article.title;
        els.articleDate.textContent = formatDate(article.date);
        els.wordCount.textContent = `${article.wordCount || 0} 字`;

        // 渲染中文摘要
        if (article.summary) {
            els.summaryText.textContent = article.summary;
            els.articleSummary.style.display = 'block';
        } else {
            els.articleSummary.style.display = 'none';
        }

        // 渲染文章内容（按段落分割）
        const paragraphs = article.content.split(/\n\n+/).filter(p => p.trim());
        els.articleContent.innerHTML = paragraphs
            .map(p => `<p>${escapeHtml(p.trim())}</p>`)
            .join('');

        // 渲染词汇表
        if (article.vocabulary && article.vocabulary.length > 0) {
            els.vocabularyList.innerHTML = article.vocabulary.map(v => `
                <div class="vocab-item">
                    <div class="vocab-word">${escapeHtml(v.word)}</div>
                    <div class="vocab-meaning">${escapeHtml(v.meaning)}</div>
                </div>
            `).join('');
        } else {
            els.vocabularyList.innerHTML = '<div class="empty-state">暂无词汇表</div>';
        }

        // 渲染信息来源
        if (article.sources && article.sources.length > 0) {
            els.sourcesList.innerHTML = article.sources.map(s => `<li>${escapeHtml(s)}</li>`).join('');
            els.articleSources.style.display = 'block';
        } else {
            els.articleSources.style.display = 'none';
        }
    }

    function renderHistory(articles) {
        if (!articles || articles.length === 0) {
            els.historyList.innerHTML = '<div class="empty-state">暂无历史记录</div>';
            return;
        }

        // 按月份分组
        const groups = {};
        articles.forEach(article => {
            const ym = getYearMonth(article.date);
            if (!groups[ym]) groups[ym] = [];
            groups[ym].push(article);
        });

        const html = Object.keys(groups).sort().reverse().map(month => {
            const items = groups[month].map(article => `
                <a class="history-item" data-date="${escapeHtml(article.date)}" href="#">
                    <div class="history-item-date">${formatDateShort(article.date)}</div>
                    <div class="history-item-title">${escapeHtml(article.title)}</div>
                    <div class="history-item-wordcount">${article.wordCount || 0} 字</div>
                </a>
            `).join('');
            return `
                <div class="history-group">
                    <div class="history-group-title">${escapeHtml(month)}</div>
                    ${items}
                </div>
            `;
        }).join('');

        els.historyList.innerHTML = html;

        // 绑定点击事件
        els.historyList.querySelectorAll('.history-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                const date = item.dataset.date;
                loadArticleByDate(date);
            });
        });
    }

    function highlightHistoryItem(date) {
        els.historyList.querySelectorAll('.history-item').forEach(item => {
            item.classList.toggle('active', item.dataset.date === date);
        });
    }

    // ==================== 视图切换 ====================

    function switchView(view) {
        state.currentView = view;
        els.navTabs.forEach(tab => {
            tab.classList.toggle('active', tab.dataset.view === view);
        });

        if (view === 'history') {
            // 移动端：打开侧边栏作为历史记录视图
            if (window.innerWidth <= 768) {
                toggleSidebar(true);
            }
        } else {
            toggleSidebar(false);
        }
    }

    function toggleSidebar(show) {
        state.isSidebarOpen = show !== undefined ? show : !state.isSidebarOpen;
        els.sidebar.classList.toggle('open', state.isSidebarOpen);
    }

    // ==================== 事件绑定 ====================

    function bindEvents() {
        // 导航切换
        els.navTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                switchView(tab.dataset.view);
            });
        });

        // 文本选中（debounce）
        let selectionTimer = null;
        document.addEventListener('mouseup', () => {
            clearTimeout(selectionTimer);
            selectionTimer = setTimeout(handleTextSelection, 200);
        });

        document.addEventListener('selectionchange', () => {
            const selection = window.getSelection();
            if (selection.toString().trim() === '') {
                hideTranslatePopup();
            }
        });

        // 点击页面其他地方关闭弹窗
        document.addEventListener('mousedown', (e) => {
            // 关闭笔记提示框
            if (activeNoteTooltip && !activeNoteTooltip.contains(e.target) && !e.target.classList.contains('note-highlight')) {
                removeNoteTooltip();
            }
            if (!els.translatePopup.contains(e.target)) {
                // 不立即隐藏，让 mouseup 有机会触发选中
                setTimeout(() => {
                    const sel = window.getSelection();
                    if (!sel.toString().trim()) {
                        hideTranslatePopup();
                    }
                }, 250);
            }
        });

        // 翻译弹窗关闭
        els.popupClose.addEventListener('click', hideTranslatePopup);

        // 发音按钮
        els.pronounceBtn.addEventListener('click', playPronunciation);

        // 添加笔记按钮
        els.addNoteBtn.addEventListener('click', openNoteModal);

        // 笔记弹窗关闭
        els.modalClose.addEventListener('click', closeNoteModal);
        els.btnCancel.addEventListener('click', closeNoteModal);
        els.noteModalOverlay.addEventListener('click', (e) => {
            if (e.target === els.noteModalOverlay) closeNoteModal();
        });

        // 保存笔记
        els.btnSave.addEventListener('click', saveNote);
        els.noteInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') saveNote();
        });

        // 移动端菜单
        els.mobileMenuBtn.addEventListener('click', () => {
            toggleSidebar();
        });

        // ESC 关闭弹窗
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                if (els.noteModalOverlay.style.display !== 'none') {
                    closeNoteModal();
                } else {
                    hideTranslatePopup();
                }
            }
        });
    }

    // ==================== 初始化 ====================

    function init() {
        cacheElements();
        els.currentDate.textContent = formatDate(new Date());
        bindEvents();
        loadTodayArticle();
        loadHistory();
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();

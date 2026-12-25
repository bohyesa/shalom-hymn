/**
 * app.js - 통일찬송가 558 (검색 · 주제별 필터 · 즐겨찾기 · 예배 콘티 · Canvas Stitching 뷰어)
 */

document.addEventListener('DOMContentLoaded', () => {
    const isTabletOrWide = window.innerWidth >= 640 || (window.innerWidth / window.innerHeight) >= 0.72;

    const DEFAULT_CONTIS = [
        {
            id: 'conti-default-1',
            name: '주일 예배 콘티',
            items: []
        }
    ];

    function isLegacySampleConti(contis) {
        if (!Array.isArray(contis) || contis.length !== 1) return false;
        const c = contis[0];
        if (!c || c.id !== 'conti-default-1' || !Array.isArray(c.items) || c.items.length !== 4) return false;
        const sig = c.items.map((it) => `${it.no}:${it.role || ''}`).join(',');
        return sig === '1:입례송,40:경배,405:찬송,550:축도송';
    }

    function loadJSON(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch {
            return fallback;
        }
    }

    const state = {
        activeTab: 'search', // 'search' | 'favorites' | 'conti'
        currentHymn: null,
        favorites: loadJSON('hymn_favs', []),
        contis: loadJSON('hymn_contis_v1', JSON.parse(JSON.stringify(DEFAULT_CONTIS))),
        activeContiId: localStorage.getItem('hymn_activeContiId') || 'conti-default-1',
        contiPlayMode: false,
        contiPlayIndex: 0,

        // 검색 & 필터 상태
        searchQuery: '',
        includeLyrics: false,
        isNewHymnMode: false,
        selectedMajor: null,
        selectedSub: null,
        showFavsOnly: false,

        // 새찬송가 대조표
        oldToNewMap: {},
        newToOldMap: {},

        // 뷰어 & 설정 상태
        darkMode: localStorage.getItem('darkMode') !== 'false',
        scoreTone: localStorage.getItem('hymn_scoreTone') || 'night', // 'night' | 'paper' | 'white'
        chordsEnabled: localStorage.getItem('hymn_chordsEnabled') !== 'false',
        chordCache: {},
        displayMode: (() => {
            const saved = localStorage.getItem('hymn_displayMode');
            const valid = ['fit-width', 'fit-entire', 'fit-immersive'];
            return valid.includes(saved) ? saved : (isTabletOrWide ? 'fit-entire' : 'fit-width');
        })(),
        viewMode: localStorage.getItem('hymn_viewMode') || 'score', // 'score' | 'lyrics'
        lyricsFontSize: parseInt(localStorage.getItem('hymn_lyricsFontSize') || '20', 10),
        youtubeMode: localStorage.getItem('hymn_youtubeMode') || 'default', // 'default' | 'mr' | 'choir'

        // 콘티 추가 모달 상태
        contiAddRole: '찬송'
    };

    if (!Array.isArray(state.contis) || state.contis.length === 0 || isLegacySampleConti(state.contis)) {
        state.contis = JSON.parse(JSON.stringify(DEFAULT_CONTIS));
        try {
            localStorage.setItem('hymn_contis_v1', JSON.stringify(state.contis));
        } catch {}
    }
    if (!state.contis.some((c) => c.id === state.activeContiId)) {
        state.activeContiId = state.contis[0].id;
    }

    // 모든 찬송가에 주제 메타데이터 연결
    const hymns = (window.hymnDb && window.hymnDb.hymns ? window.hymnDb.hymns : []).map((h) => {
        const topic = window.hymnTopics ? window.hymnTopics.getTopic(h.no) : { major: '예배', sub: '찬양' };
        return {
            ...h,
            major: topic.major,
            sub: topic.sub,
            topicLabel: window.hymnTopics ? window.hymnTopics.formatTopicLabel(topic) : topic.major
        };
    });
    const hymnByNo = new Map(hymns.map((h) => [h.no, h]));

    // DOM 참조
    const UI = {
        app: document.getElementById('app'),
        brandMainText: document.getElementById('brandMainText'),
        brandAccentText: document.getElementById('brandAccentText'),
        brandSubtitle: document.getElementById('brandSubtitle'),
        settingsBtn: document.getElementById('settingsBtn'),

        // Tabs
        searchTabView: document.getElementById('searchTabView'),
        favoritesTabView: document.getElementById('favoritesTabView'),
        contiTabView: document.getElementById('contiTabView'),
        navTabs: document.querySelectorAll('.nav-tab'),
        navFavBadge: document.getElementById('navFavBadge'),
        navContiBadge: document.getElementById('navContiBadge'),

        // Search tab
        mainSearchInput: document.getElementById('mainSearchInput'),
        clearSearchBtn: document.getElementById('clearSearchBtn'),
        newHymnToggle: document.getElementById('newHymnToggle'),
        lyricsSearchToggle: document.getElementById('lyricsSearchToggle'),
        topicChips: document.getElementById('topicChips'),
        topicDropdownChip: document.getElementById('topicDropdownChip'),
        topicDropdownLabel: document.getElementById('topicDropdownLabel'),
        listCountText: document.getElementById('listCountText'),
        favOnlyChip: document.getElementById('favOnlyChip'),
        searchJumpBar: document.getElementById('searchJumpBar'),
        hymnScrollArea: document.getElementById('hymnScrollArea'),
        hymnList: document.getElementById('hymnList'),
        fastScrollRail: document.getElementById('fastScrollRail'),

        // Favorites tab
        favTabCount: document.getElementById('favTabCount'),
        addAllFavsToContiBtn: document.getElementById('addAllFavsToContiBtn'),
        favJumpBar: document.getElementById('favJumpBar'),
        favScrollArea: document.getElementById('favScrollArea'),
        favHymnList: document.getElementById('favHymnList'),

        // Conti tab
        contiPickerBtn: document.getElementById('contiPickerBtn'),
        contiPickerLabel: document.getElementById('contiPickerLabel'),
        contiPickerCount: document.getElementById('contiPickerCount'),
        contiPickerOverlay: document.getElementById('contiPickerOverlay'),
        contiPickerSheetTitle: document.getElementById('contiPickerSheetTitle'),
        closeContiPickerBtn: document.getElementById('closeContiPickerBtn'),
        contiPickerList: document.getElementById('contiPickerList'),
        sheetNewContiBtn: document.getElementById('sheetNewContiBtn'),
        newContiBtn: document.getElementById('newContiBtn'),
        activeContiTitle: document.getElementById('activeContiTitle'),
        activeContiMeta: document.getElementById('activeContiMeta'),
        renameContiBtn: document.getElementById('renameContiBtn'),
        copyContiBtn: document.getElementById('copyContiBtn'),
        deleteContiBtn: document.getElementById('deleteContiBtn'),
        startContiPlayBtn: document.getElementById('startContiPlayBtn'),
        openContiAddModalBtn: document.getElementById('openContiAddModalBtn'),
        contiItemsList: document.getElementById('contiItemsList'),

        // Viewer
        viewerView: document.getElementById('viewerView'),
        viewerBackBtn: document.getElementById('viewerBackBtn'),
        viewerTitle: document.getElementById('viewerTitle'),
        viewerSub: document.getElementById('viewerSub'),
        viewerYoutubeBtn: document.getElementById('viewerYoutubeBtn'),
        viewerQuickSearchBtn: document.getElementById('viewerQuickSearchBtn'),
        viewerQuickSearchBar: document.getElementById('viewerQuickSearchBar'),
        viewerSearchInput: document.getElementById('viewerSearchInput'),
        closeViewerSearchBtn: document.getElementById('closeViewerSearchBtn'),
        viewerSearchResults: document.getElementById('viewerSearchResults'),
        viewerContiBtn: document.getElementById('viewerContiBtn'),
        viewerFavBtn: document.getElementById('viewerFavBtn'),
        viewerHomeBtn: document.getElementById('viewerHomeBtn'),
        contiBanner: document.getElementById('contiBanner'),
        contiBannerText: document.getElementById('contiBannerText'),
        exitContiModeBtn: document.getElementById('exitContiModeBtn'),
        viewerBody: document.getElementById('viewerBody'),
        scoreContainer: document.getElementById('scoreContainer'),
        imageCanvas: document.getElementById('imageCanvas'),
        lyricsContainer: document.getElementById('lyricsContainer'),
        lyricsBadge: document.getElementById('lyricsBadge'),
        lyricsContent: document.getElementById('lyricsContent'),
        fontDecBtn: document.getElementById('fontDecBtn'),
        fontIncBtn: document.getElementById('fontIncBtn'),
        fontScaleDisplay: document.getElementById('fontScaleDisplay'),
        prevBtn: document.getElementById('prevBtn'),
        nextBtn: document.getElementById('nextBtn'),
        viewModeToggleBtn: document.getElementById('viewModeToggleBtn'),
        lyricsViewIcon: document.getElementById('lyricsViewIcon'),
        scoreViewIcon: document.getElementById('scoreViewIcon'),
        viewModeLabel: document.getElementById('viewModeLabel'),
        viewerScoreStrip: document.getElementById('viewerScoreStrip'),
        scoreToneBtn: document.getElementById('scoreToneBtn'),
        scoreToneDot: document.getElementById('scoreToneDot'),
        scoreToneLabel: document.getElementById('scoreToneLabel'),
        fitToggleBtn: document.getElementById('fitToggleBtn'),
        fitIconWidth: document.getElementById('fitIconWidth'),
        fitIconEntire: document.getElementById('fitIconEntire'),
        fitIconImmersive: document.getElementById('fitIconImmersive'),
        fitModeLabel: document.getElementById('fitModeLabel'),

        // Sheets
        topicSheetOverlay: document.getElementById('topicSheetOverlay'),
        closeTopicSheetBtn: document.getElementById('closeTopicSheetBtn'),
        topicSheetBody: document.getElementById('topicSheetBody'),

        contiAddOverlay: document.getElementById('contiAddOverlay'),
        contiAddTitle: document.getElementById('contiAddTitle'),
        closeContiAddBtn: document.getElementById('closeContiAddBtn'),
        contiAddSearchInput: document.getElementById('contiAddSearchInput'),
        contiRoleChips: document.getElementById('contiRoleChips'),
        contiAddResults: document.getElementById('contiAddResults'),

        settingsOverlay: document.getElementById('settingsOverlay'),
        closeSettingsBtn: document.getElementById('closeSettingsBtn'),
        darkModeToggle: document.getElementById('darkModeToggle'),
        scoreToneSelect: document.getElementById('scoreToneSelect'),
        fitModeSelect: document.getElementById('fitModeSelect'),
        chordsToggle: document.getElementById('chordsToggle'),
        youtubeModeSelect: document.getElementById('youtubeModeSelect'),

        toast: document.getElementById('toast')
    };

    // =========================================================================
    // 유틸리티
    // =========================================================================
    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    let toastTimer = null;
    function showToast(msg) {
        if (!UI.toast) return;
        clearTimeout(toastTimer);
        UI.toast.textContent = msg;
        UI.toast.classList.add('show');
        toastTimer = setTimeout(() => {
            UI.toast.classList.remove('show');
        }, 1800);
    }

    function saveFavorites() {
        try {
            localStorage.setItem('hymn_favs', JSON.stringify(state.favorites));
        } catch {}
        updateNavBadges();
    }

    function saveContis() {
        try {
            localStorage.setItem('hymn_contis_v1', JSON.stringify(state.contis));
            localStorage.setItem('hymn_activeContiId', state.activeContiId);
        } catch {}
        updateNavBadges();
    }

    function getActiveConti() {
        return state.contis.find((c) => c.id === state.activeContiId) || state.contis[0];
    }

    function isInActiveConti(no) {
        const conti = getActiveConti();
        return conti ? conti.items.some((item) => item.no === no) : false;
    }

    function formatMetaLine(hymn) {
        const newNo = state.oldToNewMap[hymn.no];
        const parts = [];
        if (newNo) parts.push(`새 ${newNo}장`);
        if (hymn.topicLabel) parts.push(hymn.topicLabel);
        return parts.join(' · ');
    }

    function buildYoutubeSearchUrl(hymn) {
        if (!hymn) return 'https://www.youtube.com/';
        const suffix = state.youtubeMode === 'mr'
            ? ' 피아노 반주'
            : state.youtubeMode === 'choir'
                ? ' 찬양'
                : '';
        const query = `통일찬송가 ${hymn.no}장 ${hymn.title}${suffix}`;
        return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
    }

    function updateNavBadges() {
        const favCount = state.favorites.length;
        if (UI.navFavBadge) {
            UI.navFavBadge.textContent = favCount > 99 ? '99+' : String(favCount);
            UI.navFavBadge.classList.toggle('hidden', favCount === 0);
        }
        const conti = getActiveConti();
        const contiCount = conti ? conti.items.length : 0;
        if (UI.navContiBadge) {
            UI.navContiBadge.textContent = contiCount > 99 ? '99+' : String(contiCount);
            UI.navContiBadge.classList.toggle('hidden', contiCount === 0);
        }
    }

    // =========================================================================
    // 새찬송가 대조표 로딩
    // =========================================================================
    async function loadHymnIndex() {
        try {
            const res = await fetch('old_new_index/index.csv');
            if (!res.ok) return;
            const text = await res.text();
            if (!text) return;

            text.split(/\r?\n/).forEach((line) => {
                if (!line.includes(',')) return;
                const parts = line.split(',');
                const newNo = (parts[0] || '').replace(/[^\d]/g, '').trim();
                const oldNo = (parts[1] || '').replace(/[^\d]/g, '').trim();
                if (newNo && oldNo) {
                    state.newToOldMap[newNo] = parseInt(oldNo, 10);
                    state.oldToNewMap[parseInt(oldNo, 10)] = newNo;
                }
            });

            renderActiveView();
            if (state.currentHymn && !UI.viewerView.classList.contains('hidden')) {
                updateViewerHeader();
            }
        } catch (err) {
            console.warn('Index load failed:', err);
        }
    }

    // =========================================================================
    // 테마 / 악보 톤 / 화면 맞춤 설정
    // =========================================================================
    function applyDarkMode(isDark) {
        state.darkMode = isDark;
        document.body.classList.toggle('dark-mode', isDark);
        localStorage.setItem('darkMode', String(isDark));
        const metaTheme = document.querySelector('meta[name="theme-color"]');
        if (metaTheme) metaTheme.setAttribute('content', isDark ? '#120F0B' : '#F7F2E9');
        if (UI.darkModeToggle) UI.darkModeToggle.checked = isDark;
    }

    const SCORE_TONES = ['night', 'paper', 'white'];
    function applyScoreTone(tone, notify = false) {
        if (!SCORE_TONES.includes(tone)) tone = 'night';
        state.scoreTone = tone;
        localStorage.setItem('hymn_scoreTone', tone);

        UI.viewerView.classList.remove('score-tone-night', 'score-tone-paper', 'score-tone-white');
        UI.viewerView.classList.add(`score-tone-${tone}`);

        if (UI.scoreToneDot) {
            UI.scoreToneDot.className = `tone-dot tone-${tone}`;
        }
        const labels = { night: '야간', paper: '미색', white: '원본' };
        if (UI.scoreToneLabel) UI.scoreToneLabel.textContent = labels[tone];
        if (UI.scoreToneSelect) UI.scoreToneSelect.value = tone;

        if (notify) {
            const fullNames = { night: '야간 반전 악보', paper: '따뜻한 미색 악보', white: '선명한 흰색 원본' };
            showToast(fullNames[tone]);
        }
    }

    const DISPLAY_MODES = ['fit-width', 'fit-entire', 'fit-immersive'];
    function setDisplayMode(mode, notify = false) {
        if (!DISPLAY_MODES.includes(mode)) mode = 'fit-width';
        state.displayMode = mode;
        localStorage.setItem('hymn_displayMode', mode);
        updateDisplayModeUI();
        applyScoreFit();
        requestAnimationFrame(applyScoreFit);

        if (notify) {
            const msgs = {
                'fit-width': '너비 맞춤 · 상하 스크롤',
                'fit-entire': '화면 맞춤 · 한눈에 보기',
                'fit-immersive': '전체 화면 · 더블 탭으로 해제'
            };
            showToast(msgs[mode]);
        }
    }

    function cycleDisplayMode() {
        const idx = DISPLAY_MODES.indexOf(state.displayMode);
        setDisplayMode(DISPLAY_MODES[(idx + 1) % DISPLAY_MODES.length], true);
    }

    function updateDisplayModeUI() {
        const mode = state.displayMode;
        const isWidth = mode === 'fit-width';
        const isEntire = mode === 'fit-entire';
        const isImmersive = mode === 'fit-immersive';

        UI.viewerView.classList.toggle('fit-width', isWidth);
        UI.viewerView.classList.toggle('fit-entire', isEntire);
        UI.viewerView.classList.toggle('fit-immersive', isImmersive);

        if (UI.fitIconWidth) UI.fitIconWidth.classList.toggle('hidden', !isWidth);
        if (UI.fitIconEntire) UI.fitIconEntire.classList.toggle('hidden', !isEntire);
        if (UI.fitIconImmersive) UI.fitIconImmersive.classList.toggle('hidden', !isImmersive);
        if (UI.fitModeLabel) {
            UI.fitModeLabel.textContent = isWidth ? '너비' : isEntire ? '맞춤' : '몰입';
        }
        if (UI.fitModeSelect) UI.fitModeSelect.value = mode;
    }

    // =========================================================================
    // 탭 전환 & 헤더 업데이트
    // =========================================================================
    function switchTab(tab) {
        state.activeTab = tab;
        UI.navTabs.forEach((btn) => {
            btn.classList.toggle('active', btn.dataset.tab === tab);
        });

        UI.searchTabView.classList.toggle('hidden', tab !== 'search');
        UI.favoritesTabView.classList.toggle('hidden', tab !== 'favorites');
        UI.contiTabView.classList.toggle('hidden', tab !== 'conti');

        if (tab === 'search') {
            UI.brandMainText.textContent = '통일찬송가';
            UI.brandAccentText.textContent = '558';
            if (UI.brandSubtitle) {
                UI.brandSubtitle.textContent = '';
                UI.brandSubtitle.classList.add('hidden');
            }
        } else if (tab === 'favorites') {
            UI.brandMainText.textContent = '즐겨찾기';
            UI.brandAccentText.textContent = String(state.favorites.length);
            if (UI.brandSubtitle) {
                UI.brandSubtitle.textContent = '자주 부르는 찬송가를 모아 바로 열어보세요';
                UI.brandSubtitle.classList.remove('hidden');
            }
        } else if (tab === 'conti') {
            UI.brandMainText.textContent = '예배 콘티';
            UI.brandAccentText.textContent = String(state.contis.length);
            if (UI.brandSubtitle) {
                UI.brandSubtitle.textContent = '예배 순서대로 찬송을 구성하고 바로 넘겨보세요';
                UI.brandSubtitle.classList.remove('hidden');
            }
        }

        renderActiveView();
    }

    function renderActiveView() {
        if (state.activeTab === 'search') {
            renderSearchList();
        } else if (state.activeTab === 'favorites') {
            renderFavoritesTab();
        } else if (state.activeTab === 'conti') {
            renderContiTab();
        }
    }

    // =========================================================================
    // 주제 칩 & 주제 바텀시트
    // =========================================================================
    function initTopicChips() {
        if (!UI.topicChips) return;
        syncTopicChipState();
    }

    function syncTopicChipState() {
        const chips = UI.topicChips.querySelectorAll('.topic-chip');
        chips.forEach((chip) => {
            if (chip.dataset.action === 'all') {
                chip.classList.toggle('active', !state.selectedMajor && !state.selectedSub);
            } else if (chip.dataset.major) {
                chip.classList.toggle('active', state.selectedMajor === chip.dataset.major && !state.selectedSub);
            }
        });

        if (state.selectedSub) {
            UI.topicDropdownLabel.textContent = state.selectedSub;
            UI.topicDropdownChip.classList.add('filtered');
        } else if (state.selectedMajor) {
            UI.topicDropdownLabel.textContent = state.selectedMajor;
            UI.topicDropdownChip.classList.add('filtered');
        } else {
            UI.topicDropdownLabel.textContent = '주제 전체';
            UI.topicDropdownChip.classList.remove('filtered');
        }
    }

    function renderTopicSheet() {
        if (!window.hymnTopics || !UI.topicSheetBody) return;
        let html = `
            <div class="topic-group-block">
                <div class="topic-sub-grid">
                    <button type="button" class="topic-sub-pill ${!state.selectedMajor && !state.selectedSub ? 'active' : ''}" data-pick-all="true">
                        전체 찬송가 <span>558</span>
                    </button>
                </div>
            </div>
        `;

        window.hymnTopics.tree.forEach((group) => {
            html += `
                <div class="topic-group-block">
                    <button type="button" class="topic-group-head" data-pick-major="${escapeHtml(group.major)}">
                        <span>${escapeHtml(group.major)}</span>
                        <span class="topic-group-count">${group.count}곡 · 전체 보기</span>
                    </button>
                    <div class="topic-sub-grid">
                        ${group.subs.map((s) => {
                            const isActive = state.selectedMajor === group.major && state.selectedSub === s.sub;
                            return `
                                <button type="button" class="topic-sub-pill ${isActive ? 'active' : ''}"
                                    data-pick-major="${escapeHtml(group.major)}"
                                    data-pick-sub="${escapeHtml(s.sub)}">
                                    ${escapeHtml(s.sub)} <span>${s.count}</span>
                                </button>
                            `;
                        }).join('')}
                    </div>
                </div>
            `;
        });
        UI.topicSheetBody.innerHTML = html;
    }

    // =========================================================================
    // 검색 & 필터링 (번호 · 제목 · 초성 · 가사 · 새찬송가 번호 · 주제)
    // =========================================================================
    function filterHymns(query, options = {}) {
        const q = (query || '').trim();
        const includeLyrics = Boolean(options.includeLyrics);
        const isNewMode = Boolean(options.isNewHymnMode);
        const major = options.major || null;
        const sub = options.sub || null;
        const favOnly = Boolean(options.favOnly);

        let list = hymns;

        if (major) {
            list = list.filter((h) => h.major === major);
        }
        if (sub) {
            list = list.filter((h) => h.sub === sub);
        }
        if (favOnly) {
            const favSet = new Set(state.favorites);
            list = list.filter((h) => favSet.has(h.no));
        }

        if (!q) return list;

        // "새 3" 또는 "신3" 패턴도 자동 인식
        const explicitNewMatch = q.match(/^(?:새|신)\s*(\d+)$/);
        if (isNewMode || explicitNewMatch) {
            const numStr = explicitNewMatch ? explicitNewMatch[1] : q.replace(/[^\d]/g, '');
            if (!numStr) return [];
            const mappedOld = state.newToOldMap[numStr];
            if (mappedOld) {
                const found = list.find((h) => h.no === mappedOld);
                return found ? [found] : [];
            }
            return [];
        }

        const cleanQ = q.toLowerCase().replace(/\s+/g, '');
        const isChosung = /^[ㄱ-ㅎ]+$/.test(cleanQ);
        const isNumeric = /^\d+$/.test(cleanQ);

        const matched = list.filter((h) => {
            if (isNumeric) {
                if (String(h.no).includes(cleanQ)) return true;
                const mappedNew = state.oldToNewMap[h.no];
                if (mappedNew && mappedNew === cleanQ) return true;
                return false;
            }
            if (isChosung && h.chosung && h.chosung.includes(cleanQ)) return true;
            if (h.title.replace(/\s+/g, '').toLowerCase().includes(cleanQ)) return true;
            if (h.topicLabel.replace(/\s+/g, '').toLowerCase().includes(cleanQ)) return true;
            if (includeLyrics && h.lyrics && h.lyrics.replace(/\s+/g, '').toLowerCase().includes(cleanQ)) return true;
            return false;
        });

        // 정확한 번호 일치 최우선 정렬
        if (isNumeric) {
            const exactNum = parseInt(cleanQ, 10);
            matched.sort((a, b) => {
                if (a.no === exactNum) return -1;
                if (b.no === exactNum) return 1;
                const aNewExact = state.oldToNewMap[a.no] === cleanQ ? 1 : 0;
                const bNewExact = state.oldToNewMap[b.no] === cleanQ ? 1 : 0;
                if (aNewExact !== bNewExact) return bNewExact - aNewExact;
                return a.no - b.no;
            });
        }

        return matched;
    }

    function getLyricsSnippet(hymn, query) {
        if (!state.includeLyrics || !query || !hymn.lyrics) return '';
        const cleanQ = query.trim().toLowerCase();
        const idx = hymn.lyrics.toLowerCase().indexOf(cleanQ);
        if (idx === -1) return '';
        const start = Math.max(0, idx - 12);
        const end = Math.min(hymn.lyrics.length, idx + cleanQ.length + 28);
        return `“${start > 0 ? '…' : ''}${hymn.lyrics.slice(start, end)}${end < hymn.lyrics.length ? '…' : ''}”`;
    }

    function renderHymnRowHtml(hymn, queryForSnippet = '') {
        const isFav = state.favorites.includes(hymn.no);
        const inConti = isInActiveConti(hymn.no);
        const meta = formatMetaLine(hymn);
        const snippet = getLyricsSnippet(hymn, queryForSnippet);

        return `
            <div class="hymn-row" data-no="${hymn.no}">
                <div class="hymn-no-col">
                    <span class="hymn-no-num">${hymn.no}</span><span class="hymn-no-unit">장</span>
                </div>
                <div class="hymn-info-col">
                    <div class="hymn-title">${escapeHtml(hymn.title)}</div>
                    <div class="hymn-meta">${escapeHtml(meta)}</div>
                    ${snippet ? `<div class="hymn-lyrics-hit">${escapeHtml(snippet)}</div>` : ''}
                </div>
                <div class="hymn-row-actions">
                    <a class="row-action-btn row-yt-btn" href="${buildYoutubeSearchUrl(hymn)}" target="_blank" rel="noopener noreferrer" data-yt-link="true" title="유튜브에서 이 찬송가 듣기" aria-label="유튜브에서 듣기">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                            <rect x="2.5" y="5.5" width="19" height="13" rx="3.5"></rect>
                            <polygon points="10 9.3 15.5 12 10 14.7 10 9.3" fill="currentColor" stroke="none"></polygon>
                        </svg>
                    </a>
                    <button type="button" class="row-action-btn conti-add-btn ${inConti ? 'in-conti' : ''}" data-conti-no="${hymn.no}" title="${inConti ? '현재 콘티에 담겨 있음' : '예배 콘티에 추가'}" aria-label="콘티에 추가">
                        ${inConti
                            ? '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>'
                            : '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>'
                        }
                    </button>
                    <button type="button" class="row-action-btn row-star-btn ${isFav ? 'is-fav' : ''}" data-fav-no="${hymn.no}" title="즐겨찾기" aria-label="즐겨찾기 토글">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">
                            <polygon points="12 2.6 15.05 8.78 21.88 9.78 16.94 14.6 18.1 21.4 12 18.19 5.9 21.4 7.06 14.6 2.12 9.78 8.95 8.78 12 2.6"></polygon>
                        </svg>
                    </button>
                </div>
            </div>
        `;
    }

    function renderSearchList() {
        const list = filterHymns(state.searchQuery, {
            includeLyrics: state.includeLyrics,
            isNewHymnMode: state.isNewHymnMode,
            major: state.selectedMajor,
            sub: state.selectedSub,
            favOnly: state.showFavsOnly
        });

        // 카운트 문구 업데이트
        let label = '전체';
        if (state.selectedSub) label = `${state.selectedMajor} · ${state.selectedSub}`;
        else if (state.selectedMajor) label = state.selectedMajor;
        else if (state.searchQuery.trim()) label = '검색 결과';
        else if (state.showFavsOnly) label = '즐겨찾기';

        if (UI.listCountText) UI.listCountText.textContent = `${label} ${list.length}곡`;

        // 빠른 스크롤 레일은 전체 목록(필터 없음)일 때만 표시
        const showRail = !state.searchQuery.trim() && !state.selectedMajor && !state.showFavsOnly && list.length > 80;
        UI.fastScrollRail.classList.toggle('hidden', !showRail);

        if (list.length === 0) {
            const msg = state.isNewHymnMode
                ? '통일찬송가에 해당 새찬송가 대조곡이 없습니다.'
                : state.showFavsOnly
                    ? '즐겨찾기한 찬송가가 아직 없습니다.'
                    : '조건에 맞는 찬송가를 찾지 못했습니다.';
            UI.hymnList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                            <circle cx="11" cy="11" r="7"></circle>
                            <line x1="20" y1="20" x2="16.2" y2="16.2"></line>
                        </svg>
                    </div>
                    <div class="empty-title">찬송가가 없습니다</div>
                    <div class="empty-desc">${msg}</div>
                </div>
            `;
            return;
        }

        UI.hymnList.innerHTML = list.map((h) => renderHymnRowHtml(h, state.searchQuery)).join('');
    }

    // =========================================================================
    // 즐겨찾기 탭
    // =========================================================================
    function toggleFavorite(no) {
        const idx = state.favorites.indexOf(no);
        if (idx > -1) {
            state.favorites.splice(idx, 1);
            showToast(`${no}장 즐겨찾기 해제`);
        } else {
            state.favorites.push(no);
            state.favorites.sort((a, b) => a - b);
            showToast(`${no}장 즐겨찾기에 저장`);
        }
        saveFavorites();
        if (state.activeTab === 'favorites') {
            UI.brandAccentText.textContent = String(state.favorites.length);
        }
        renderActiveView();
        if (state.currentHymn && state.currentHymn.no === no) {
            updateViewerHeader();
        }
    }

    function renderFavoritesTab() {
        const favHymns = state.favorites
            .map((no) => hymnByNo.get(no))
            .filter(Boolean);

        if (UI.favTabCount) UI.favTabCount.textContent = `저장된 찬송 ${favHymns.length}곡`;
        UI.brandAccentText.textContent = String(favHymns.length);
        if (UI.addAllFavsToContiBtn) UI.addAllFavsToContiBtn.classList.toggle('hidden', favHymns.length === 0);

        if (favHymns.length === 0) {
            UI.favHymnList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">
                            <polygon points="12 2.6 15.05 8.78 21.88 9.78 16.94 14.6 18.1 21.4 12 18.19 5.9 21.4 7.06 14.6 2.12 9.78 8.95 8.78 12 2.6"></polygon>
                        </svg>
                    </div>
                    <div class="empty-title">즐겨찾기가 비어 있습니다</div>
                    <div class="empty-desc">찬송가 오른쪽 별표(★)를 눌러 자주 부르는 곡을 모아두세요.</div>
                </div>
            `;
            return;
        }

        UI.favHymnList.innerHTML = favHymns.map((h) => renderHymnRowHtml(h)).join('');
    }

    // =========================================================================
    // 예배 콘티 탭
    // =========================================================================
    function addHymnToActiveConti(no, role = '찬송') {
        const conti = getActiveConti();
        if (!conti) return;
        const hymn = hymnByNo.get(no);
        if (!hymn) return;

        conti.items.push({ no, role });
        saveContis();
        showToast(`'${conti.name}'에 ${no}장 추가됨`);
        renderActiveView();
        if (state.currentHymn && state.currentHymn.no === no) {
            updateViewerHeader();
        }
    }

    function toggleHymnInActiveConti(no, role = '찬송') {
        const conti = getActiveConti();
        if (!conti) return;
        const existingIdx = conti.items.findIndex((item) => item.no === no);
        if (existingIdx > -1) {
            conti.items.splice(existingIdx, 1);
            saveContis();
            showToast(`'${conti.name}'에서 ${no}장 제거됨`);
            renderActiveView();
            if (state.currentHymn && state.currentHymn.no === no) {
                updateViewerHeader();
            }
            return;
        }
        addHymnToActiveConti(no, role);
    }

    function renderContiPickerSheet() {
        if (!UI.contiPickerList) return;
        const activeConti = getActiveConti();
        if (UI.contiPickerSheetTitle) {
            UI.contiPickerSheetTitle.textContent = `예배 콘티 목록 (${state.contis.length})`;
        }

        UI.contiPickerList.innerHTML = state.contis.map((c) => {
            const isActive = c.id === activeConti.id;
            const previewNames = c.items.slice(0, 2).map((it) => {
                const h = hymnByNo.get(it.no);
                return h ? `${h.no}장 ${h.title}` : `${it.no}장`;
            }).join(' · ');
            const subText = c.items.length > 0
                ? `${previewNames}${c.items.length > 2 ? ` 외 ${c.items.length - 2}곡` : ''}`
                : '담긴 찬송이 없습니다';

            return `
                <div class="conti-picker-item ${isActive ? 'active' : ''}" data-pick-conti-id="${escapeHtml(c.id)}">
                    <span class="conti-picker-check" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
                            <polyline points="20 6 9 17 4 12"></polyline>
                        </svg>
                    </span>
                    <div class="conti-picker-info">
                        <div class="conti-picker-name-row">
                            <span class="conti-picker-name">${escapeHtml(c.name)}</span>
                            <span class="conti-picker-count">${c.items.length}곡</span>
                        </div>
                        <div class="conti-picker-sub">${escapeHtml(subText)}</div>
                    </div>
                    ${state.contis.length > 1 ? `
                        <button type="button" class="ghost-icon-btn small danger" data-delete-conti-id="${escapeHtml(c.id)}" title="콘티 삭제" aria-label="콘티 삭제">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                                <path d="M10 11v6"></path>
                                <path d="M14 11v6"></path>
                            </svg>
                        </button>
                    ` : ''}
                </div>
            `;
        }).join('');
    }

    function renderContiTab() {
        const activeConti = getActiveConti();
        UI.brandAccentText.textContent = String(state.contis.length);

        if (UI.contiPickerLabel) UI.contiPickerLabel.textContent = activeConti.name;
        if (UI.contiPickerCount) UI.contiPickerCount.textContent = `${activeConti.items.length}곡`;

        UI.activeContiTitle.textContent = activeConti.name;
        UI.activeContiMeta.textContent = activeConti.items.length > 0
            ? `총 ${activeConti.items.length}곡 · 순서를 조정하거나 바로 예배에 사용하세요`
            : '찬송을 추가해 나만의 예배 콘티를 구성해 보세요';
        if (UI.startContiPlayBtn) UI.startContiPlayBtn.disabled = activeConti.items.length === 0;
        UI.deleteContiBtn.classList.toggle('hidden', state.contis.length <= 1);

        if (activeConti.items.length === 0) {
            UI.contiItemsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">
                        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                            <line x1="8" y1="6" x2="21" y2="6"></line>
                            <line x1="8" y1="12" x2="21" y2="12"></line>
                            <line x1="8" y1="18" x2="21" y2="18"></line>
                            <circle cx="4" cy="6" r="1" fill="currentColor"></circle>
                            <circle cx="4" cy="12" r="1" fill="currentColor"></circle>
                            <circle cx="4" cy="18" r="1" fill="currentColor"></circle>
                        </svg>
                    </div>
                    <div class="empty-title">아직 담긴 찬송이 없습니다</div>
                    <div class="empty-desc">찾기 목록이나 악보 화면의 + 버튼으로 예배 순서를 채워보세요.</div>
                </div>
            `;
            return;
        }

        UI.contiItemsList.innerHTML = activeConti.items.map((item, idx) => {
            const hymn = hymnByNo.get(item.no);
            if (!hymn) return '';
            const meta = formatMetaLine(hymn);
            return `
                <div class="conti-item-row" data-conti-idx="${idx}" data-no="${hymn.no}">
                    <span class="conti-order-badge">${idx + 1}</span>
                    <div class="hymn-info-col">
                        <div class="hymn-title">
                            ${hymn.no}장 ${escapeHtml(hymn.title)}
                        </div>
                        <div class="hymn-meta">
                            ${item.role ? `<span class="conti-role-pill">${escapeHtml(item.role)}</span>` : ''}${escapeHtml(meta)}
                        </div>
                    </div>
                    <div class="conti-item-controls">
                        <button type="button" class="conti-move-btn" data-move-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="위로 이동" aria-label="위로 이동">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>
                        </button>
                        <button type="button" class="conti-move-btn" data-move-down="${idx}" ${idx === activeConti.items.length - 1 ? 'disabled' : ''} title="아래로 이동" aria-label="아래로 이동">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <button type="button" class="conti-move-btn remove" data-remove-idx="${idx}" title="삭제" aria-label="콘티에서 제거">
                            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderContiAddResults() {
        const q = UI.contiAddSearchInput.value.trim();
        const matched = filterHymns(q, { includeLyrics: false }).slice(0, 60);
        if (matched.length === 0) {
            UI.contiAddResults.innerHTML = `<div class="empty-state"><div class="empty-desc">검색 결과가 없습니다.</div></div>`;
            return;
        }
        UI.contiAddResults.innerHTML = matched.map((h) => `
            <div class="add-hymn-item">
                <div class="add-hymn-left">
                    <span class="viewer-result-no">${h.no}장</span>
                    <div class="hymn-info-col">
                        <div class="hymn-title" style="font-size:15px;">${escapeHtml(h.title)}</div>
                        <div class="hymn-meta" style="font-size:12px;">${escapeHtml(formatMetaLine(h))}</div>
                    </div>
                </div>
                <button type="button" class="add-hymn-btn" data-add-no="${h.no}">+ 담기</button>
            </div>
        `).join('');
    }

    // =========================================================================
    // 악보 Canvas Stitching & 뷰어
    // =========================================================================
    function applyScoreFit() {
        if (!state.currentHymn || UI.viewerView.classList.contains('hidden')) return;
        const wrapper = UI.imageCanvas.querySelector('.score-wrapper');
        const img = UI.imageCanvas.querySelector('.stitched-score');
        if (!wrapper || !img) return;

        if (state.displayMode === 'fit-width') {
            wrapper.style.width = '100%';
            wrapper.style.height = 'auto';
            img.style.width = '100%';
            img.style.height = 'auto';
            UI.imageCanvas.style.overflowY = 'auto';
            UI.imageCanvas.style.alignItems = 'flex-start';
            return;
        }

        UI.imageCanvas.style.overflowY = 'hidden';
        UI.imageCanvas.style.alignItems = 'center';
        UI.imageCanvas.style.justifyContent = 'center';

        const availW = UI.imageCanvas.clientWidth;
        const availH = UI.imageCanvas.clientHeight;
        if (availW <= 0 || availH <= 0) return;

        const natW = parseFloat(wrapper.dataset.natW) || img.naturalWidth || 914;
        const natH = parseFloat(wrapper.dataset.natH) || img.naturalHeight || 1000;
        const ratio = natW / natH;

        let targetW = availW;
        let targetH = targetW / ratio;
        if (targetH > availH) {
            targetH = availH;
            targetW = targetH * ratio;
        }

        wrapper.style.width = `${Math.round(targetW)}px`;
        wrapper.style.height = `${Math.round(targetH)}px`;
        img.style.width = '100%';
        img.style.height = '100%';
    }

    async function stitchImages(urls) {
        const images = await Promise.all(urls.map((url) => new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Image load failed'));
            img.src = url;
        })));

        if (images.length === 1) {
            images[0].className = 'stitched-score';
            return {
                img: images[0],
                width: images[0].naturalWidth || images[0].width || 914,
                height: images[0].naturalHeight || images[0].height || 1000,
                images
            };
        }

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const totalHeight = images.reduce((sum, im) => sum + (im.naturalHeight || im.height), 0);
        const maxWidth = Math.max(...images.map((im) => im.naturalWidth || im.width));

        canvas.width = maxWidth;
        canvas.height = totalHeight;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, maxWidth, totalHeight);

        let y = 0;
        images.forEach((im) => {
            const w = im.naturalWidth || im.width;
            const h = im.naturalHeight || im.height;
            ctx.drawImage(im, (maxWidth - w) / 2, y);
            y += h;
        });

        const finalImg = new Image();
        finalImg.src = canvas.toDataURL('image/png');
        finalImg.className = 'stitched-score';
        return { img: finalImg, width: maxWidth, height: totalHeight, images };
    }

    async function renderScore(hymn) {
        if (!hymn) return;
        const baseNo = String(hymn.no).padStart(3, '0');
        const urls = [];
        if (hymn.pages > 1) {
            for (let i = 1; i <= hymn.pages; i++) urls.push(`images/${baseNo}-${i}.gif`);
        } else {
            urls.push(`images/${baseNo}.gif`);
        }

        const AVAILABLE_CHORDS = new Set([46]);
        if (state.chordCache[hymn.no] === undefined) {
            if (AVAILABLE_CHORDS.has(hymn.no)) {
                try {
                    const res = await fetch(`chords/${baseNo}.json`);
                    state.chordCache[hymn.no] = res.ok ? await res.json() : null;
                } catch {
                    state.chordCache[hymn.no] = null;
                }
            } else {
                state.chordCache[hymn.no] = null;
            }
        }
        const chordData = state.chordCache[hymn.no];

        try {
            const result = await stitchImages(urls);
            if (!state.currentHymn || state.currentHymn.no !== hymn.no) return;

            UI.imageCanvas.innerHTML = '';
            const wrapper = document.createElement('div');
            wrapper.className = 'score-wrapper';
            wrapper.dataset.natW = result.width;
            wrapper.dataset.natH = result.height;
            wrapper.appendChild(result.img);

            if (state.chordsEnabled && chordData && Array.isArray(chordData.chords)) {
                const pageHeights = result.images.map((im) => im.naturalHeight || im.height);
                const totalH = pageHeights.reduce((a, b) => a + b, 0);
                const offsets = [0];
                for (let i = 1; i < pageHeights.length; i++) {
                    offsets.push(offsets[i - 1] + (pageHeights[i - 1] / totalH) * 100);
                }
                chordData.chords.forEach((c) => {
                    const el = document.createElement('div');
                    el.className = 'chord-item';
                    const pageIdx = (c.p || 1) - 1;
                    const ratio = totalH > 0 ? (pageHeights[pageIdx] / totalH) : 1;
                    el.style.left = `${c.x}%`;
                    el.style.top = `${(offsets[pageIdx] || 0) + c.y * ratio}%`;
                    el.textContent = c.t;
                    wrapper.appendChild(el);
                });
            }

            UI.imageCanvas.appendChild(wrapper);
            applyScoreFit();
            requestAnimationFrame(applyScoreFit);
        } catch {
            UI.imageCanvas.innerHTML = '<div class="empty-state"><div class="empty-desc">악보 이미지를 불러오지 못했습니다.</div></div>';
        }
    }

    function formatLyrics(raw) {
        if (!raw) return '<div class="empty-state"><div class="empty-desc">가사 정보가 없습니다.</div></div>';
        const parts = raw.split(/(?:^|\s)([1-9])\.\s*/g);
        if (parts.length > 1) {
            let html = '';
            if (parts[0].trim()) {
                html += `<div class="lyrics-verse"><div class="verse-text">${escapeHtml(parts[0].trim())}</div></div>`;
            }
            for (let i = 1; i < parts.length; i += 2) {
                const verseNum = parts[i];
                let verseText = (parts[i + 1] || '').trim();
                let amenHtml = '';
                if (i + 2 >= parts.length && /(?:[-~.]|\s)*아멘[.]*$/.test(verseText)) {
                    verseText = verseText.replace(/(?:[-~.]|\s)*아멘[.]*$/, '').trim();
                    amenHtml = '<div class="lyrics-amen">- 아 멘 -</div>';
                }
                html += `
                    <div class="lyrics-verse">
                        <div class="verse-header"><span class="verse-badge">${verseNum}절</span></div>
                        <div class="verse-text">${escapeHtml(verseText)}</div>
                        ${amenHtml}
                    </div>
                `;
            }
            return html;
        }
        let text = raw.trim();
        let amenHtml = '';
        if (/(?:[-~.]|\s)*아멘[.]*$/.test(text) && text !== '아멘') {
            text = text.replace(/(?:[-~.]|\s)*아멘[.]*$/, '').trim();
            amenHtml = '<div class="lyrics-amen">- 아 멘 -</div>';
        }
        return `
            <div class="lyrics-verse single-verse">
                <div class="verse-text">${escapeHtml(text)}</div>
                ${amenHtml}
            </div>
        `;
    }

    function applyLyricsFontSize() {
        const size = state.lyricsFontSize || 20;
        document.documentElement.style.setProperty('--lyrics-font-size', `${size}px`);
        if (UI.fontScaleDisplay) {
            UI.fontScaleDisplay.textContent = size <= 16 ? '작게' : size <= 20 ? '보통' : size <= 24 ? '크게' : '아주크게';
        }
    }

    function renderLyrics(hymn) {
        if (!hymn) return;
        UI.lyricsBadge.textContent = `${hymn.no}장 · ${formatMetaLine(hymn)}`;
        UI.lyricsContent.innerHTML = formatLyrics(hymn.lyrics);
        applyLyricsFontSize();
        UI.lyricsContainer.scrollTop = 0;
    }

    function updateViewModeUI() {
        const isLyrics = state.viewMode === 'lyrics';
        UI.scoreContainer.classList.toggle('hidden', isLyrics);
        UI.lyricsContainer.classList.toggle('hidden', !isLyrics);

        UI.viewModeToggleBtn.classList.toggle('active', isLyrics);
        UI.lyricsViewIcon.classList.toggle('hidden', isLyrics);
        UI.scoreViewIcon.classList.toggle('hidden', !isLyrics);
        UI.viewModeLabel.textContent = isLyrics ? '악보' : '가사';

        if (UI.viewerScoreStrip) UI.viewerScoreStrip.classList.toggle('hidden', isLyrics);
        if (UI.scoreToneBtn) UI.scoreToneBtn.classList.toggle('hidden', isLyrics);
        if (UI.fitToggleBtn) UI.fitToggleBtn.classList.toggle('hidden', isLyrics);

        if (state.currentHymn && !UI.viewerView.classList.contains('hidden')) {
            if (isLyrics) {
                renderLyrics(state.currentHymn);
            } else {
                applyScoreFit();
                requestAnimationFrame(applyScoreFit);
            }
        }
    }

    function updateViewerHeader() {
        const hymn = state.currentHymn;
        if (!hymn) return;
        UI.viewerTitle.textContent = `${hymn.no}장 ${hymn.title}`;
        UI.viewerSub.textContent = formatMetaLine(hymn);
        if (UI.viewerYoutubeBtn) {
            UI.viewerYoutubeBtn.href = buildYoutubeSearchUrl(hymn);
            UI.viewerYoutubeBtn.title = `유튜브에서 '${hymn.no}장 ${hymn.title}' 찾기`;
        }
        UI.viewerFavBtn.classList.toggle('active', state.favorites.includes(hymn.no));
        UI.viewerContiBtn.classList.toggle('active', isInActiveConti(hymn.no));

        if (state.contiPlayMode) {
            const conti = getActiveConti();
            const item = conti && conti.items[state.contiPlayIndex];
            const roleStr = item && item.role ? ` · ${item.role}` : '';
            UI.contiBannerText.textContent = `${conti.name} · ${state.contiPlayIndex + 1} / ${conti.items.length}${roleStr}`;
            UI.contiBanner.classList.remove('hidden');
        } else {
            UI.contiBanner.classList.add('hidden');
        }
    }

    async function openViewer(no, options = {}) {
        const hymn = hymnByNo.get(no);
        if (!hymn) return;

        state.currentHymn = hymn;
        if (options.contiPlay !== undefined) {
            state.contiPlayMode = Boolean(options.contiPlay);
            state.contiPlayIndex = options.contiIndex || 0;
        }

        UI.imageCanvas.innerHTML = '<div class="empty-state"><div class="empty-desc">악보를 불러오는 중입니다…</div></div>';
        UI.viewerView.classList.remove('hidden');
        UI.app.classList.add('in-viewer');
        UI.viewerQuickSearchBar.classList.add('hidden');

        if (!options.isPopState) {
            history.pushState({ view: 'viewer', no }, '');
        }

        updateViewerHeader();
        updateDisplayModeUI();
        updateViewModeUI();

        if (state.viewMode === 'lyrics') {
            renderLyrics(hymn);
            renderScore(hymn);
        } else {
            await renderScore(hymn);
        }
    }

    function closeViewer() {
        UI.viewerView.classList.add('hidden');
        UI.app.classList.remove('in-viewer');
        UI.viewerQuickSearchBar.classList.add('hidden');
        state.currentHymn = null;
        state.contiPlayMode = false;
        renderActiveView();
    }

    function navigateViewer(dir) {
        if (!state.currentHymn) return;
        if (state.contiPlayMode) {
            const conti = getActiveConti();
            if (!conti || conti.items.length === 0) return;
            const nextIdx = state.contiPlayIndex + dir;
            if (nextIdx < 0 || nextIdx >= conti.items.length) {
                showToast(dir > 0 ? '콘티의 마지막 곡입니다' : '콘티의 첫 곡입니다');
                return;
            }
            state.contiPlayIndex = nextIdx;
            openViewer(conti.items[nextIdx].no, { contiPlay: true, contiIndex: nextIdx, isPopState: true });
            return;
        }

        const idx = hymns.findIndex((h) => h.no === state.currentHymn.no);
        const nextIdx = Math.max(0, Math.min(hymns.length - 1, idx + dir));
        if (nextIdx !== idx) {
            openViewer(hymns[nextIdx].no, { isPopState: true });
        }
    }

    // =========================================================================
    // 이벤트 바인딩
    // =========================================================================
    // 하단 네비게이션
    UI.navTabs.forEach((tabBtn) => {
        tabBtn.addEventListener('click', () => switchTab(tabBtn.dataset.tab));
    });

    // 검색 입력 & 토글
    UI.mainSearchInput.addEventListener('input', () => {
        state.searchQuery = UI.mainSearchInput.value;
        UI.clearSearchBtn.classList.toggle('hidden', !state.searchQuery);
        renderSearchList();
    });

    UI.clearSearchBtn.addEventListener('click', () => {
        UI.mainSearchInput.value = '';
        state.searchQuery = '';
        UI.clearSearchBtn.classList.add('hidden');
        renderSearchList();
        UI.mainSearchInput.focus();
    });

    UI.newHymnToggle.addEventListener('click', () => {
        state.isNewHymnMode = !state.isNewHymnMode;
        UI.newHymnToggle.classList.toggle('active', state.isNewHymnMode);
        UI.mainSearchInput.placeholder = state.isNewHymnMode
            ? '새찬송가 번호로 통일찬송가 찾기 (예: 3)'
            : '번호·제목·초성 검색 (예: 305, ㄴㄱㅇ)';
        renderSearchList();
    });

    UI.lyricsSearchToggle.addEventListener('click', () => {
        state.includeLyrics = !state.includeLyrics;
        UI.lyricsSearchToggle.classList.toggle('active', state.includeLyrics);
        showToast(state.includeLyrics ? '가사 내용 검색 켜짐' : '가사 내용 검색 꺼짐');
        renderSearchList();
    });

    // 주제 칩 바
    UI.topicChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.topic-chip');
        if (!chip) return;
        if (chip.dataset.action === 'all') {
            state.selectedMajor = null;
            state.selectedSub = null;
            syncTopicChipState();
            renderSearchList();
            if (UI.searchJumpBar) {
                UI.searchJumpBar.querySelectorAll('.fav-jump-btn').forEach((b) => b.classList.remove('active'));
            }
            if (UI.hymnScrollArea) {
                UI.hymnScrollArea.scrollTo({ top: 0, behavior: 'smooth' });
            }
        } else if (chip.dataset.action === 'picker') {
            renderTopicSheet();
            UI.topicSheetOverlay.classList.remove('hidden');
        } else if (chip.dataset.major) {
            state.selectedMajor = chip.dataset.major;
            state.selectedSub = null;
            syncTopicChipState();
            renderSearchList();
        }
    });

    function scrollRowToTop(scrollArea, row, highlight = true) {
        if (!scrollArea || !row) return;
        const areaRect = scrollArea.getBoundingClientRect();
        const rowRect = row.getBoundingClientRect();
        const targetTop = scrollArea.scrollTop + (rowRect.top - areaRect.top) - 6;
        scrollArea.scrollTo({
            top: Math.max(0, targetTop),
            behavior: 'smooth'
        });
        if (highlight) {
            row.classList.remove('jump-highlight');
            void row.offsetWidth;
            row.classList.add('jump-highlight');
        }
    }

    // 찾기 화면 100·200·300·400·500번대 바로 이동
    if (UI.searchJumpBar) {
        UI.searchJumpBar.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-jump-target]');
            if (!btn) return;
            const targetNo = parseInt(btn.dataset.jumpTarget, 10);
            const rows = Array.from(UI.hymnList.querySelectorAll('.hymn-row'));
            if (rows.length === 0) return;

            UI.searchJumpBar.querySelectorAll('.fav-jump-btn').forEach((b) => {
                b.classList.toggle('active', b === btn);
            });

            let found = rows.find((row) => parseInt(row.dataset.no, 10) >= targetNo);
            const hasExactRange = rows.some((row) => {
                const n = parseInt(row.dataset.no, 10);
                return n >= targetNo && n < targetNo + 100;
            });

            if (!found) {
                found = rows[rows.length - 1];
            }

            scrollRowToTop(UI.hymnScrollArea, found, true);

            if (!hasExactRange) {
                showToast(`${targetNo}번대 곡이 현재 목록에 없어 가까운 위치로 이동했습니다`);
            }
        });
    }

    // 즐겨찾기만 토글 칩
    if (UI.favOnlyChip) {
        UI.favOnlyChip.addEventListener('click', () => {
            state.showFavsOnly = !state.showFavsOnly;
            UI.favOnlyChip.classList.toggle('active', state.showFavsOnly);
            UI.favOnlyChip.setAttribute('aria-pressed', String(state.showFavsOnly));
            renderSearchList();
        });
    }

    // 찬송가 리스트 클릭 (찾기 & 즐겨찾기 공용 핸들러)
    function handleHymnListClick(e) {
        if (e.target.closest('[data-yt-link]')) {
            e.stopPropagation();
            return;
        }
        const favBtn = e.target.closest('[data-fav-no]');
        if (favBtn) {
            e.stopPropagation();
            toggleFavorite(parseInt(favBtn.dataset.favNo, 10));
            return;
        }
        const contiBtn = e.target.closest('[data-conti-no]');
        if (contiBtn) {
            e.stopPropagation();
            toggleHymnInActiveConti(parseInt(contiBtn.dataset.contiNo, 10), '찬송');
            return;
        }
        const row = e.target.closest('.hymn-row');
        if (row) {
            openViewer(parseInt(row.dataset.no, 10), { contiPlay: false });
        }
    }

    UI.hymnList.addEventListener('click', handleHymnListClick);
    UI.favHymnList.addEventListener('click', handleHymnListClick);

    // 즐겨찾기 100·200·300·400·500번대 바로 이동
    if (UI.favJumpBar) {
        UI.favJumpBar.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-jump-target]');
            if (!btn) return;
            const targetNo = parseInt(btn.dataset.jumpTarget, 10);
            const rows = Array.from(UI.favHymnList.querySelectorAll('.hymn-row'));
            if (rows.length === 0) {
                showToast('저장된 즐겨찾기 찬송이 없습니다');
                return;
            }

            UI.favJumpBar.querySelectorAll('.fav-jump-btn').forEach((b) => {
                b.classList.toggle('active', b === btn);
            });

            let found = rows.find((row) => parseInt(row.dataset.no, 10) >= targetNo);
            const hasExactRange = rows.some((row) => {
                const n = parseInt(row.dataset.no, 10);
                return n >= targetNo && n < targetNo + 100;
            });

            if (!found) {
                found = rows[rows.length - 1];
            }

            scrollRowToTop(UI.favScrollArea, found, true);

            if (!hasExactRange) {
                showToast(`${targetNo}번대 즐겨찾기 곡이 없어 가까운 위치로 이동했습니다`);
            }
        });
    }

    // 즐겨찾기 전체를 콘티에 담기
    if (UI.addAllFavsToContiBtn) {
        UI.addAllFavsToContiBtn.addEventListener('click', () => {
            const conti = getActiveConti();
            if (!conti || state.favorites.length === 0) return;
            const existing = new Set(conti.items.map((i) => i.no));
            let added = 0;
            state.favorites.forEach((no) => {
                if (!existing.has(no)) {
                    conti.items.push({ no, role: '찬송' });
                    added++;
                }
            });
            saveContis();
            showToast(added > 0 ? `'${conti.name}'에 ${added}곡 추가됨` : '이미 모두 콘티에 담겨 있습니다');
            renderFavoritesTab();
        });
    }

    // 빠른 번호 이동 레일
    UI.fastScrollRail.addEventListener('click', (e) => {
        const btn = e.target.closest('.rail-dot');
        if (!btn) return;
        const targetNo = parseInt(btn.dataset.target, 10);
        const rows = UI.hymnList.querySelectorAll('.hymn-row');
        for (const row of rows) {
            if (parseInt(row.dataset.no, 10) >= targetNo) {
                scrollRowToTop(UI.hymnScrollArea, row, true);
                break;
            }
        }
    });

    // 주제 바텀시트
    UI.closeTopicSheetBtn.addEventListener('click', () => UI.topicSheetOverlay.classList.add('hidden'));
    UI.topicSheetOverlay.addEventListener('click', (e) => {
        if (e.target === UI.topicSheetOverlay) UI.topicSheetOverlay.classList.add('hidden');
    });
    UI.topicSheetBody.addEventListener('click', (e) => {
        const allBtn = e.target.closest('[data-pick-all]');
        if (allBtn) {
            state.selectedMajor = null;
            state.selectedSub = null;
            syncTopicChipState();
            renderSearchList();
            UI.topicSheetOverlay.classList.add('hidden');
            return;
        }
        const subBtn = e.target.closest('[data-pick-sub]');
        if (subBtn) {
            state.selectedMajor = subBtn.dataset.pickMajor;
            state.selectedSub = subBtn.dataset.pickSub;
            syncTopicChipState();
            renderSearchList();
            UI.topicSheetOverlay.classList.add('hidden');
            return;
        }
        const majorBtn = e.target.closest('[data-pick-major]');
        if (majorBtn) {
            state.selectedMajor = majorBtn.dataset.pickMajor;
            state.selectedSub = null;
            syncTopicChipState();
            renderSearchList();
            UI.topicSheetOverlay.classList.add('hidden');
        }
    });

    // 예배 콘티 이벤트
    function createNewContiPrompt() {
        const today = new Date();
        const defaultName = `${today.getMonth() + 1}/${today.getDate()} 예배 콘티`;
        const name = window.prompt('새 예배 콘티 이름을 입력하세요:', defaultName);
        if (!name || !name.trim()) return;
        const newConti = { id: `conti-${Date.now()}`, name: name.trim(), items: [] };
        state.contis.push(newConti);
        state.activeContiId = newConti.id;
        saveContis();
        renderContiTab();
        if (UI.contiPickerOverlay) UI.contiPickerOverlay.classList.add('hidden');
        showToast(`'${newConti.name}' 생성됨`);
    }

    if (UI.contiPickerBtn) {
        UI.contiPickerBtn.addEventListener('click', () => {
            renderContiPickerSheet();
            if (UI.contiPickerOverlay) UI.contiPickerOverlay.classList.remove('hidden');
        });
    }

    if (UI.closeContiPickerBtn) {
        UI.closeContiPickerBtn.addEventListener('click', () => {
            if (UI.contiPickerOverlay) UI.contiPickerOverlay.classList.add('hidden');
        });
    }

    if (UI.contiPickerOverlay) {
        UI.contiPickerOverlay.addEventListener('click', (e) => {
            if (e.target === UI.contiPickerOverlay) UI.contiPickerOverlay.classList.add('hidden');
        });
    }

    if (UI.contiPickerList) {
        UI.contiPickerList.addEventListener('click', (e) => {
            const delBtn = e.target.closest('[data-delete-conti-id]');
            if (delBtn) {
                e.stopPropagation();
                if (state.contis.length <= 1) return;
                const targetId = delBtn.dataset.deleteContiId;
                const target = state.contis.find((c) => c.id === targetId);
                if (!target || !window.confirm(`'${target.name}' 콘티를 삭제할까요?`)) return;
                state.contis = state.contis.filter((c) => c.id !== targetId);
                if (state.activeContiId === targetId) {
                    state.activeContiId = state.contis[0].id;
                }
                saveContis();
                renderContiTab();
                renderContiPickerSheet();
                showToast('콘티가 삭제되었습니다');
                return;
            }
            const item = e.target.closest('[data-pick-conti-id]');
            if (!item) return;
            state.activeContiId = item.dataset.pickContiId;
            saveContis();
            renderContiTab();
            if (UI.contiPickerOverlay) UI.contiPickerOverlay.classList.add('hidden');
        });
    }

    UI.newContiBtn.addEventListener('click', createNewContiPrompt);
    if (UI.sheetNewContiBtn) {
        UI.sheetNewContiBtn.addEventListener('click', createNewContiPrompt);
    }

    UI.renameContiBtn.addEventListener('click', () => {
        const conti = getActiveConti();
        const name = window.prompt('콘티 이름을 수정하세요:', conti.name);
        if (!name || !name.trim()) return;
        conti.name = name.trim();
        saveContis();
        renderContiTab();
        showToast('콘티 이름이 변경되었습니다');
    });

    UI.deleteContiBtn.addEventListener('click', () => {
        if (state.contis.length <= 1) return;
        const conti = getActiveConti();
        if (!window.confirm(`'${conti.name}' 콘티를 삭제할까요?`)) return;
        state.contis = state.contis.filter((c) => c.id !== conti.id);
        state.activeContiId = state.contis[0].id;
        saveContis();
        renderContiTab();
        showToast('콘티가 삭제되었습니다');
    });

    UI.copyContiBtn.addEventListener('click', async () => {
        const conti = getActiveConti();
        if (!conti || conti.items.length === 0) {
            showToast('복사할 찬송이 없습니다');
            return;
        }
        const lines = [`[${conti.name}]`];
        conti.items.forEach((item, idx) => {
            const h = hymnByNo.get(item.no);
            if (!h) return;
            const newNo = state.oldToNewMap[h.no];
            const newStr = newNo ? ` (새 ${newNo}장)` : '';
            const roleStr = item.role ? `[${item.role}] ` : '';
            lines.push(`${idx + 1}. ${roleStr}${h.no}장 ${h.title}${newStr}`);
        });
        const text = lines.join('\n');
        try {
            await navigator.clipboard.writeText(text);
            showToast('예배 콘티가 클립보드에 복사되었습니다');
        } catch {
            showToast('복사에 실패했습니다');
        }
    });

    if (UI.startContiPlayBtn) {
        UI.startContiPlayBtn.addEventListener('click', () => {
            const conti = getActiveConti();
            if (!conti || conti.items.length === 0) return;
            openViewer(conti.items[0].no, { contiPlay: true, contiIndex: 0 });
        });
    }

    if (UI.openContiAddModalBtn) {
        UI.openContiAddModalBtn.addEventListener('click', () => {
            const conti = getActiveConti();
            UI.contiAddTitle.textContent = `'${conti.name}'에 찬송 추가`;
            UI.contiAddSearchInput.value = '';
            renderContiAddResults();
            UI.contiAddOverlay.classList.remove('hidden');
            setTimeout(() => UI.contiAddSearchInput.focus(), 60);
        });
    }

    UI.closeContiAddBtn.addEventListener('click', () => UI.contiAddOverlay.classList.add('hidden'));
    UI.contiAddOverlay.addEventListener('click', (e) => {
        if (e.target === UI.contiAddOverlay) UI.contiAddOverlay.classList.add('hidden');
    });
    UI.contiAddSearchInput.addEventListener('input', renderContiAddResults);
    UI.contiRoleChips.addEventListener('click', (e) => {
        const chip = e.target.closest('.role-chip');
        if (!chip) return;
        state.contiAddRole = chip.dataset.role;
        UI.contiRoleChips.querySelectorAll('.role-chip').forEach((c) => {
            c.classList.toggle('active', c === chip);
        });
    });
    UI.contiAddResults.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-add-no]');
        if (!btn) return;
        addHymnToActiveConti(parseInt(btn.dataset.addNo, 10), state.contiAddRole);
    });

    UI.contiItemsList.addEventListener('click', (e) => {
        const conti = getActiveConti();
        if (!conti) return;

        const upBtn = e.target.closest('[data-move-up]');
        if (upBtn) {
            e.stopPropagation();
            const i = parseInt(upBtn.dataset.moveUp, 10);
            if (i > 0) {
                [conti.items[i - 1], conti.items[i]] = [conti.items[i], conti.items[i - 1]];
                saveContis();
                renderContiTab();
            }
            return;
        }
        const downBtn = e.target.closest('[data-move-down]');
        if (downBtn) {
            e.stopPropagation();
            const i = parseInt(downBtn.dataset.moveDown, 10);
            if (i < conti.items.length - 1) {
                [conti.items[i], conti.items[i + 1]] = [conti.items[i + 1], conti.items[i]];
                saveContis();
                renderContiTab();
            }
            return;
        }
        const rmBtn = e.target.closest('[data-remove-idx]');
        if (rmBtn) {
            e.stopPropagation();
            const i = parseInt(rmBtn.dataset.removeIdx, 10);
            conti.items.splice(i, 1);
            saveContis();
            renderContiTab();
            showToast('콘티에서 제거했습니다');
            return;
        }
        const row = e.target.closest('.conti-item-row');
        if (row) {
            const idx = parseInt(row.dataset.contiIdx, 10);
            openViewer(parseInt(row.dataset.no, 10), { contiPlay: true, contiIndex: idx });
        }
    });

    // 뷰어 컨트롤
    UI.viewerBackBtn.addEventListener('click', closeViewer);
    if (UI.viewerHomeBtn) {
        UI.viewerHomeBtn.addEventListener('click', () => {
            closeViewer();
            switchTab('search');
            if (UI.hymnScrollArea) UI.hymnScrollArea.scrollTop = 0;
        });
    }
    UI.exitContiModeBtn.addEventListener('click', () => {
        state.contiPlayMode = false;
        updateViewerHeader();
        showToast('일반 찬송가 보기로 전환');
    });
    UI.viewerFavBtn.addEventListener('click', () => {
        if (state.currentHymn) toggleFavorite(state.currentHymn.no);
    });
    UI.viewerContiBtn.addEventListener('click', () => {
        if (state.currentHymn) toggleHymnInActiveConti(state.currentHymn.no, '찬송');
    });

    if (UI.viewerQuickSearchBtn) {
        UI.viewerQuickSearchBtn.addEventListener('click', () => {
            const isHidden = UI.viewerQuickSearchBar.classList.toggle('hidden');
            if (!isHidden) {
                UI.viewerSearchInput.value = '';
                UI.viewerSearchResults.classList.add('hidden');
                UI.viewerSearchInput.focus();
            }
        });
    }
    UI.closeViewerSearchBtn.addEventListener('click', () => {
        UI.viewerQuickSearchBar.classList.add('hidden');
    });
    UI.viewerSearchInput.addEventListener('input', () => {
        const q = UI.viewerSearchInput.value.trim();
        if (!q) {
            UI.viewerSearchResults.classList.add('hidden');
            return;
        }
        const list = filterHymns(q, { includeLyrics: false }).slice(0, 20);
        if (list.length === 0) {
            UI.viewerSearchResults.innerHTML = '<div class="viewer-result-row" style="color:var(--text-secondary);">검색 결과가 없습니다</div>';
        } else {
            UI.viewerSearchResults.innerHTML = list.map((h) => `
                <div class="viewer-result-row" data-jump-no="${h.no}">
                    <span class="viewer-result-no">${h.no}장</span>
                    <span>${escapeHtml(h.title)}</span>
                </div>
            `).join('');
        }
        UI.viewerSearchResults.classList.remove('hidden');
    });
    UI.viewerSearchResults.addEventListener('click', (e) => {
        const row = e.target.closest('[data-jump-no]');
        if (!row) return;
        UI.viewerQuickSearchBar.classList.add('hidden');
        openViewer(parseInt(row.dataset.jumpNo, 10), { contiPlay: false, isPopState: true });
    });

    UI.prevBtn.addEventListener('click', () => navigateViewer(-1));
    UI.nextBtn.addEventListener('click', () => navigateViewer(1));
    UI.viewModeToggleBtn.addEventListener('click', () => {
        state.viewMode = state.viewMode === 'lyrics' ? 'score' : 'lyrics';
        localStorage.setItem('hymn_viewMode', state.viewMode);
        updateViewModeUI();
    });
    if (UI.scoreToneBtn) {
        UI.scoreToneBtn.addEventListener('click', () => {
            const idx = SCORE_TONES.indexOf(state.scoreTone);
            applyScoreTone(SCORE_TONES[(idx + 1) % SCORE_TONES.length], true);
        });
    }
    if (UI.fitToggleBtn) {
        UI.fitToggleBtn.addEventListener('click', cycleDisplayMode);
    }

    UI.fontDecBtn.addEventListener('click', () => {
        state.lyricsFontSize = Math.max(15, state.lyricsFontSize - 2);
        localStorage.setItem('hymn_lyricsFontSize', String(state.lyricsFontSize));
        applyLyricsFontSize();
    });
    UI.fontIncBtn.addEventListener('click', () => {
        state.lyricsFontSize = Math.min(32, state.lyricsFontSize + 2);
        localStorage.setItem('hymn_lyricsFontSize', String(state.lyricsFontSize));
        applyLyricsFontSize();
    });

    // 뷰어 제스처 (스와이프 넘김 + 더블탭/더블클릭 모드 전환)
    let touchStartX = 0;
    let touchStartY = 0;
    let touchStartTime = 0;
    let lastTapTime = 0;

    UI.viewerBody.addEventListener('touchstart', (e) => {
        if (e.touches.length === 1) {
            touchStartX = e.touches[0].clientX;
            touchStartY = e.touches[0].clientY;
            touchStartTime = Date.now();
        }
    }, { passive: true });

    UI.viewerBody.addEventListener('touchend', (e) => {
        if (e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        const dt = Date.now() - touchStartTime;

        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 420) {
            navigateViewer(dx < 0 ? 1 : -1);
            return;
        }
        if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
            const now = Date.now();
            if (now - lastTapTime > 50 && now - lastTapTime < 340 && state.viewMode === 'score') {
                cycleDisplayMode();
                lastTapTime = 0;
                return;
            }
            lastTapTime = now;
        }
    });

    UI.viewerBody.addEventListener('dblclick', () => {
        if (state.viewMode === 'score') cycleDisplayMode();
    });

    // 키보드 단축키
    window.addEventListener('keydown', (e) => {
        if (UI.viewerView.classList.contains('hidden')) return;
        if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown') {
            e.preventDefault();
            navigateViewer(1);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
            e.preventDefault();
            navigateViewer(-1);
        } else if (e.key === 'f' || e.key === 'F') {
            e.preventDefault();
            if (state.viewMode === 'score') cycleDisplayMode();
        } else if (e.key === 'Escape') {
            if (state.displayMode === 'fit-immersive') {
                setDisplayMode('fit-entire', true);
            } else {
                closeViewer();
            }
        }
    });

    window.addEventListener('popstate', (e) => {
        if (e.state && e.state.view === 'viewer') {
            openViewer(e.state.no, { isPopState: true });
        } else if (!UI.viewerView.classList.contains('hidden')) {
            closeViewer();
        }
    });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (state.currentHymn && !UI.viewerView.classList.contains('hidden') && state.viewMode === 'score') {
                applyScoreFit();
            }
        }, 80);
    });

    // 설정 바텀시트
    UI.settingsBtn.addEventListener('click', () => {
        UI.darkModeToggle.checked = state.darkMode;
        UI.scoreToneSelect.value = state.scoreTone;
        UI.fitModeSelect.value = state.displayMode;
        UI.chordsToggle.checked = state.chordsEnabled;
        if (UI.youtubeModeSelect) UI.youtubeModeSelect.value = state.youtubeMode;
        UI.settingsOverlay.classList.remove('hidden');
    });
    UI.closeSettingsBtn.addEventListener('click', () => UI.settingsOverlay.classList.add('hidden'));
    UI.settingsOverlay.addEventListener('click', (e) => {
        if (e.target === UI.settingsOverlay) UI.settingsOverlay.classList.add('hidden');
    });

    UI.darkModeToggle.addEventListener('change', (e) => applyDarkMode(e.target.checked));
    UI.scoreToneSelect.addEventListener('change', (e) => applyScoreTone(e.target.value, true));
    UI.fitModeSelect.addEventListener('change', (e) => setDisplayMode(e.target.value, true));
    UI.chordsToggle.addEventListener('change', (e) => {
        state.chordsEnabled = e.target.checked;
        localStorage.setItem('hymn_chordsEnabled', String(state.chordsEnabled));
        if (state.currentHymn && state.viewMode === 'score') renderScore(state.currentHymn);
    });
    if (UI.youtubeModeSelect) {
        UI.youtubeModeSelect.addEventListener('change', (e) => {
            state.youtubeMode = e.target.value;
            try {
                localStorage.setItem('hymn_youtubeMode', state.youtubeMode);
            } catch {}
            renderActiveView();
            if (state.currentHymn && !UI.viewerView.classList.contains('hidden')) {
                updateViewerHeader();
            }
            const names = { default: '기본 (찬송가 전체)', mr: '피아노 반주 (MR)', choir: '찬양 · 성가대' };
            showToast(`유튜브 검색: ${names[state.youtubeMode] || '기본'}`);
        });
    }

    // 전용 초대 링크 복사
    const copyInviteLinkBtn = document.getElementById('copyInviteLinkBtn');
    if (copyInviteLinkBtn) {
        copyInviteLinkBtn.addEventListener('click', async () => {
            const savedKey = localStorage.getItem('hymn_access_key_v1') || '';
            if (!savedKey) return;
            const inviteUrl = `${location.origin}${location.pathname}?key=${encodeURIComponent(savedKey)}`;
            try {
                await navigator.clipboard.writeText(inviteUrl);
                showToast('전용 초대 링크가 복사되었습니다');
            } catch {
                showToast('링크 복사에 실패했습니다');
            }
        });
    }

    // =========================================================================
    // 초대 링크 전용 접근 검증 (SHA-256 해시 대조 — 평문 키 미노출)
    // =========================================================================
    const ACCESS_HASH = '66463b7dc92c45e1089d2ef084c14a80b1706798d550ff273160db06b7006420';
    const ACCESS_STORAGE_KEY = 'hymn_access_key_v1';

    function sha256Fallback(ascii) {
        const rightRotate = (v, amt) => (v >>> amt) | (v << (32 - amt));
        const maxWord = Math.pow(2, 32);
        let result = '';
        const words = [];
        const asciiBitLength = ascii.length * 8;
        const hash = [];
        const k = [];
        let primeCounter = 0;
        const isComposite = {};
        for (let candidate = 2; primeCounter < 64; candidate++) {
            if (!isComposite[candidate]) {
                for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
                hash[primeCounter] = (Math.pow(candidate, 0.5) * maxWord) | 0;
                k[primeCounter++] = (Math.pow(candidate, 1 / 3) * maxWord) | 0;
            }
        }
        ascii += '\x80';
        while ((ascii.length % 64) - 56) ascii += '\x00';
        for (let i = 0; i < ascii.length; i++) {
            const j = ascii.charCodeAt(i);
            words[i >> 2] |= j << (((3 - i) % 4) * 8);
        }
        words[words.length] = (asciiBitLength / maxWord) | 0;
        words[words.length] = asciiBitLength;
        for (let j = 0; j < words.length;) {
            const w = words.slice(j, (j += 16));
            const oldHash = hash.slice(0);
            for (let i = 0; i < 64; i++) {
                const w15 = w[i - 15], w2 = w[i - 2];
                const a = hash[0], e = hash[4];
                const temp1 = hash[7]
                    + (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25))
                    + ((e & hash[5]) ^ ((~e) & hash[6]))
                    + k[i]
                    + (w[i] = (i < 16) ? w[i] : (
                        w[i - 16]
                        + (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3))
                        + w[i - 7]
                        + (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                    ) | 0);
                const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22))
                    + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
                hash.unshift((temp1 + temp2) | 0);
                hash[4] = (hash[4] + temp1) | 0;
                hash.pop();
            }
            for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
        }
        for (let i = 0; i < 8; i++) {
            for (let j = 3; j + 1; j--) {
                const b = (hash[i] >> (j * 8)) & 255;
                result += (b < 16 ? '0' : '') + b.toString(16);
            }
        }
        return result;
    }

    async function sha256Hex(str) {
        if (window.crypto && window.crypto.subtle) {
            try {
                const buf = new TextEncoder().encode(str);
                const digest = await window.crypto.subtle.digest('SHA-256', buf);
                return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
            } catch {
                return sha256Fallback(str);
            }
        }
        return sha256Fallback(str);
    }

    function extractInviteKeyFromUrl() {
        const searchParams = new URLSearchParams(location.search);
        const fromQuery = searchParams.get('key') || searchParams.get('k');
        if (fromQuery) return fromQuery.trim();
        if (location.hash) {
            const hashStr = location.hash.replace(/^#/, '');
            const hashParams = new URLSearchParams(hashStr.includes('=') ? hashStr : `key=${hashStr}`);
            const fromHash = hashParams.get('key') || hashParams.get('k');
            if (fromHash) return fromHash.trim();
        }
        return '';
    }

    async function verifyInviteKey(candidate) {
        if (!candidate) return false;
        const digest = await sha256Hex(candidate.trim());
        return digest === ACCESS_HASH;
    }

    // =========================================================================
    // 초기화
    // =========================================================================
    let appInitialized = false;
    function init() {
        if (appInitialized) return;
        appInitialized = true;

        applyDarkMode(state.darkMode);
        applyScoreTone(state.scoreTone, false);
        applyLyricsFontSize();
        updateDisplayModeUI();
        updateViewModeUI();
        initTopicChips();
        updateNavBadges();
        renderSearchList();
        loadHymnIndex();

        // 서비스 워커 등록 (배포된 HTTPS 환경에서 PWA 오프라인 지원)
        if ('serviceWorker' in navigator) {
            const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
            if (isLocal) {
                navigator.serviceWorker.getRegistrations().then((regs) => {
                    regs.forEach((reg) => reg.unregister());
                }).catch(() => {});
            } else {
                navigator.serviceWorker.register('sw.js').catch(() => {});
            }
        }
    }

    function dismissSplash(startMs) {
        const splash = document.getElementById('appSplash');
        if (!splash) return;
        const elapsed = Date.now() - startMs;
        const wait = Math.max(0, 520 - elapsed);
        setTimeout(() => {
            splash.classList.add('fade-out');
            setTimeout(() => splash.classList.add('hidden'), 360);
        }, wait);
    }

    async function bootstrapWithGate() {
        const splashStart = Date.now();
        const accessGate = document.getElementById('accessGate');
        const gateForm = document.getElementById('gateForm');
        const gateKeyInput = document.getElementById('gateKeyInput');
        const gateError = document.getElementById('gateError');

        const urlKey = extractInviteKeyFromUrl();
        const savedKey = localStorage.getItem(ACCESS_STORAGE_KEY) || '';
        const candidate = urlKey || savedKey;

        if (candidate && await verifyInviteKey(candidate)) {
            localStorage.setItem(ACCESS_STORAGE_KEY, candidate);
            if (accessGate) accessGate.classList.add('hidden');
            UI.app.classList.remove('hidden');
            init();
            dismissSplash(splashStart);
            return;
        }

        // 미인증 상태: 게이트 표시
        UI.app.classList.add('hidden');
        if (accessGate) accessGate.classList.remove('hidden');
        if (urlKey && gateError) {
            gateError.classList.remove('hidden');
        }
        dismissSplash(splashStart);

        if (gateForm) {
            gateForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const entered = (gateKeyInput ? gateKeyInput.value : '').trim();
                if (await verifyInviteKey(entered)) {
                    localStorage.setItem(ACCESS_STORAGE_KEY, entered);
                    if (gateError) gateError.classList.add('hidden');
                    if (accessGate) accessGate.classList.add('hidden');
                    UI.app.classList.remove('hidden');
                    init();
                } else {
                    if (gateError) gateError.classList.remove('hidden');
                    if (gateKeyInput) {
                        gateKeyInput.value = '';
                        gateKeyInput.focus();
                    }
                }
            });
        }
    }

    bootstrapWithGate();
});

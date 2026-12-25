/**
 * topics.js - 통일찬송가(1~558장) 공식 주제별 분류 데이터
 */
(function () {
    const TOPIC_RANGES = [
        // 예배 (1~72)
        { start: 1, end: 8, major: '예배', sub: '송영' },
        { start: 9, end: 55, major: '예배', sub: '찬양과 경배' },
        { start: 56, end: 58, major: '예배', sub: '주일' },
        { start: 59, end: 62, major: '예배', sub: '폐회' },
        { start: 63, end: 68, major: '예배', sub: '아침과 저녁' },
        { start: 69, end: 72, major: '예배', sub: '헌금' },

        // 성부 (73~80)
        { start: 73, end: 80, major: '성부', sub: '창조와 섭리' },

        // 성자 (81~168)
        { start: 81, end: 103, major: '성자', sub: '예수 그리스도' },
        { start: 104, end: 107, major: '성자', sub: '강림' },
        { start: 108, end: 126, major: '성자', sub: '탄생' },
        { start: 127, end: 133, major: '성자', sub: '생애' },
        { start: 134, end: 148, major: '성자', sub: '고난' },
        { start: 149, end: 160, major: '성자', sub: '부활' },
        { start: 161, end: 168, major: '성자', sub: '재림' },

        // 성령 (169~181)
        { start: 169, end: 181, major: '성령', sub: '성령' },

        // 구원 (182~219)
        { start: 182, end: 202, major: '구원', sub: '속죄' },
        { start: 203, end: 209, major: '구원', sub: '거듭남' },
        { start: 210, end: 219, major: '구원', sub: '성결' },

        // 천국 (220~233)
        { start: 220, end: 233, major: '천국', sub: '천국' },

        // 성경 (234~241)
        { start: 234, end: 241, major: '성경', sub: '성경' },

        // 교회 (242~280)
        { start: 242, end: 250, major: '교회', sub: '하나님 나라' },
        { start: 251, end: 277, major: '교회', sub: '전도와 선교' },
        { start: 278, end: 280, major: '교회', sub: '친교와 봉사' },

        // 성례와 예식 (281~295)
        { start: 281, end: 285, major: '성례와 예식', sub: '성찬' },
        { start: 286, end: 288, major: '성례와 예식', sub: '혼례' },
        { start: 289, end: 295, major: '성례와 예식', sub: '장례' },

        // 절기와 행사 (296~312)
        { start: 296, end: 297, major: '절기와 행사', sub: '신년' },
        { start: 298, end: 301, major: '절기와 행사', sub: '어린이' },
        { start: 302, end: 303, major: '절기와 행사', sub: '청년' },
        { start: 304, end: 304, major: '절기와 행사', sub: '어버이' },
        { start: 305, end: 305, major: '절기와 행사', sub: '가정' },
        { start: 306, end: 312, major: '절기와 행사', sub: '감사절' },

        // 성도의 생애 (313~402)
        { start: 313, end: 329, major: '성도의 생애', sub: '부르심과 영접' },
        { start: 330, end: 339, major: '성도의 생애', sub: '회개와 사죄' },
        { start: 340, end: 345, major: '성도의 생애', sub: '신뢰와 확신' },
        { start: 346, end: 362, major: '성도의 생애', sub: '소명과 헌신' },
        { start: 363, end: 367, major: '성도의 생애', sub: '시련과 극복' },
        { start: 368, end: 383, major: '성도의 생애', sub: '봉사와 충성' },
        { start: 384, end: 402, major: '성도의 생애', sub: '분투와 승리' },

        // 그리스도인의 삶 (403~545)
        { start: 403, end: 418, major: '그리스도인의 삶', sub: '은혜와 사랑' },
        { start: 419, end: 463, major: '그리스도인의 삶', sub: '인도와 보호' },
        { start: 464, end: 478, major: '그리스도인의 삶', sub: '평안과 위로' },
        { start: 479, end: 487, major: '그리스도인의 삶', sub: '기도와 간구' },
        { start: 488, end: 489, major: '그리스도인의 삶', sub: '축복과 감사' },
        { start: 490, end: 504, major: '그리스도인의 삶', sub: '주와 동행' },
        { start: 505, end: 508, major: '그리스도인의 삶', sub: '주를 본받음' },
        { start: 509, end: 522, major: '그리스도인의 삶', sub: '제자의 길' },
        { start: 523, end: 527, major: '그리스도인의 삶', sub: '성도의 교제' },
        { start: 528, end: 529, major: '그리스도인의 삶', sub: '신유' },
        { start: 530, end: 545, major: '그리스도인의 삶', sub: '소망' },

        // 송영과 영창 (546~558)
        { start: 546, end: 558, major: '송영과 영창', sub: '송영과 영창' }
    ];

    const QUICK_MAJORS = [
        '성도의 생애',
        '그리스도인의 삶',
        '예배',
        '성자',
        '구원',
        '교회',
        '성령',
        '천국',
        '성경',
        '성례와 예식',
        '절기와 행사',
        '성부',
        '송영과 영창'
    ];

    function getTopic(no) {
        for (const r of TOPIC_RANGES) {
            if (no >= r.start && no <= r.end) {
                return { major: r.major, sub: r.sub };
            }
        }
        return { major: '예배', sub: '찬양' };
    }

    function formatTopicLabel(topic) {
        if (!topic) return '';
        if (topic.sub === topic.major) return topic.major;
        return `${topic.sub}, ${topic.major}`;
    }

    // Build structured tree for the topic picker modal
    const topicTreeMap = new Map();
    TOPIC_RANGES.forEach((r) => {
        if (!topicTreeMap.has(r.major)) {
            topicTreeMap.set(r.major, { major: r.major, count: 0, subs: [] });
        }
        const entry = topicTreeMap.get(r.major);
        const count = r.end - r.start + 1;
        entry.count += count;
        entry.subs.push({ sub: r.sub, start: r.start, end: r.end, count });
    });

    window.hymnTopics = {
        ranges: TOPIC_RANGES,
        quickMajors: QUICK_MAJORS,
        tree: Array.from(topicTreeMap.values()),
        getTopic,
        formatTopicLabel
    };
})();

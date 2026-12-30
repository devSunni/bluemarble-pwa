(function (global) {
  'use strict';

  const STARTING_CASH = 300; // 만 원
  const START_SALARY = 20;   // 만 원
  const WELFARE_FEE = 15;    // 만 원
  const ISLAND_BAIL = 20;    // 만 원
  const SPACE_FEE = 20;      // 만 원 (컬럼비아호 소유주 있을 때)
  const MAX_TURNS_SPEED = 20;
  const TOURIST_WIN_COUNT = 4;
  const TRIPLE_COLOR_WIN_COUNT = 3;

  const COLOR_GROUPS = {
    g1: { id: 'g1', name: '동남아·동북아', color: '#10b981', light: '#d1fae5', border: '#059669', line: 0 },
    g2: { id: 'g2', name: '아시아·지중해', color: '#06b6d4', light: '#cffafe', border: '#0891b2', line: 0 },
    g3: { id: 'g3', name: '북유럽·그리스', color: '#f97316', light: '#ffedd5', border: '#ea580c', line: 1 },
    g4: { id: 'g4', name: '중부유럽·캐나다', color: '#ec4899', light: '#fce7f3', border: '#db2777', line: 1 },
    g5: { id: 'g5', name: '남미·오세아니아', color: '#ef4444', light: '#fee2e2', border: '#dc2626', line: 2 },
    g6: { id: 'g6', name: '휴양·이베리아', color: '#8b5cf6', light: '#ede9fe', border: '#7c3aed', line: 2 },
    g7: { id: 'g7', name: '핵심 대도시', color: '#2563eb', light: '#dbeafe', border: '#1d4ed8', line: 3 },
    g8: { id: 'g8', name: '글로벌 메트로', color: '#d97706', light: '#fef3c7', border: '#b45309', line: 3 }
  };

  // 건설 비용 (구역/라인별 오리지널 부루마불 비율 반영, 단위: 만 원)
  const LINE_BUILD_COSTS = {
    0: { villa: 5, building: 15, hotel: 25, landmark: 25 },
    1: { villa: 10, building: 30, hotel: 50, landmark: 50 },
    2: { villa: 15, building: 45, hotel: 75, landmark: 75 },
    3: { villa: 20, building: 60, hotel: 100, landmark: 100 }
  };

  function getGridPosition(index) {
    if (index <= 10) return { row: 11, col: 11 - index, side: 0 };
    if (index <= 20) return { row: 11 - (index - 10), col: 1, side: 1 };
    if (index <= 30) return { row: 1, col: 1 + (index - 20), side: 2 };
    return { row: 1 + (index - 30), col: 11, side: 3 };
  }

  function makeCity(index, name, shortName, country, flag, group, price, tolls, landmarkName, landmarkIcon) {
    const pos = getGridPosition(index);
    const build = LINE_BUILD_COSTS[COLOR_GROUPS[group].line];
    return {
      index,
      type: 'city',
      name,
      shortName,
      country,
      flag,
      group,
      line: COLOR_GROUPS[group].line,
      price,
      build,
      tolls, // [base, villa, building, hotel, landmark]
      landmarkName,
      landmarkIcon,
      row: pos.row,
      col: pos.col,
      side: pos.side,
      corner: false
    };
  }

  function makeTourist(index, name, shortName, country, flag, price, toll, icon, desc, isFlagship) {
    const pos = getGridPosition(index);
    const line = index < 10 ? 0 : index < 20 ? 1 : index < 30 ? 2 : 3;
    return {
      index,
      type: 'tourist',
      name,
      shortName,
      country,
      flag,
      group: 'tourist',
      line,
      price,
      toll,
      icon,
      desc,
      isFlagship: Boolean(isFlagship),
      row: pos.row,
      col: pos.col,
      side: pos.side,
      corner: false
    };
  }

  function makeSpecial(index, type, name, shortName, icon, desc, corner) {
    const pos = getGridPosition(index);
    const line = index < 10 ? 0 : index < 20 ? 1 : index < 30 ? 2 : 3;
    return {
      index,
      type,
      name,
      shortName,
      icon,
      desc,
      line,
      row: pos.row,
      col: pos.col,
      side: pos.side,
      corner: Boolean(corner)
    };
  }

  // 씨앗사 오리지널 부루마불 40칸 정통 배치 + 모두의마블 랜드마크 확장
  const BOARD_TILES = [
    // Line 0 (Bottom, 0~9)
    makeSpecial(0, 'start', '출발', '출발', '🏁', '지나가거나 도착하면 월급 20만 원!', true),
    makeCity(1, '타이베이', '타이베이', '대만', '🇹🇼', 'g1', 5, [1, 3, 10, 25, 45], '타이베이 101', '🗼'),
    makeSpecial(2, 'key', '황금열쇠', '황금열쇠', '🔑', '두근두근 행운의 황금열쇠 카드!', false),
    makeCity(3, '베이징', '베이징', '중국', '🇨🇳', 'g1', 8, [2, 5, 18, 45, 75], '만리장성', '🏯'),
    makeCity(4, '마닐라', '마닐라', '필리핀', '🇵🇭', 'g1', 8, [2, 5, 18, 45, 75], '리잘 기념탑', '🏛️'),
    makeTourist(5, '제주도', '제주도', '대한민국', '🇰🇷', 20, 30, '🏝️', '아름다운 화산섬 관광지! 인수 불가'),
    makeCity(6, '싱가포르', '싱가포르', '싱가포르', '🇸🇬', 'g2', 10, [3, 8, 27, 55, 90], '마리나베이', '🚢'),
    makeSpecial(7, 'key', '황금열쇠', '황금열쇠', '🔑', '두근두근 행운의 황금열쇠 카드!', false),
    makeCity(8, '카이로', '카이로', '이집트', '🇪🇬', 'g2', 10, [3, 8, 27, 55, 90], '대피라미드', '🔺'),
    makeCity(9, '이스탄불', '이스탄불', '튀르키예', '🇹🇷', 'g2', 12, [4, 10, 30, 60, 100], '블루모스크', '🕌'),

    // Line 1 (Left, 10~19)
    makeSpecial(10, 'island', '무인도', '무인도', '🌴', '3턴 동안 휴식! 더블·탈출권·20만 원으로 탈출!', true),
    makeCity(11, '아테네', '아테네', '그리스', '🇬🇷', 'g3', 14, [5, 14, 35, 70, 115], '파르테논 신전', '🏛️'),
    makeSpecial(12, 'key', '황금열쇠', '황금열쇠', '🔑', '두근두근 행운의 황금열쇠 카드!', false),
    makeCity(13, '코펜하겐', '코펜하겐', '덴마크', '🇩🇰', 'g3', 16, [6, 16, 40, 75, 125], '인어공주 동상', '🧜'),
    makeCity(14, '스톡홀름', '스톡홀름', '스웨덴', '🇸🇪', 'g3', 16, [6, 16, 40, 75, 125], '노벨 박물관', '🏅'),
    makeTourist(15, '콩코드 여객기', '콩코드', '초음속기', '✈️', 20, 30, '✈️', '초음속 제트 여객기! 인수 불가'),
    makeCity(16, '베른', '베른', '스위스', '🇨🇭', 'g4', 18, [7, 18, 45, 80, 135], '알프스 시계탑', '🕰️'),
    makeSpecial(17, 'key', '황금열쇠', '황금열쇠', '🔑', '두근두근 행운의 황금열쇠 카드!', false),
    makeCity(18, '베를린', '베를린', '독일', '🇩🇪', 'g4', 18, [7, 18, 45, 80, 135], '브란덴부르크 문', '🏛️'),
    makeCity(19, '오타와', '오타와', '캐나다', '🇨🇦', 'g4', 20, [8, 20, 50, 85, 145], '메이플 궁전', '🍁'),

    // Line 2 (Top, 20~29)
    makeSpecial(20, 'welfare_receive', '사회복지기금', '복지기금', '🎁', '모여있는 사회복지기금을 모두 받아요! (비어있으면 축제 찬스!)', true),
    makeCity(21, '부에노스아이레스', '부에노스', '아르헨티나', '🇦🇷', 'g5', 22, [9, 22, 55, 95, 160], '오벨리스크', '🗼'),
    makeSpecial(22, 'key', '황금열쇠', '황금열쇠', '🔑', '두근두근 행운의 황금열쇠 카드!', false),
    makeCity(23, '상파울루', '상파울루', '브라질', '🇧🇷', 'g5', 24, [10, 24, 60, 100, 170], '삼바 스타디움', '🏟️'),
    makeCity(24, '시드니', '시드니', '호주', '🇦🇺', 'g5', 24, [10, 24, 60, 100, 170], '오페라 하우스', '🎭'),
    makeTourist(25, '부산', '부산', '대한민국', '🇰🇷', 50, 60, '🌊', '광안대교가 빛나는 해양도시! 인수 불가'),
    makeCity(26, '하와이', '하와이', '미국', '🇺🇸', 'g6', 26, [11, 26, 65, 110, 185], '와이키키 리조트', '🌺'),
    makeCity(27, '리스본', '리스본', '포르투갈', '🇵🇹', 'g6', 26, [11, 26, 65, 110, 185], '벨렝 탑', '🏰'),
    makeTourist(28, '퀸 엘리자베스 호', '유람선', '초호화선', '🚢', 30, 35, '🚢', '세계 일주 초호화 크루즈! 인수 불가'),
    makeCity(29, '마드리드', '마드리드', '스페인', '🇪🇸', 'g6', 28, [12, 28, 70, 120, 200], '로열 스타디움', '⚽'),

    // Line 3 (Right, 30~39)
    makeSpecial(30, 'space', '우주여행', '우주여행', '🚀', '다음 턴에 로켓을 타고 보드 어디든 날아가요!', true),
    makeCity(31, '도쿄', '도쿄', '일본', '🇯🇵', 'g7', 30, [13, 30, 75, 130, 215], '도쿄 타워', '🗼'),
    makeTourist(32, '컬럼비아호', '컬럼비아', '우주왕복선', '🛸', 45, 45, '🛸', '우주여행 탑승료 20만 원을 받는 우주선!'),
    makeCity(33, '파리', '파리', '프랑스', '🇫🇷', 'g7', 32, [14, 32, 80, 140, 230], '에펠탑', '🗼'),
    makeCity(34, '로마', '로마', '이탈리아', '🇮🇹', 'g7', 32, [14, 32, 80, 140, 230], '콜로세움', '🏟️'),
    makeSpecial(35, 'key', '황금열쇠', '황금열쇠', '🔑', '두근두근 행운의 황금열쇠 카드!', false),
    makeCity(36, '런던', '런던', '영국', '🇬🇧', 'g8', 35, [16, 36, 90, 160, 260], '빅벤 시계탑', '🕰️'),
    makeCity(37, '뉴욕', '뉴욕', '미국', '🇺🇸', 'g8', 35, [16, 36, 90, 160, 260], '자유의 여신상', '🗽'),
    makeSpecial(38, 'welfare_pay', '사회복지기금 접수', '기금접수', '💝', '사회복지기금 15만 원을 저금통에 기부해요!', false),
    makeTourist(39, '서울', '서울', '대한민국', '🇰🇷', 100, 200, '👑', '부루마불 최고 명품 도시! 남산타워가 우뚝!', true)
  ];

  // 귀여운 6종 캐릭터 (초등학생 취향 저격!)
  const CHARACTERS = [
    {
      id: 'leo',
      name: '레오',
      title: '용감한 사자 탐험가',
      emoji: '🦁',
      color: '#ef4444',
      light: '#fee2e2',
      dark: '#b91c1c',
      shadow: 'rgba(239, 68, 68, 0.35)'
    },
    {
      id: 'ruby',
      name: '루비',
      title: '똑똑한 토끼 파일럿',
      emoji: '🐰',
      color: '#2563eb',
      light: '#dbeafe',
      dark: '#1d4ed8',
      shadow: 'rgba(37, 99, 235, 0.35)'
    },
    {
      id: 'popo',
      name: '포포',
      title: '느긋한 판다 선장',
      emoji: '🐼',
      color: '#10b981',
      light: '#d1fae5',
      dark: '#047857',
      shadow: 'rgba(16, 185, 129, 0.35)'
    },
    {
      id: 'coco',
      name: '코코',
      title: '재빠른 여우 마법사',
      emoji: '🦊',
      color: '#f59e0b',
      light: '#fef3c7',
      dark: '#b45309',
      shadow: 'rgba(245, 158, 11, 0.35)'
    },
    {
      id: 'dino',
      name: '디노',
      title: '씩씩한 공룡 우주인',
      emoji: '🦖',
      color: '#8b5cf6',
      light: '#ede9fe',
      dark: '#6d28d9',
      shadow: 'rgba(139, 92, 246, 0.35)'
    },
    {
      id: 'momo',
      name: '모모',
      title: '럭키 고양이 기사',
      emoji: '🐱',
      color: '#ec4899',
      light: '#fce7f3',
      dark: '#be185d',
      shadow: 'rgba(236, 72, 153, 0.35)'
    }
  ];

  // 황금열쇠 20종 (오리지널 부루마불 감성 + 모두의마블 축제/천사카드)
  const GOLDEN_KEYS = [
    { id: 'escape', title: '무인도 탈출권', icon: '🗝️', kind: 'keep', item: 'escape', desc: '무인도에 갇혔을 때 바로 탈출할 수 있는 마법 열쇠! (보관 가능)' },
    { id: 'angel', title: '천사 우대권', icon: '😇', kind: 'keep', item: 'angel', desc: '상대방 도시에 도착했을 때 통행료를 1번 무료로 면제! (보관 가능)' },
    { id: 'festival', title: '세계 축제 개최!', icon: '🎪', kind: 'festival', desc: '내가 가진 도시 1곳에 신나는 축제를 열어 통행료를 2배로 올려요!' },
    { id: 'lottery', title: '행운의 복권 당첨!', icon: '🎉', kind: 'gain', amount: 30, desc: '와우! 세계 여행 복권에 당첨되어 30만 원을 받아요!' },
    { id: 'nobel', title: '노벨 평화상 수상', icon: '🏅', kind: 'gain', amount: 30, desc: '훌륭한 활약으로 노벨 평화상 상금 30만 원을 받아요!' },
    { id: 'scholarship', title: '어린이 장학금', icon: '🎓', kind: 'gain', amount: 15, desc: '열심히 세계를 공부한 보상으로 장학금 15만 원을 받아요!' },
    { id: 'pension', title: '저축 만기 축하', icon: '💰', kind: 'gain', amount: 20, desc: '차곡차곡 모은 세계여행 적금이 만기! 20만 원을 받아요!' },
    { id: 'birthday', title: '생일 축하 파티!', icon: '🎂', kind: 'collect_all', amount: 5, desc: '오늘은 내 생일! 다른 모든 친구들에게 축하금 5만 원씩 받아요!' },
    { id: 'highway', title: '고속도로 질주!', icon: '🏎️', kind: 'move_to', target: 0, collectSalary: true, desc: '출발지까지 논스톱 직행! 월급 20만 원도 함께 받아요!' },
    { id: 'space_invite', title: '우주여행 초대권', icon: '🚀', kind: 'move_to', target: 30, collectSalary: false, desc: '우주정거장으로 즉시 이동! 다음 턴에 원하는 도시로 날아가요!' },
    { id: 'jeju_trip', title: '제주도 수학여행', icon: '🏝️', kind: 'move_to', target: 5, collectSalary: true, desc: '신나는 제주도로 바로 이동해요! 출발을 지나면 월급도 쏙!' },
    { id: 'seoul_trip', title: '서울 관광 초대', icon: '🇰🇷', kind: 'move_to', target: 39, collectSalary: false, desc: '대한민국 수도 서울로 즉시 이동해요!' },
    { id: 'back3', title: '앗! 지갑을 흘렸어', icon: '⏪', kind: 'move_rel', steps: -3, desc: '깜빡하고 물건을 두고 왔어요! 뒤로 3칸 이동해요.' },
    { id: 'forward2', title: '순풍에 돛 달고!', icon: '⏩', kind: 'move_rel', steps: 2, desc: '시원한 바람을 타고 앞으로 2칸 더 신나게 이동해요!' },
    { id: 'island_go', title: '폭풍우로 무인도행', icon: '🌪️', kind: 'go_island', desc: '갑자기 폭풍우가 몰아쳐 무인도로 떠내려갔어요!' },
    { id: 'hospital', title: '감기 예방접종', icon: '🏥', kind: 'pay_bank', amount: 10, desc: '건강한 여행을 위해 병원비 10만 원을 내요.' },
    { id: 'speeding', title: '과속 딱지 주의!', icon: '🚓', kind: 'pay_welfare', amount: 15, desc: '신호를 어겨 벌금 15만 원을 사회복지기금에 넣어요!' },
    { id: 'donate', title: '따뜻한 기부 천사', icon: '💝', kind: 'pay_welfare', amount: 10, desc: '어려운 이웃을 돕기 위해 10만 원을 사회복지기금에 기부해요!' },
    { id: 'repair', title: '건물 안전 점검', icon: '🛠️', kind: 'repair', villaFee: 3, buildingFee: 5, hotelFee: 8, desc: '내 건물을 튼튼하게! 별장 3만, 빌딩 5만, 호텔·랜드마크 8만 원씩 수리비를 내요.' },
    { id: 'bonus_oddeven', title: '마법 주사위 선물', icon: '🎲', kind: 'oddeven', amount: 1, desc: '홀/짝 주사위 아이템을 1개 더 선물로 받아요!' }
  ];

  // 라인별 구매 가능 칸 인덱스 (라인 독점 판정용)
  const LINE_BUYABLE_TILES = [0, 1, 2, 3].map((lineIdx) =>
    BOARD_TILES.filter((t) => t.line === lineIdx && (t.type === 'city' || t.type === 'tourist')).map((t) => t.index)
  );

  // 그룹별 도시 인덱스 (컬러 독점 판정용)
  const GROUP_TILES = {};
  Object.keys(COLOR_GROUPS).forEach((gid) => {
    GROUP_TILES[gid] = BOARD_TILES.filter((t) => t.group === gid).map((t) => t.index);
  });

  const TOURIST_TILES = BOARD_TILES.filter((t) => t.type === 'tourist').map((t) => t.index);

  const api = {
    STARTING_CASH,
    START_SALARY,
    WELFARE_FEE,
    ISLAND_BAIL,
    SPACE_FEE,
    MAX_TURNS_SPEED,
    TOURIST_WIN_COUNT,
    TRIPLE_COLOR_WIN_COUNT,
    COLOR_GROUPS,
    LINE_BUILD_COSTS,
    BOARD_TILES,
    CHARACTERS,
    GOLDEN_KEYS,
    LINE_BUYABLE_TILES,
    GROUP_TILES,
    TOURIST_TILES,
    getGridPosition
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BlueMarbleData = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

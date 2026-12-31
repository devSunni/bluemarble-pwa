(function (global) {
  'use strict';

  // 오리지널 씨앗사 부루마불 정통 기준 (초등학생 암산 친화: 만 원 정수 단위)
  const STARTING_CASH = 300;   // 초기 자금 300만 원
  const START_SALARY = 20;     // 출발지 통과/도착 월급 20만 원
  const WELFARE_FEE = 15;      // 사회복지기금 접수처 15만 원
  const ISLAND_BAIL = 20;      // 무인도 보트 탈출 비용 20만 원
  const SPACE_FEE = 20;        // 우주여행 탑승료 (컬럼비아호 주인에게 지불)
  const SELL_RATE = 0.5;       // 오리지널 은행 반액 매각 (50%)
  const DEFAULT_TURN_LIMIT = 25;

  // 원작 씨앗사 부루마불 4개 구역별 컬러 그룹
  const COLOR_GROUPS = {
    g1: { id: 'g1', name: '제1구역 · 아시아', color: '#16a34a', light: '#dcfce7', border: '#15803d', line: 0 },
    g2: { id: 'g2', name: '제1구역 · 아시아·아프리카', color: '#0d9488', light: '#ccfbf1', border: '#0f766e', line: 0 },
    g3: { id: 'g3', name: '제2구역 · 북유럽·그리스', color: '#ea580c', light: '#ffedd5', border: '#c2410c', line: 1 },
    g4: { id: 'g4', name: '제2구역 · 유럽·캐나다', color: '#db2777', light: '#fce7f3', border: '#be185d', line: 1 },
    g5: { id: 'g5', name: '제3구역 · 남미·호주', color: '#dc2626', light: '#fee2e2', border: '#b91c1c', line: 2 },
    g6: { id: 'g6', name: '제3구역 · 휴양·이베리아', color: '#7c3aed', light: '#ede9fe', border: '#6d28d9', line: 2 },
    g7: { id: 'g7', name: '제4구역 · 세계 대도시', color: '#2563eb', light: '#dbeafe', border: '#1d4ed8', line: 3 },
    g8: { id: 'g8', name: '제4구역 · 최고급 도시', color: '#b45309', light: '#fef3c7', border: '#92400e', line: 3 }
  };

  // 구역(라인)별 정통 건설 비용 (별장 / 빌딩 / 호텔, 단위: 만 원)
  const LINE_BUILD_COSTS = {
    0: { villa: 5, building: 15, hotel: 25 },
    1: { villa: 10, building: 30, hotel: 50 },
    2: { villa: 15, building: 45, hotel: 75 },
    3: { villa: 20, building: 60, hotel: 100 }
  };

  function getGridPosition(index) {
    if (index <= 10) return { row: 11, col: 11 - index, side: 0 };
    if (index <= 20) return { row: 11 - (index - 10), col: 1, side: 1 };
    if (index <= 30) return { row: 1, col: 1 + (index - 20), side: 2 };
    return { row: 1 + (index - 30), col: 11, side: 3 };
  }

  function makeCity(index, name, shortName, country, countryCode, group, price, tolls, desc) {
    const pos = getGridPosition(index);
    const build = LINE_BUILD_COSTS[COLOR_GROUPS[group].line];
    return {
      index,
      type: 'city',
      name,
      shortName,
      country,
      countryCode,
      group,
      line: COLOR_GROUPS[group].line,
      price,
      build,
      tolls, // [대지, 별장, 빌딩, 호텔]
      desc,
      row: pos.row,
      col: pos.col,
      side: pos.side,
      corner: false
    };
  }

  function makeSpecialAsset(index, name, shortName, country, countryCode, price, toll, icon, desc, isFlagship) {
    const pos = getGridPosition(index);
    const line = index < 10 ? 0 : index < 20 ? 1 : index < 30 ? 2 : 3;
    return {
      index,
      type: 'special_asset',
      name,
      shortName,
      country,
      countryCode,
      group: 'special',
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

  function makeCornerOrEvent(index, type, name, shortName, icon, desc, corner) {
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

  // 씨앗사 오리지널 부루마불 40칸 정통 배치
  const BOARD_TILES = [
    // Line 0 (하단, 우→좌, 0~9)
    makeCornerOrEvent(0, 'start', '출발', '출발', '🏁', '세계여행의 시작점! 지나가거나 도착하면 월급 20만 원을 받아요.', true),
    makeCity(1, '타이베이', '타이베이', '대만', 'TW', 'g1', 5, [1, 3, 9, 25], '맛있는 야시장과 101타워가 있는 대만의 수도'),
    makeCornerOrEvent(2, 'key', '황금열쇠', '황금열쇠', '🔑', '행운이 가득한 황금열쇠 카드를 1장 뽑아요!', false),
    makeCity(3, '베이징', '베이징', '중국', 'CN', 'g1', 8, [1, 4, 18, 45], '만리장성과 자금성이 펼쳐진 중국의 수도'),
    makeCity(4, '마닐라', '마닐라', '필리핀', 'PH', 'g1', 8, [1, 4, 18, 45], '따뜻한 바다와 석양이 아름다운 필리핀의 수도'),
    makeSpecialAsset(5, '제주도', '제주도', '대한민국', 'KR', 20, 30, '🏝️', '건물을 짓지 않아도 통행료 30만 원! 아름다운 대한민국 대표 관광섬'),
    makeCity(6, '싱가포르', '싱가포르', '싱가포르', 'SG', 'g2', 10, [1, 6, 27, 55], '머라이언과 정원이 어우러진 깨끗한 도시 국가'),
    makeCornerOrEvent(7, 'key', '황금열쇠', '황금열쇠', '🔑', '행운이 가득한 황금열쇠 카드를 1장 뽑아요!', false),
    makeCity(8, '카이로', '카이로', '이집트', 'EG', 'g2', 10, [1, 6, 27, 55], '거대한 피라미드와 스핑크스가 숨 쉬는 이집트의 수도'),
    makeCity(9, '이스탄불', '이스탄불', '튀르키예', 'TR', 'g2', 12, [1, 8, 30, 60], '아시아와 유럽을 잇는 신비로운 역사의 도시'),

    // Line 1 (좌측, 하→상, 10~19)
    makeCornerOrEvent(10, 'island', '무인도', '무인도', '🌴', '3턴 동안 쉬어가요! 더블이 나오거나 무인도 탈출권·20만 원으로 탈출할 수 있어요.', true),
    makeCity(11, '아테네', '아테네', '그리스', 'GR', 'g3', 14, [1, 10, 35, 70], '파르테논 신전과 올림픽이 탄생한 그리스의 수도'),
    makeCornerOrEvent(12, 'key', '황금열쇠', '황금열쇠', '🔑', '행운이 가득한 황금열쇠 카드를 1장 뽑아요!', false),
    makeCity(13, '코펜하겐', '코펜하겐', '덴마크', 'DK', 'g3', 16, [2, 12, 40, 75], '인어공주 동상과 동화 같은 운하의 도시'),
    makeCity(14, '스톡홀름', '스톡홀름', '스웨덴', 'SE', 'g3', 16, [2, 12, 40, 75], '노벨상 시상식이 열리는 아름다운 북유럽 물의 도시'),
    makeSpecialAsset(15, '콩코드 여객기', '콩코드', '초음속기', null, 20, 30, '✈️', '하늘을 가르는 초음속 여객기! 건물 없이 통행료 30만 원'),
    makeCity(16, '베른', '베른', '스위스', 'CH', 'g4', 18, [2, 14, 45, 80], '알프스 설산과 곰 공원이 유명한 스위스의 수도'),
    makeCornerOrEvent(17, 'key', '황금열쇠', '황금열쇠', '🔑', '행운이 가득한 황금열쇠 카드를 1장 뽑아요!', false),
    makeCity(18, '베를린', '베를린', '독일', 'DE', 'g4', 18, [2, 14, 45, 80], '브란덴부르크 문과 예술이 살아 숨 쉬는 독일의 수도'),
    makeCity(19, '오타와', '오타와', '캐나다', 'CA', 'g4', 20, [2, 16, 50, 85], '단풍나무와 평화탑이 멋진 캐나다의 수도'),

    // Line 2 (상단, 좌→우, 20~29)
    makeCornerOrEvent(20, 'welfare_receive', '사회복지기금', '복지기금', '🎁', '사회복지기금 접수처에 모아둔 기금을 한 번에 모두 받아요!', true),
    makeCity(21, '부에노스아이레스', '부에노스', '아르헨티나', 'AR', 'g5', 22, [2, 18, 55, 95], '남미의 파리라 불리는 정열의 도시'),
    makeCornerOrEvent(22, 'key', '황금열쇠', '황금열쇠', '🔑', '행운이 가득한 황금열쇠 카드를 1장 뽑아요!', false),
    makeCity(23, '상파울루', '상파울루', '브라질', 'BR', 'g5', 24, [2, 20, 60, 100], '축구와 삼바의 열기가 넘치는 남미 최대 도시'),
    makeCity(24, '시드니', '시드니', '호주', 'AU', 'g5', 24, [2, 20, 60, 100], '오페라 하우스와 하버 브리지가 빛나는 호주의 항구 도시'),
    makeSpecialAsset(25, '부산', '부산', '대한민국', 'KR', 50, 60, '🌊', '해운대와 광안대교가 멋진 대한민국 제2의 도시! 통행료 60만 원'),
    makeCity(26, '하와이', '하와이', '미국', 'US', 'g6', 26, [3, 22, 65, 110], '와이키키 해변과 훌라춤이 반겨주는 태평양의 낙원'),
    makeCity(27, '리스본', '리스본', '포르투갈', 'PT', 'g6', 26, [3, 22, 65, 110], '노란 트램이 언덕을 달리는 대서양의 낭만 도시'),
    makeSpecialAsset(28, '퀸 엘리자베스 호', '유람선', '호화유람선', null, 30, 25, '🚢', '전 세계 바다를 누비는 초호화 크루즈 여객선! 통행료 25만 원'),
    makeCity(29, '마드리드', '마드리드', '스페인', 'ES', 'g6', 28, [3, 24, 70, 120], '왕궁과 열정적인 축구 경기장이 유명한 스페인의 수도'),

    // Line 3 (우측, 상→하, 30~39)
    makeCornerOrEvent(30, 'space', '우주여행', '우주여행', '🚀', '다음 턴에 보드판에서 가고 싶은 칸으로 어디든 로켓 여행! (컬럼비아호 주인이 있으면 탑승료 20만 원)', true),
    makeCity(31, '도쿄', '도쿄', '일본', 'JP', 'g7', 30, [3, 26, 75, 130], '도쿄타워와 활기찬 거리가 어우러진 일본의 수도'),
    makeSpecialAsset(32, '컬럼비아호', '컬럼비아', '우주왕복선', null, 45, 40, '🛸', '통행료 40만 원! 다른 사람이 우주여행을 출발할 때도 탑승료 20만 원을 받아요'),
    makeCity(33, '파리', '파리', '프랑스', 'FR', 'g7', 32, [3, 28, 80, 140], '에펠탑과 루브르 박물관이 있는 예술의 도시'),
    makeCity(34, '로마', '로마', '이탈리아', 'IT', 'g7', 32, [3, 28, 80, 140], '콜로세움과 트레비 분수가 있는 천년 역사의 도시'),
    makeCornerOrEvent(35, 'key', '황금열쇠', '황금열쇠', '🔑', '행운이 가득한 황금열쇠 카드를 1장 뽑아요!', false),
    makeCity(36, '런던', '런던', '영국', 'GB', 'g8', 35, [4, 30, 90, 160], '빅벤 시계탑과 빨간 2층 버스의 도시'),
    makeCity(37, '뉴욕', '뉴욕', '미국', 'US', 'g8', 35, [4, 30, 90, 160], '자유의 여신상과 타임스퀘어가 반짝이는 세계의 중심'),
    makeCornerOrEvent(38, 'welfare_pay', '사회복지기금 접수', '기금접수', '💝', '사회복지기금 15만 원을 저금통에 납부해요!', false),
    makeSpecialAsset(39, '서울', '서울', '대한민국', 'KR', 100, 200, '👑', '오리지널 부루마불 최강의 땅! 구입 100만 원, 통행료 무려 200만 원!', true)
  ];

  // 귀여운 6종 캐릭터 말
  const CHARACTERS = [
    { id: 'leo',  name: '레오', title: '용감한 사자',   emoji: '🦁', color: '#dc2626', light: '#fee2e2', dark: '#991b1b' },
    { id: 'ruby', name: '루비', title: '똑똑한 토끼',   emoji: '🐰', color: '#2563eb', light: '#dbeafe', dark: '#1e40af' },
    { id: 'popo', name: '포포', title: '느긋한 판다',   emoji: '🐼', color: '#16a34a', light: '#dcfce7', dark: '#166534' },
    { id: 'coco', name: '코코', title: '재빠른 여우',   emoji: '🦊', color: '#d97706', light: '#fef3c7', dark: '#92400e' },
    { id: 'dino', name: '디노', title: '씩씩한 공룡',   emoji: '🦖', color: '#7c3aed', light: '#ede9fe', dark: '#5b21b6' },
    { id: 'momo', name: '모모', title: '럭키 고양이',   emoji: '🐱', color: '#db2777', light: '#fce7f3', dark: '#9d174d' }
  ];

  // 오리지널 부루마불 지폐권종
  const BANKNOTES = [
    { value: 50, label: '50만', color: '#ea580c', bg: '#ffedd5' },
    { value: 10, label: '10만', color: '#16a34a', bg: '#dcfce7' },
    { value: 5,  label: '5만',  color: '#2563eb', bg: '#dbeafe' },
    { value: 1,  label: '1만',  color: '#db2777', bg: '#fce7f3' }
  ];

  // 오리지널 씨앗사 부루마불 정통 황금열쇠 24장!
  const GOLDEN_KEYS = [
    { id: 'free_pass_1', title: '우대권', icon: '🎫', kind: 'keep', item: 'pass', desc: '다른 사람의 도시에 도착했을 때 통행료를 1번 면제받아요! (보관 가능)' },
    { id: 'free_pass_2', title: '우대권', icon: '🎫', kind: 'keep', item: 'pass', desc: '다른 사람의 도시에 도착했을 때 통행료를 1번 면제받아요! (보관 가능)' },
    { id: 'escape_1', title: '무인도 탈출권', icon: '🗝️', kind: 'keep', item: 'escape', desc: '무인도에 갇혔을 때 바로 탈출할 수 있는 특수 열쇠! (보관 가능)' },
    { id: 'escape_2', title: '무인도 탈출권', icon: '🗝️', kind: 'keep', item: 'escape', desc: '무인도에 갇혔을 때 바로 탈출할 수 있는 특수 열쇠! (보관 가능)' },
    { id: 'half_sale', title: '반액 대매출!', icon: '🏷️', kind: 'half_sale', desc: '은행 긴급 매각! 내가 가진 가장 비싼 도시 1곳을 은행에 반값(50%)으로 팔아야 해요.' },
    { id: 'income_tax', title: '정기종합소득세', icon: '🧾', kind: 'building_tax', villaFee: 3, buildingFee: 10, hotelFee: 15, desc: '보유한 건물마다 세금을 내요! 별장 3만, 빌딩 10만, 호텔 15만 원씩 납부합니다.' },
    { id: 'repair', title: '건물 수리비', icon: '🛠️', kind: 'building_tax', villaFee: 3, buildingFee: 6, hotelFee: 10, desc: '건물을 안전하게 수리해요! 별장 3만, 빌딩 6만, 호텔 10만 원씩 납부합니다.' },
    { id: 'security_fee', title: '방범비 납부', icon: '🛡️', kind: 'building_tax', villaFee: 1, buildingFee: 3, hotelFee: 5, desc: '도시 방범비를 내요! 별장 1만, 빌딩 3만, 호텔 5만 원씩 납부합니다.' },
    { id: 'nobel', title: '노벨 평화상 수상', icon: '🏅', kind: 'gain', amount: 30, desc: '세계를 빛낸 공로로 노벨 평화상 상금 30만 원을 은행에서 받아요!' },
    { id: 'lottery', title: '복권 당첨!', icon: '🎉', kind: 'gain', amount: 20, desc: '축하합니다! 세계여행 복권에 당첨되어 20만 원을 받아요!' },
    { id: 'scholarship', title: '장학금 수여', icon: '🎓', kind: 'gain', amount: 10, desc: '성실한 세계여행 장학금으로 10만 원을 받아요!' },
    { id: 'pension', title: '연금 혜택', icon: '💰', kind: 'gain', amount: 5, desc: '은행에서 여행 연금 5만 원을 받아요!' },
    { id: 'birthday', title: '생일 축하합니다!', icon: '🎂', kind: 'collect_all', amount: 5, desc: '오늘은 즐거운 생일! 다른 모든 친구에게 축하금 5만 원씩 받아요!' },
    { id: 'highway', title: '고속도로', icon: '🏎️', kind: 'move_to', target: 0, collectSalary: true, desc: '출발지까지 직행! 한 바퀴 월급 20만 원도 함께 받아요!' },
    { id: 'space_invite', title: '우주여행 초대권', icon: '🚀', kind: 'move_to', target: 30, collectSalary: false, desc: '우주여행 승강장으로 이동! 다음 턴에 원하는 칸으로 날아가요!' },
    { id: 'jeju_tour', title: '제주도 관광여행', icon: '🏝️', kind: 'move_to', target: 5, collectSalary: true, desc: '아름다운 제주도로 바로 이동해요! 출발을 지나면 월급도 받아요.' },
    { id: 'busan_tour', title: '부산 관광여행', icon: '🌊', kind: 'move_to', target: 25, collectSalary: true, desc: '시원한 부산 바다로 바로 이동해요! 출발을 지나면 월급도 받아요.' },
    { id: 'seoul_tour', title: '서울 관광여행', icon: '👑', kind: 'move_to', target: 39, collectSalary: false, desc: '대한민국 수도 서울로 즉시 이동해요!' },
    { id: 'concorde_trip', title: '콩코드 여객기 여행', icon: '✈️', kind: 'move_to', target: 15, collectSalary: true, desc: '초음속 콩코드 여객기를 타러 이동해요!' },
    { id: 'welfare_div', title: '사회복지기금 배당', icon: '🎁', kind: 'move_to', target: 20, collectSalary: true, desc: '사회복지기금 수령처로 즉시 이동! 쌓인 기금을 모두 받아요!' },
    { id: 'back_2', title: '뒤로 2칸 이동', icon: '⏪', kind: 'move_rel', steps: -2, desc: '여행 가방을 두고 왔어요! 뒤로 2칸 돌아가요.' },
    { id: 'back_3', title: '뒤로 3칸 이동', icon: '⏪', kind: 'move_rel', steps: -3, desc: '길을 잠깐 잘못 들었어요! 뒤로 3칸 돌아가요.' },
    { id: 'go_island', title: '폭풍우! 무인도로', icon: '🌪️', kind: 'go_island', desc: '거센 파도를 만나 무인도로 떠내려갔어요!' },
    { id: 'hospital', title: '병원비 & 해외유학', icon: '🏥', kind: 'pay_bank', amount: 10, desc: '여행 중 감기 치료와 견학 비용으로 10만 원을 은행에 내요.' }
  ];

  const api = {
    STARTING_CASH,
    START_SALARY,
    WELFARE_FEE,
    ISLAND_BAIL,
    SPACE_FEE,
    SELL_RATE,
    DEFAULT_TURN_LIMIT,
    COLOR_GROUPS,
    LINE_BUILD_COSTS,
    BOARD_TILES,
    CHARACTERS,
    BANKNOTES,
    GOLDEN_KEYS,
    getGridPosition
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (global) {
    global.BlueMarbleData = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);

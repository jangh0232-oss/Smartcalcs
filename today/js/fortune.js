/* 오늘의 한눈 — 오늘의 운세 엔진 (날짜 시드 기반 결정론적, 5개 언어 KO·EN·ES·JA·ZH)
 * 같은 날짜 + 같은 띠/별자리 → 항상 같은 결과.
 * Android 위젯(FortuneEngine.kt)과 동일한 알고리즘(FNV-1a 32bit + LCG)을 사용합니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MPFortune = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh'];

  var ZODIACS = [
    { id: 'aries', emoji: '♈', name: { ko: '양자리', en: 'Aries', es: 'Aries', ja: 'おひつじ座', zh: '白羊座' } },
    { id: 'taurus', emoji: '♉', name: { ko: '황소자리', en: 'Taurus', es: 'Tauro', ja: 'おうし座', zh: '金牛座' } },
    { id: 'gemini', emoji: '♊', name: { ko: '쌍둥이자리', en: 'Gemini', es: 'Géminis', ja: 'ふたご座', zh: '双子座' } },
    { id: 'cancer', emoji: '♋', name: { ko: '게자리', en: 'Cancer', es: 'Cáncer', ja: 'かに座', zh: '巨蟹座' } },
    { id: 'leo', emoji: '♌', name: { ko: '사자자리', en: 'Leo', es: 'Leo', ja: 'しし座', zh: '狮子座' } },
    { id: 'virgo', emoji: '♍', name: { ko: '처녀자리', en: 'Virgo', es: 'Virgo', ja: 'おとめ座', zh: '处女座' } },
    { id: 'libra', emoji: '♎', name: { ko: '천칭자리', en: 'Libra', es: 'Libra', ja: 'てんびん座', zh: '天秤座' } },
    { id: 'scorpio', emoji: '♏', name: { ko: '전갈자리', en: 'Scorpio', es: 'Escorpio', ja: 'さそり座', zh: '天蝎座' } },
    { id: 'sagittarius', emoji: '♐', name: { ko: '사수자리', en: 'Sagittarius', es: 'Sagitario', ja: 'いて座', zh: '射手座' } },
    { id: 'capricorn', emoji: '♑', name: { ko: '염소자리', en: 'Capricorn', es: 'Capricornio', ja: 'やぎ座', zh: '摩羯座' } },
    { id: 'aquarius', emoji: '♒', name: { ko: '물병자리', en: 'Aquarius', es: 'Acuario', ja: 'みずがめ座', zh: '水瓶座' } },
    { id: 'pisces', emoji: '♓', name: { ko: '물고기자리', en: 'Pisces', es: 'Piscis', ja: 'うお座', zh: '双鱼座' } }
  ];

  var ZODIAC_INFO = {
    aries: { ko: '앞장서서 길을 여는 날', en: 'A day to step up and lead', es: 'Un día para dar el primer paso', ja: '先頭に立って道を開く日', zh: '带头开路的一天' },
    taurus: { ko: '천천히 쌓을수록 단단해지는 날', en: 'Slow and steady builds solid ground', es: 'Paso a paso se construye algo sólido', ja: 'ゆっくり積み重ねるほど強くなる日', zh: '慢慢积累更扎实的一天' },
    gemini: { ko: '말과 아이디어가 통하는 날', en: 'Words and ideas click today', es: 'Las palabras y las ideas conectan hoy', ja: '言葉とアイデアが通じる日', zh: '言语和点子畅通的一天' },
    cancer: { ko: '곁을 챙길수록 마음이 채워지는 날', en: 'Caring for others fills you up', es: 'Cuidar a los tuyos te llena por dentro', ja: '身近な人を大切にするほど満たされる日', zh: '照顾身边人让内心更充实的一天' },
    leo: { ko: '당당하게 나서면 빛이 따르는 날', en: 'Stand tall and the light follows', es: 'Con confianza, la luz te sigue', ja: '堂々と進めば光が差す日', zh: '自信向前，光芒跟随的一天' },
    virgo: { ko: '꼼꼼함이 실력으로 남는 날', en: 'Careful detail becomes your edge', es: 'El detalle cuidadoso se vuelve tu ventaja', ja: '丁寧さが実力になる日', zh: '细心变成本领的一天' },
    libra: { ko: '균형을 잡으면 일이 술술 풀리는 날', en: 'Balance makes things flow', es: 'Con equilibrio todo fluye', ja: 'バランスを取れば物事が進む日', zh: '掌握平衡，事情顺利的一天' },
    scorpio: { ko: '깊이 파고들면 답이 보이는 날', en: 'Dig deep and answers appear', es: 'Si profundizas, aparece la respuesta', ja: '深く掘り下げれば答えが見える日', zh: '深入挖掘就能看到答案的一天' },
    sagittarius: { ko: '멀리 내다볼수록 길이 열리는 날', en: 'Look far and the road opens', es: 'Mirar lejos abre el camino', ja: '遠くを見るほど道が開ける日', zh: '眼光越远，路越宽的一天' },
    capricorn: { ko: '한 걸음씩 쌓으면 이기는 날', en: 'One steady step wins the day', es: 'Un paso firme tras otro gana el día', ja: '一歩ずつ積み重ねれば勝てる日', zh: '一步步积累就能取胜的一天' },
    aquarius: { ko: '새로운 시도가 통하는 날', en: 'A day new ideas work', es: 'Un día en que lo nuevo funciona', ja: '新しい試みが通じる日', zh: '新尝试行得通的一天' },
    pisces: { ko: '직감을 믿으면 흐름을 타는 날', en: 'Trust your gut and ride the flow', es: 'Confía en tu intuición y sigue la corriente', ja: '直感を信じれば流れに乗れる日', zh: '相信直觉就能顺势的一天' }
  };

  var ZODIAC_TRAIT = {
    aries: { ko: '행동력', en: 'drive', es: 'iniciativa', ja: '行動力', zh: '行动力' },
    taurus: { ko: '지구력', en: 'patience', es: 'constancia', ja: '忍耐力', zh: '耐力' },
    gemini: { ko: '기민함', en: 'wit', es: 'agilidad mental', ja: '機転', zh: '机敏' },
    cancer: { ko: '다정함', en: 'warmth', es: 'cariño', ja: '優しさ', zh: '温情' },
    leo: { ko: '자신감', en: 'confidence', es: 'confianza', ja: '自信', zh: '自信' },
    virgo: { ko: '정확함', en: 'precision', es: 'precisión', ja: '正確さ', zh: '精准' },
    libra: { ko: '조화', en: 'harmony', es: 'armonía', ja: '調和', zh: '和谐' },
    scorpio: { ko: '집중력', en: 'focus', es: 'concentración', ja: '集中力', zh: '专注力' },
    sagittarius: { ko: '낙천성', en: 'optimism', es: 'optimismo', ja: '楽天家', zh: '乐观' },
    capricorn: { ko: '책임감', en: 'diligence', es: 'responsabilidad', ja: '責任感', zh: '责任感' },
    aquarius: { ko: '독창성', en: 'originality', es: 'originalidad', ja: '独創性', zh: '独创性' },
    pisces: { ko: '공감력', en: 'empathy', es: 'empatía', ja: '共感力', zh: '共情力' }
  };

  var ANIMALS = [
    { id: 'rat', emoji: '🐭', years: '1948·1960·1972·1984·1996·2008·2020', name: { ko: '쥐', en: 'Rat', es: 'Rata', ja: 'ねずみ', zh: '鼠' } },
    { id: 'ox', emoji: '🐮', years: '1949·1961·1973·1985·1997·2009·2021', name: { ko: '소', en: 'Ox', es: 'Buey', ja: 'うし', zh: '牛' } },
    { id: 'tiger', emoji: '🐯', years: '1950·1962·1974·1986·1998·2010·2022', name: { ko: '호랑이', en: 'Tiger', es: 'Tigre', ja: 'とら', zh: '虎' } },
    { id: 'rabbit', emoji: '🐰', years: '1951·1963·1975·1987·1999·2011·2023', name: { ko: '토끼', en: 'Rabbit', es: 'Conejo', ja: 'うさぎ', zh: '兔' } },
    { id: 'dragon', emoji: '🐲', years: '1952·1964·1976·1988·2000·2012·2024', name: { ko: '용', en: 'Dragon', es: 'Dragón', ja: 'たつ', zh: '龙' } },
    { id: 'snake', emoji: '🐍', years: '1953·1965·1977·1989·2001·2013·2025', name: { ko: '뱀', en: 'Snake', es: 'Serpiente', ja: 'へび', zh: '蛇' } },
    { id: 'horse', emoji: '🐴', years: '1954·1966·1978·1990·2002·2014·2026', name: { ko: '말', en: 'Horse', es: 'Caballo', ja: 'うま', zh: '马' } },
    { id: 'goat', emoji: '🐑', years: '1955·1967·1979·1991·2003·2015·2027', name: { ko: '양', en: 'Goat', es: 'Cabra', ja: 'ひつじ', zh: '羊' } },
    { id: 'monkey', emoji: '🐵', years: '1956·1968·1980·1992·2004·2016·2028', name: { ko: '원숭이', en: 'Monkey', es: 'Mono', ja: 'さる', zh: '猴' } },
    { id: 'rooster', emoji: '🐔', years: '1957·1969·1981·1993·2005·2017·2029', name: { ko: '닭', en: 'Rooster', es: 'Gallo', ja: 'とり', zh: '鸡' } },
    { id: 'dog', emoji: '🐶', years: '1958·1970·1982·1994·2006·2018·2030', name: { ko: '개', en: 'Dog', es: 'Perro', ja: 'いぬ', zh: '狗' } },
    { id: 'pig', emoji: '🐷', years: '1959·1971·1983·1995·2007·2019·2031', name: { ko: '돼지', en: 'Pig', es: 'Cerdo', ja: 'いのしし', zh: '猪' } }
  ];

  var ANIMAL_INFO = {
    rat: { ko: '눈치 빠른 한 수가 통하는 날', en: 'A quick read pays off today', es: 'Un buen instinto da resultado hoy', ja: '機転の一手が効く日', zh: '机灵一步奏效的一天' },
    ox: { ko: '묵묵히 해낸 일이 인정받는 날', en: 'Quiet effort gets noticed', es: 'El esfuerzo constante se reconoce hoy', ja: '黙々とやり遂げたことが認められる日', zh: '默默付出得到认可的一天' },
    tiger: { ko: '과감한 한 걸음이 기회를 부르는 날', en: 'A bold step invites opportunity', es: 'Un paso audaz abre oportunidades', ja: '思い切った一歩がチャンスを呼ぶ日', zh: '果断一步招来机会的一天' },
    rabbit: { ko: '부드러운 처신이 이기는 날', en: 'Gentle moves win the day', es: 'La suavidad te hace ganar hoy', ja: '柔らかな振る舞いが勝つ日', zh: '以柔克刚的一天' },
    dragon: { ko: '큰 그림이 현실로 다가오는 날', en: 'The big picture comes closer', es: 'El gran plan se acerca a la realidad', ja: '大きな構想が現実に近づく日', zh: '宏伟蓝图贴近现实的一天' },
    snake: { ko: '신중한 판단이 빛을 내는 날', en: 'Careful judgment shines', es: 'La prudencia brilla hoy', ja: '慎重な判断が光る日', zh: '审慎判断闪光的一天' },
    horse: { ko: '발 빠른 행동이 이득이 되는 날', en: 'Moving fast brings gains', es: 'Actuar rápido trae beneficio', ja: '素早い行動が実を結ぶ日', zh: '迅速行动获益的一天' },
    goat: { ko: '섬세한 배려가 복으로 돌아오는 날', en: 'Small kindness returns to you', es: 'La atención amable vuelve como fortuna', ja: '細やかな気配りが福で返る日', zh: '细腻体贴化为福气的一天' },
    monkey: { ko: '재치 있는 아이디어가 통하는 날', en: 'Clever ideas land well', es: 'Las ideas ingeniosas funcionan', ja: 'ひらめきが通じる日', zh: '机智点子行得通的一天' },
    rooster: { ko: '정확한 마무리가 실력을 보여 주는 날', en: 'A clean finish shows mastery', es: 'El buen cierre demuestra tu valía', ja: '正確な締めくくりが実力を示す日', zh: '精准收尾展现实力的一天' },
    dog: { ko: '진심이 그대로 전해지는 날', en: 'Sincerity comes through clearly', es: 'La sinceridad llega tal cual', ja: '真心がそのまま伝わる日', zh: '真心如实传达的一天' },
    pig: { ko: '넉넉한 마음이 좋은 인연을 부르는 날', en: 'A generous heart draws good ties', es: 'Un corazón generoso atrae buenas relaciones', ja: 'ゆとりのある心が良縁を呼ぶ日', zh: '宽厚之心招来良缘的一天' }
  };

  var ADVICE = [
    { ko: '작은 정리가 큰 흐름을 바꾸는 날이에요.', en: 'A small tidy-up shifts the whole day.', es: 'Un pequeño orden cambia el rumbo del día.', ja: '小さな整理が大きな流れを変える日です。', zh: '小小整理会改变整天节奏。' },
    { ko: '먼저 연락하면 생각보다 반갑게 맞아 줘요.', en: 'Reach out first — they will be glad you did.', es: 'Si escribes primero, te recibirán mejor de lo que crees.', ja: '先に連絡すると、思ったより喜ばれます。', zh: '主动联系，对方会比想象中更欢迎。' },
    { ko: '지출은 하나만 미루면 하루가 편해져요.', en: 'Hold off on one purchase and the day feels lighter.', es: 'Deja una compra para mañana y el día será más ligero.', ja: '出費を一つ先延ばしにすると楽になります。', zh: '支出延后一项，今天会轻松许多。' },
    { ko: '서두르기보다 한 번 더 확인하는 편이 이겨요.', en: 'Check once more instead of rushing.', es: 'Revisar una vez más gana a apurarse.', ja: '急ぐより、もう一度確認する方が勝ちます。', zh: '与其着急，不如再确认一次。' },
    { ko: '오래 미뤄 둔 일을 오늘 10분만 손대 보세요.', en: 'Give a long-delayed task just ten minutes.', es: 'Dedica diez minutos a eso que llevas tiempo posponiendo.', ja: '先延ばしにしていたことに今日10分だけ手をつけてみましょう。', zh: '拖延已久的事，今天先动手十分钟。' },
    { ko: '가까운 사람의 말을 끝까지 들어 주면 복이 와요.', en: 'Listen to someone close all the way through.', es: 'Escuchar hasta el final a alguien cercano te trae suerte.', ja: '身近な人の話を最後まで聞くと福が来ます。', zh: '把亲近人的话听完，福气自来。' },
    { ko: '작은 성공도 크게 기뻐하면 기운이 따라와요.', en: 'Celebrate a small win and momentum follows.', es: 'Celebra también los logros pequeños y la energía te sigue.', ja: '小さな成功も大きく喜ぶと運気がついてきます。', zh: '小有成就也尽情欢喜，好运相随。' },
    { ko: '결정 전에 숫자를 한 번만 다시 세어 보세요.', en: 'Recount the numbers once before deciding.', es: 'Antes de decidir, vuelve a contar los números una vez.', ja: '決める前に数字をもう一度だけ数え直しましょう。', zh: '决定前把数字再核一遍。' },
    { ko: '무리한 약속은 정중히 줄이는 게 좋아요.', en: 'Politely trim an overloaded promise.', es: 'Es bueno reducir con tacto los compromisos excesivos.', ja: '無理な約束は丁寧に減らすのが吉。', zh: '勉强的约定，礼貌地减掉更好。' },
    { ko: '몸을 조금 움직이면 막혔던 생각이 풀려요.', en: 'Move your body a little and the knot loosens.', es: 'Mover un poco el cuerpo desbloquea las ideas.', ja: '少し体を動かすと詰まっていた考えがほぐれます。', zh: '稍动一动身体，卡住的思路就通了。' },
    { ko: '오늘 산 물건은 하루 뒤에 다시 봐도 좋아요.', en: 'Sleep on today\'s purchase before committing.', es: 'Lo que compres hoy, míralo otra vez mañana.', ja: '今日買う物は一日置いてから見直してOK。', zh: '今天想买的东西，隔天再看也不迟。' },
    { ko: '자신의 속도를 지키면 결과가 더 좋아져요.', en: 'Keep your own pace and the result improves.', es: 'Mantén tu ritmo y el resultado mejora.', ja: '自分のペースを守ると結果が良くなります。', zh: '守住自己的节奏，结果会更好。' },
    { ko: '고맙다는 말 한마디가 관계를 데워 줘요.', en: 'One thank-you warms a relationship.', es: 'Un simple «gracias» calienta cualquier relación.', ja: '「ありがとう」のひと言が関係を温めます。', zh: '一句谢谢，让关系升温。' },
    { ko: '새 아이디어는 메모해 두기만 해도 반은 성공이에요.', en: 'Write the new idea down — half the win is there.', es: 'Anotar la idea nueva ya es media victoria.', ja: '新しいアイデアはメモするだけで半分成功です。', zh: '新点子记下来就已成功一半。' },
    { ko: '잘 안 풀릴 때는 자리를 바꿔 보세요.', en: 'Change seats when something will not click.', es: 'Si algo no fluye, cambia de lugar.', ja: 'うまくいかないときは場所を変えてみましょう。', zh: '不顺的时候，换个位置试试。' },
    { ko: '오늘의 선택은 생각보다 오래 기억에 남아요.', en: 'Today\'s choice stays in memory longer than you think.', es: 'La decisión de hoy se recuerda más de lo que crees.', ja: '今日の選択は思ったより長く記憶に残ります。', zh: '今天的选择，会比你想象中记更久。' }
  ];

  var COLORS = [
    { hex: '#10b981', name: { ko: '에메랄드', en: 'Emerald', es: 'Esmeralda', ja: 'エメラルド', zh: '翡翠绿' } },
    { hex: '#e8b84b', name: { ko: '골드', en: 'Gold', es: 'Dorado', ja: 'ゴールド', zh: '金色' } },
    { hex: '#3b82f6', name: { ko: '네이비', en: 'Navy', es: 'Azul marino', ja: 'ネイビー', zh: '藏青' } },
    { hex: '#ff7a6b', name: { ko: '코랄', en: 'Coral', es: 'Coral', ja: 'コーラル', zh: '珊瑚色' } },
    { hex: '#a78bfa', name: { ko: '라벤더', en: 'Lavender', es: 'Lavanda', ja: 'ラベンダー', zh: '薰衣草紫' } },
    { hex: '#38bdf8', name: { ko: '스카이', en: 'Sky', es: 'Cielo', ja: 'スカイブルー', zh: '天蓝' } },
    { hex: '#6ee7b7', name: { ko: '민트', en: 'Mint', es: 'Menta', ja: 'ミント', zh: '薄荷绿' } },
    { hex: '#fb7185', name: { ko: '로즈', en: 'Rose', es: 'Rosa', ja: 'ローズ', zh: '玫瑰红' } },
    { hex: '#e7d3a7', name: { ko: '샌드', en: 'Sand', es: 'Arena', ja: 'サンド', zh: '沙色' } },
    { hex: '#84cc16', name: { ko: '올리브', en: 'Olive', es: 'Oliva', ja: 'オリーブ', zh: '橄榄绿' } },
    { hex: '#8b5cf6', name: { ko: '퍼플', en: 'Purple', es: 'Púrpura', ja: 'パープル', zh: '紫色' } },
    { hex: '#cbd5e1', name: { ko: '실버', en: 'Silver', es: 'Plata', ja: 'シルバー', zh: '银色' } }
  ];

  var GRADES = [
    { min: 85, cls: 'great', label: { ko: '아주 좋음', en: 'Excellent', es: 'Excelente', ja: '絶好調', zh: '极佳' } },
    { min: 70, cls: 'good', label: { ko: '좋음', en: 'Good', es: 'Bueno', ja: '好調', zh: '不错' } },
    { min: 55, cls: 'steady', label: { ko: '무난', en: 'Steady', es: 'Estable', ja: 'ふつう', zh: '平稳' } },
    { min: 0, cls: 'careful', label: { ko: '차분히', en: 'Careful', es: 'Con calma', ja: '慎重に', zh: '从容' } }
  ];

  function fnv1a(str) {
    var h = 0x811c9dc5 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function lcg(state) {
    return (Math.imul(state, 1664525) + 1013904223) >>> 0;
  }

  /** dateKey: 'YYYY-MM-DD' (local date) */
  function compute(dateKey, kind, id) {
    var seed = fnv1a(dateKey + '|' + kind + ':' + id);
    var s = seed;
    function next() { s = lcg(s); return s / 4294967296; }
    next(); // warm-up
    var total = Math.floor(55 + next() * 42);       // 55..96
    var money = Math.floor(45 + next() * 55);       // 45..99
    var love = Math.floor(40 + next() * 60);        // 40..99
    var health = Math.floor(50 + next() * 50);      // 50..99
    var luckyNumber = 1 + Math.floor(next() * 45);  // 1..45
    var colorIdx = Math.floor(next() * COLORS.length);
    var adviceIdx = Math.floor(next() * ADVICE.length);
    var extraIdx = Math.floor(next() * 1000);
    return {
      date: dateKey, kind: kind, id: id, seed: seed,
      total: total, money: money, love: love, health: health,
      luckyNumber: luckyNumber,
      luckyColorIndex: colorIdx, luckyColor: COLORS[colorIdx],
      adviceIndex: adviceIdx, advice: ADVICE[adviceIdx],
      extraIndex: extraIdx
    };
  }

  function grade(score) {
    for (var i = 0; i < GRADES.length; i++) if (score >= GRADES[i].min) return GRADES[i];
    return GRADES[GRADES.length - 1];
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKeyOf(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  return {
    LANGS: LANGS,
    ZODIACS: ZODIACS, ZODIAC_INFO: ZODIAC_INFO, ZODIAC_TRAIT: ZODIAC_TRAIT,
    ANIMALS: ANIMALS, ANIMAL_INFO: ANIMAL_INFO,
    ADVICE: ADVICE, COLORS: COLORS, GRADES: GRADES,
    fnv1a: fnv1a, lcg: lcg, compute: compute, grade: grade, dateKeyOf: dateKeyOf
  };
});

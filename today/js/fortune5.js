/* 오늘한눈 — 생년월일 기반 3단 운세 엔진 v5 (하루 · 올해 · 평생, 5개 언어 KO·EN·ES·JA·ZH)
 * - 생년월일은 기기(localStorage)에만 저장되며 어디로도 전송하지 않습니다.
 * - 계산: 양력 별자리(12궁) · 띠(입춘 2/4 무렵 근사) · 년주 천간·지지(오행 + 음양) · 라이프패스(1~9)
 * - 모든 결과는 생년월일/날짜 시드 기반 결정론적(같은 입력 → 같은 결과).
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MPFortune5 = api;
})(typeof self !== 'undefined' ? self : this, function (root) {
  'use strict';

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh'];
  var ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'];
  var ELEMENT_HANJA = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
  var ELEMENT_NAME = {
    wood: { ko: '목(木)', en: 'Wood (木)', es: 'Madera (木)', ja: '木', zh: '木' },
    fire: { ko: '화(火)', en: 'Fire (火)', es: 'Fuego (火)', ja: '火', zh: '火' },
    earth: { ko: '토(土)', en: 'Earth (土)', es: 'Tierra (土)', ja: '土', zh: '土' },
    metal: { ko: '금(金)', en: 'Metal (金)', es: 'Metal (金)', ja: '金', zh: '金' },
    water: { ko: '수(水)', en: 'Water (水)', es: 'Agua (水)', ja: '水', zh: '水' }
  };
  var YINYANG = {
    yang: { ko: '양(陽)', en: 'Yang (陽)', es: 'Yang (陽)', ja: '陽', zh: '阳' },
    yin: { ko: '음(陰)', en: 'Yin (陰)', es: 'Yin (陰)', ja: '陰', zh: '阴' }
  };
  var STEM_K = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var STEM_H = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var BRANCH_K = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var BRANCH_H = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  // 오행별 상징색(천간): 목=청, 화=적, 토=황, 금=백, 수=흑
  var COLOR_NAME = {
    ko: ['푸른', '붉은', '누런', '흰', '검은'],
    en: ['Blue', 'Red', 'Yellow', 'White', 'Black'],
    es: ['Azul', 'Rojo', 'Amarillo', 'Blanco', 'Negro'],
    ja: ['青い', '赤い', '黄色い', '白い', '黒い'],
    zh: ['青', '红', '黄', '白', '黑']
  };
  var ANIMAL_FALLBACK = { ko: ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'] };

  var ZODIAC_CUT = [0, 20, 19, 21, 20, 21, 22, 23, 23, 23, 23, 22, 22];
  var ZODIAC_BY_MONTH = [null, 'aquarius', 'pisces', 'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn'];
  var ANIMAL_IDS = ['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'];

  // ───────────────────────── 계산 ─────────────────────────
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** 'YYYY-MM-DD' → {y,m,d} (실제 달력 날짜일 때만), 아니면 null */
  function parseBirth(str) {
    if (typeof str !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  /** 입춘(2월 4일 무렵) 근사: 1월·2월 3일 이전 출생은 전년도 띠·년주로 본다 */
  function adjustedYear(y, m, d) {
    return (m < 2 || (m === 2 && d < 4)) ? y - 1 : y;
  }
  function zodiacOf(m, d) {
    var prev = m === 1 ? 'capricorn' : ZODIAC_BY_MONTH[m - 1];
    return d >= ZODIAC_CUT[m] ? ZODIAC_BY_MONTH[m] : prev;
  }
  function stemIdxOf(year) { return ((year - 4) % 10 + 10) % 10; }
  function branchIdxOf(year) { return ((year - 4) % 12 + 12) % 12; }
  function lifePathOf(y, m, d) {
    var s = String(y) + pad2(m) + pad2(d), n = 0;
    for (var i = 0; i < s.length; i++) n += s.charCodeAt(i) - 48;
    while (n > 9) {
      var t = 0;
      while (n > 0) { t += n % 10; n = Math.floor(n / 10); }
      n = t;
    }
    return n;
  }

  function profileOf(birthStr) {
    var p = parseBirth(birthStr);
    if (!p) return null;
    var y2 = adjustedYear(p.y, p.m, p.d);
    var st = stemIdxOf(y2), br = branchIdxOf(y2);
    var elIdx = Math.floor(st / 2);
    return {
      birth: birthStr, y: p.y, m: p.m, d: p.d, cycleYear: y2,
      zodiac: zodiacOf(p.m, p.d),
      animal: ANIMAL_IDS[br], animalIdx: br,
      stemIdx: st, branchIdx: br,
      stemHanja: STEM_H[st], stemKo: STEM_K[st],
      branchHanja: BRANCH_H[br], branchKo: BRANCH_K[br],
      ganjiHanja: STEM_H[st] + BRANCH_H[br], ganjiKo: STEM_K[st] + BRANCH_K[br],
      elementIdx: elIdx, element: ELEMENTS[elIdx],
      yinYang: (st % 2 === 0) ? 'yang' : 'yin',
      lifePath: lifePathOf(p.y, p.m, p.d)
    };
  }

  function yearInfo(year) {
    var st = stemIdxOf(year), br = branchIdxOf(year);
    return {
      year: year, stemIdx: st, branchIdx: br,
      ganjiHanja: STEM_H[st] + BRANCH_H[br], ganjiKo: STEM_K[st] + BRANCH_K[br],
      colorIdx: Math.floor(st / 2), animalIdx: br, animal: ANIMAL_IDS[br]
    };
  }

  function yearLabel(year, lang) {
    var F = root.MPFortune;
    var yi = yearInfo(year), color = COLOR_NAME[lang][yi.colorIdx];
    var animalName = (F && F.ANIMALS[yi.animalIdx]) ? (F.ANIMALS[yi.animalIdx].name[lang] || F.ANIMALS[yi.animalIdx].name.ko) : ANIMAL_FALLBACK.ko[yi.animalIdx];
    if (lang === 'ko') return year + ' ' + yi.ganjiKo + '년 · ' + color + ' ' + animalName + '의 해';
    if (lang === 'ja') return year + ' ' + yi.ganjiHanja + '年 · ' + color + animalName + 'の年';
    if (lang === 'zh') return year + ' ' + yi.ganjiHanja + '年 · ' + color + animalName + '年';
    if (lang === 'es') return year + ' ' + yi.ganjiHanja + ' · Año ' + color + ' — ' + animalName;
    return year + ' ' + yi.ganjiHanja + ' · ' + color + ' ' + animalName + ' Year';
  }

  function lifeProfile(profile, fallbackAnimalId) {
    if (profile) {
      return {
        hasBirth: true, elementIdx: profile.elementIdx, element: profile.element,
        yinYang: profile.yinYang, ganjiHanja: profile.ganjiHanja, ganjiKo: profile.ganjiKo,
        lifePath: profile.lifePath, animal: profile.animal, birth: profile.birth
      };
    }
    var idx = 10;
    for (var i = 0; i < ANIMAL_IDS.length; i++) if (ANIMAL_IDS[i] === fallbackAnimalId) idx = i;
    var el = idx % 5;
    return {
      hasBirth: false, elementIdx: el, element: ELEMENTS[el], yinYang: null,
      ganjiHanja: null, ganjiKo: null, lifePath: null, animal: fallbackAnimalId, birth: null
    };
  }

  function computeYear(year, salt) {
    var F = root.MPFortune;
    var seed = F.fnv1a(String(year) + '|' + salt);
    var s = seed;
    function next() { s = F.lcg(s); return s / 4294967296; }
    next(); // warm-up
    var total = Math.floor(56 + next() * 41);    // 56..96
    var wealth = Math.floor(45 + next() * 55);   // 45..99
    var bond = Math.floor(42 + next() * 58);     // 42..99
    var health = Math.floor(50 + next() * 50);   // 50..99
    var keys = ['core', 'total', 'wealth', 'bond', 'health', 'h1', 'h2'];
    var idx = {};
    keys.forEach(function (k) { idx[k] = Math.floor(next() * YEAR[k].length); });
    return {
      year: year, seed: seed, total: total, wealth: wealth, bond: bond, health: health,
      idx: idx,
      core: YEAR.core[idx.core], totalLine: YEAR.total[idx.total], wealthLine: YEAR.wealth[idx.wealth],
      bondLine: YEAR.bond[idx.bond], healthLine: YEAR.health[idx.health],
      h1: YEAR.h1[idx.h1], h2: YEAR.h2[idx.h2]
    };
  }

  // ───────────────────────── 연간 운세 문구 (10개 × 7종 × 5개 언어) ─────────────────────────
  var YEAR = {
    core: [
      { ko: "올해는 벌려 놓은 씨앗을 거두는 해입니다. 새 일보다 마무리가 돈이 됩니다.", en: "This is the year to harvest what you planted. Finishing pays more than starting.", es: "Es el año de cosechar lo sembrado. Terminar rinde más que empezar.", ja: "今年は蒔いた種を刈り取る年。新しいことより、やり切ることがお金になります。", zh: "今年是收获已播种子的一年，收尾比开新更值钱。" },
      { ko: "올해는 사람이 재산입니다. 귀찮아도 한 명 더 만나 보세요.", en: "People are your capital this year. Meet one more person, even if it's a hassle.", es: "La gente es tu capital este año. Conoce a una persona más, aunque dé pereza.", ja: "今年は人が財産。面倒でも、もう一人会ってみてください。", zh: "今年人脉就是财富，嫌麻烦也多见一个人。" },
      { ko: "올해는 버티는 자가 이깁니다. 급하게 뒤집으면 이긴 판도 잃습니다.", en: "Whoever holds steady wins this year. Rushing to flip the table loses a won game.", es: "Gana quien aguanta este año. Si apuras el giro, pierdes hasta lo ganado.", ja: "今年は耐えた者が勝つ。慌ててひっくり返せば勝ち筋も失います。", zh: "今年能扛的人赢，急着翻盘会把赢局也输掉。" },
      { ko: "올해는 작은 수입 여러 개가 큰돈 한 방보다 확실합니다.", en: "Several small incomes beat one big windfall this year.", es: "Varios ingresos pequeños son más seguros que un pelotazo este año.", ja: "今年は小さな収入をいくつも重ねる方が、一発の大金より確実です。", zh: "今年多笔小收入比一笔大钱更稳。" },
      { ko: "올해는 말을 아낄수록 복이 쌓입니다. 계약서와 통장은 두 번 확인하세요.", en: "The less you say, the more luck builds this year. Check contracts and accounts twice.", es: "Cuanto menos hables, más suerte acumulas este año. Revisa contratos y cuentas dos veces.", ja: "今年は口数を減らすほど福が積み上がります。契約書と通帳は二度確認を。", zh: "今年话越少福越厚，合同和账户要核对两遍。" },
      { ko: "올해는 몸이 곧 자본입니다. 잠을 지키면 운이 따라옵니다.", en: "Your body is your capital this year. Protect your sleep and luck follows.", es: "Tu cuerpo es tu capital este año. Cuida el sueño y la suerte te sigue.", ja: "今年は体が資本。睡眠を守れば運がついてきます。", zh: "今年身体就是本钱，守住睡眠运势就跟来。" },
      { ko: "올해는 오래 미뤄 둔 한 가지를 끝내는 해입니다. 그것 하나가 한 해를 바꿉니다.", en: "This is the year to finish one thing you've long postponed. That one thing changes the year.", es: "Este año termina una cosa que llevas mucho tiempo aplazando. Eso solo cambia el año.", ja: "今年は長く先延ばしにした一つを終わらせる年。その一つが一年を変えます。", zh: "今年要把拖了很久的一件事做完，这一件就能改变整年。" },
      { ko: "올해는 사람을 가려야 하는 해입니다. 주는 사람에게는 크게, 빼앗는 사람에게는 선을 긋고.", en: "Choose your people carefully this year. Give generously to those who give; draw a line at those who take.", es: "Este año elige bien a tu gente. Sé generoso con quien da y pon límites a quien quita.", ja: "今年は人を見極める年。与える人には大きく、奪う人には線を引きましょう。", zh: "今年要看清人，对付出的人大方，对索取的人划清界限。" },
      { ko: "올해는 공부가 돈이 되는 해입니다. 자격증·기술 한 가지를 손에 넣으세요.", en: "Learning turns into money this year. Get one certificate or skill in hand.", es: "Aprender se convierte en dinero este año. Consigue un título o una habilidad.", ja: "今年は学びがお金になる年。資格か技術を一つ手に入れてください。", zh: "今年学习能变现，拿下一张证书或一门手艺。" },
      { ko: "올해는 해외·멀리 있는 곳에서 기회가 옵니다. 한 번쯤 판을 넓혀 보세요.", en: "Opportunity comes from abroad or far away this year. Widen your field once.", es: "La oportunidad llega de lejos o del extranjero este año. Amplía tu terreno una vez.", ja: "今年は海外や遠くからチャンスが来ます。一度は場を広げてみてください。", zh: "今年机会来自远方或海外，不妨把局扩大一次。" }
    ],
    total: [
      { ko: "운은 완만하게 올라가는 해입니다. 봄에 시작하면 가을에 손에 잡습니다.", en: "Luck climbs gently this year. Start in spring and you'll hold it by autumn.", es: "La suerte sube despacio. Si empiezas en primavera, en otoño lo tendrás en la mano.", ja: "運はゆるやかに上がる年。春に始めれば秋には手にできます。", zh: "运势平缓上升，春天开始，秋天就能握在手里。" },
      { ko: "총운은 좋지만 속도 조절이 관건입니다. 서두르면 반이나 놓칩니다.", en: "Overall luck is good, but pace is everything. Hurry and you drop half of it.", es: "La suerte general es buena, pero el ritmo es clave. Si corres, pierdes la mitad.", ja: "総合運は良いが速度調整が鍵。急ぐと半分を落とします。", zh: "总体运不错，关键在控速，急了会丢一半。" },
      { ko: "하반기로 갈수록 운이 세집니다. 상반기는 준비, 하반기는 승부입니다.", en: "Luck strengthens toward the second half. Prepare in the first, play to win in the second.", es: "La suerte crece hacia la segunda mitad. Prepara en la primera y juega en la segunda.", ja: "後半に向けて運が強まります。前半は準備、後半は勝負です。", zh: "越到下半年势越强，上半年准备，下半年决胜。" },
      { ko: "큰 변수 하나를 지나면 나머지는 편안합니다. 초반의 흔들림을 두려워하지 마세요.", en: "One big turn is coming, then the rest is smooth. Don't fear the early shake.", es: "Pasa un gran cambio y el resto es tranquilo. No temas el temblor del inicio.", ja: "大きな変動を一つ越えれば、あとは楽です。序盤の揺れを恐れないで。", zh: "过了一个大关口，后面就顺了，别怕开头的晃。" },
      { ko: "사람 운이 크게 트입니다. 누가 옆에 서느냐가 한 해를 결정합니다.", en: "People luck opens wide. Who stands beside you decides the year.", es: "La suerte de gente se abre. Quien esté a tu lado decide el año.", ja: "人の運が大きく開けます。誰が隣に立つかで一年が決まります。", zh: "人际运大开，谁站在身边决定这一年。" },
      { ko: "재능보다 꾸준함이 증명되는 해입니다. 매일 같은 시간에 같은 일을 하세요.", en: "Consistency proves itself over talent this year. Same task, same time, every day.", es: "La constancia vale más que el talento este año. Misma tarea, misma hora, cada día.", ja: "才能より継続が証明される年。毎日同じ時間に同じことを。", zh: "今年稳比才更被证明，每天同一时间做同一件事。" },
      { ko: "생각보다 많은 문이 열려 고르는 게 문제입니다. 하나만 제대로 고르세요.", en: "More doors open than you expected; choosing is the challenge. Pick one and commit.", es: "Se abren más puertas de lo esperado; elegir es el reto. Elige una y comprométete.", ja: "思ったより多くの扉が開き、選ぶのが課題。一つだけ本気で選んで。", zh: "门开得比想的多，难在选，只认真选一扇。" },
      { ko: "오르내림이 있지만 연말에 보면 웃고 있습니다. 중간에 포기하지 마세요.", en: "There are ups and downs, but you'll smile at year-end. Don't quit halfway.", es: "Hay altibajos, pero a fin de año sonreirás. No abandones a mitad.", ja: "浮き沈みはあるが年末には笑えます。途中で諦めないで。", zh: "有起有落，年底看会笑，别中途放弃。" },
      { ko: "귀인이 나타나는 해입니다. 윗사람의 조언을 흘려듣지 마세요.", en: "A benefactor appears this year. Don't let an elder's advice go in one ear.", es: "Aparece un benefactor este año. No dejes pasar el consejo de alguien mayor.", ja: "恩人が現れる年。目上の助言を聞き流さないで。", zh: "今年有贵人出现，长辈的劝别左耳进右耳出。" },
      { ko: "내공이 드러나는 해입니다. 오래 준비한 것이 사람들 눈에 띕니다.", en: "Your depth shows this year. What you prepared long ago catches people's eyes.", es: "Tu fondo se nota este año. Lo que preparaste hace tiempo llama la atención.", ja: "内実が表れる年。長く準備したものが人目を引きます。", zh: "今年底蕴外露，长期准备的东西会被看见。" }
    ],
    wealth: [
      { ko: "돈은 들어오지만 손이 빠릅니다. 통장을 둘로 나눠 두세요.", en: "Money comes in but leaves fast. Split your account in two.", es: "Entra dinero pero se va rápido. Divide tu cuenta en dos.", ja: "お金は入るが手が早い。通帳を二つに分けて。", zh: "钱进得快出得也快，账户分成两个。" },
      { ko: "작은 거래를 많이 하는 편이 이깁니다. 큰 한 방은 미끼일 수 있습니다.", en: "Many small deals win. The one big score may be bait.", es: "Muchas operaciones pequeñas ganan. El gran golpe puede ser cebo.", ja: "小さな取引を多く重ねる方が勝ち。大きな一発は餌かもしれません。", zh: "多笔小交易更赢，一把大的可能是饵。" },
      { ko: "부업·새 수입원이 열립니다. 작게 시작해 검증하고 키우세요.", en: "A side income opens. Start small, prove it, then grow.", es: "Se abre un ingreso extra. Empieza pequeño, compruébalo y hazlo crecer.", ja: "副業や新しい収入源が開きます。小さく始めて確かめ、育てて。", zh: "副业或新收入源会开，先小做验证再放大。" },
      { ko: "계약은 서두르지 마세요. 조금만 더 조건을 따지면 몇 푼이 더 붙습니다.", en: "Don't rush the contract. Push the terms a little and more sticks to you.", es: "No apures el contrato. Apura un poco las condiciones y ganas algo más.", ja: "契約は急がないで。条件をもう少し詰めれば少し増えます。", zh: "合同别急，条件多问一句就多落一点。" },
      { ko: "남의 돈에 기대면 흔들립니다. 내 자금 안에서만 굴리세요.", en: "Borrowed money will wobble. Run only on your own funds.", es: "El dinero ajeno tambalea. Mueve solo tu propio capital.", ja: "人のお金に頼ると揺れます。自分の資金の範囲で回して。", zh: "靠别人的钱会晃，只在自己的资金里转。" },
      { ko: "값이 오르는 것을 잡는 해입니다. 소문보다 직접 확인하고 움직이세요.", en: "You can catch rising value this year. Verify in person before moving, not by rumor.", es: "Este año puedes atrapar lo que sube. Compruébalo en persona, no por rumores.", ja: "値上がりを掴める年。噂より自分の目で確かめてから動いて。", zh: "今年能抓住涨的东西，别信传闻，亲自确认再动。" },
      { ko: "미뤄 둔 빚이나 계약을 정리할 해입니다. 깨끗하게 털면 다음이 열립니다.", en: "Clean up old debts or contracts this year. Clear them out and the next opens.", es: "Año para cerrar deudas o contratos viejos. Déjalo limpio y lo siguiente se abre.", ja: "先延ばしの借金や契約を片付ける年。きれいに払えば次が開きます。", zh: "今年清掉拖着的债和合同，清干净下一步才开。" },
      { ko: "사업보다 수익 구조를 바꾸는 게 먼저입니다. 버는 것보다 남기는 게 중요합니다.", en: "Change the profit structure before the business. Keeping beats earning.", es: "Antes que el negocio, cambia la estructura de ingresos. Retener vale más que ganar.", ja: "事業より収益構造を変えるのが先。稼ぐより残すことが大事です。", zh: "改生意前先改收益结构，留住比赚到重要。" },
      { ko: "현장에서 답이 나옵니다. 책상에서 계산만 하지 말고 발로 뛰세요.", en: "The answer is on site. Don't just calculate at the desk—go and see.", es: "La respuesta está en el terreno. No calcules solo en el escritorio: ve.", ja: "答えは現場にあります。机の計算だけでなく、足で稼いで。", zh: "答案在现场，别只在桌上算，脚下多跑。" },
      { ko: "큰 지출은 하반기로 미루세요. 상반기는 모으는 데 집중하세요.", en: "Put big spending off to the second half. Focus on saving in the first.", es: "Aplaza los gastos grandes a la segunda mitad. En la primera, ahorra.", ja: "大きな出費は後半へ。前半は貯めることに集中してください。", zh: "大支出推到下半年，上半年专心攒。" }
    ],
    bond: [
      { ko: "오래된 인연이 다시 연결됩니다. 먼저 연락하는 쪽이 이득을 봅니다.", en: "An old tie reconnects. Whoever reaches out first gains.", es: "Un viejo lazo se reconecta. Quien llama primero gana.", ja: "古い縁がつながり直します。先に連絡した方が得です。", zh: "旧缘会重新连上，先联系的人占便宜。" },
      { ko: "가까운 사람과 부딪히기 쉽습니다. 이기는 말보다 멈추는 말을 고르세요.", en: "You may clash with someone close. Choose the word that stops, not the one that wins.", es: "Puedes chocar con alguien cercano. Elige la palabra que para, no la que gana.", ja: "近い人とぶつかりやすい年。勝つ言葉より、止める言葉を選んで。", zh: "容易和亲近的人撞，选停下来的话，别选赢的话。" },
      { ko: "새 인연이 들어오는 해입니다. 나가는 자리에서 귀인을 만납니다.", en: "New ties come in this year. You meet your benefactor where you go out.", es: "Llegan nuevos vínculos. Conoces a tu benefactor en lugares a los que vas.", ja: "新しいご縁が入る年。出かけた先で恩人に出会います。", zh: "新缘进门，出门的场合会遇到贵人。" },
      { ko: "표현이 부족하면 오해가 쌓입니다. 말로 하세요, 마음으로만 하지 말고.", en: "Silence breeds misunderstanding. Say it out loud, not just in your heart.", es: "Sin expresión se acumulan malentendidos. Diló en voz alta, no solo con el corazón.", ja: "表現が足りないと誤解が積みます。心だけでなく言葉で伝えて。", zh: "表达不够误会就攒，别只在心里，要说出口。" },
      { ko: "가정에 시간을 쓰면 그대로 복으로 돌아옵니다. 저녁 식탁을 지키세요.", en: "Time spent at home returns as luck. Keep the dinner table.", es: "El tiempo en casa vuelve como suerte. Mantén la mesa de la cena.", ja: "家庭に使う時間はそのまま福で返ります。夕食の食卓を守って。", zh: "花在家里的时间会变成福回来，守住晚饭桌。" },
      { ko: "믿을 사람은 한둘이면 충분합니다. 넓히려 애쓰지 마세요.", en: "One or two trusted people are enough. Don't strain to widen the circle.", es: "Con una o dos personas de confianza basta. No te esfuerces en ampliar.", ja: "信頼できる人は一人二人で十分。広げようと無理しないで。", zh: "信得过的人一两个就够，别硬去扩圈。" },
      { ko: "같이 일하는 사람과의 신뢰가 커집니다. 약속은 작게 하고 크게 지키세요.", en: "Trust with coworkers grows. Promise small and deliver big.", es: "La confianza con tus compañeros crece. Promete poco y cumple mucho.", ja: "一緒に働く人との信頼が深まります。約束は小さく、守るのは大きく。", zh: "和共事的人信任加深，承诺要小，兑现要大。" },
      { ko: "오해받는 일이 있어도 조급해하지 마세요. 시간이 증명해 줍니다.", en: "Even if misunderstood, don't rush. Time will prove it.", es: "Aunque te malinterpreten, no te apures. El tiempo lo prueba.", ja: "誤解されても焦らないで。時間が証明してくれます。", zh: "就算被误会也别急，时间会证明。" },
      { ko: "도와주는 사람에게는 반드시 고마움을 표하세요. 그 한마디가 인연을 길게 만듭니다.", en: "Always thank those who help. That one word makes a bond last.", es: "Agradece siempre a quien te ayuda. Esa palabra alarga el vínculo.", ja: "助けてくれる人には必ず感謝を。その一言が縁を長くします。", zh: "帮过你的人一定要道谢，这一句让缘分长久。" },
      { ko: "솔직함이 관계를 살립니다. 돌려 말하면 오히려 더 멀어집니다.", en: "Honesty saves relationships. Talking around it pushes people further.", es: "La franqueza salva relaciones. Los rodeos alejan más.", ja: "正直さが関係を救います。遠回しにするほど遠ざかります。", zh: "坦诚救关系，绕弯子反而更远。" }
    ],
    health: [
      { ko: "목과 어깨를 먼저 조심하세요. 자세 하나 바꾸면 한 해가 편합니다.", en: "Watch your neck and shoulders first. One posture change eases the whole year.", es: "Cuida cuello y hombros primero. Cambiar una postura alivia todo el año.", ja: "首と肩をまず気をつけて。姿勢を一つ直せば一年が楽になります。", zh: "先顾好颈肩，改一个姿势整年舒服。" },
      { ko: "수면이 곧 운입니다. 늦은 밤 일을 조금 줄이세요.", en: "Sleep is luck this year. Cut a little of the late-night work.", es: "El sueño es suerte. Reduce un poco el trabajo nocturno.", ja: "睡眠がそのまま運。夜更かしの仕事を少し減らして。", zh: "睡眠就是运，深夜的活少干一点。" },
      { ko: "위장이 약해지기 쉽습니다. 정해진 시간에 따뜻한 밥을 드세요.", en: "Your stomach may weaken. Eat warm meals at set times.", es: "El estómago se debilita fácil. Come caliente a horas fijas.", ja: "胃が弱りやすい年。決まった時間に温かいご飯を。", zh: "胃容易弱，按时吃热饭。" },
      { ko: "혈액순환을 챙기세요. 매일 30분 걷기만으로 수치가 달라집니다.", en: "Mind your circulation. A 30-minute daily walk changes your numbers.", es: "Cuida la circulación. Caminar 30 minutos al día cambia tus cifras.", ja: "血流を整えて。毎日30分の散歩だけで数値が変わります。", zh: "顾好血液循环，每天走30分钟指标就变。" },
      { ko: "스트레스가 몸으로 옵니다. 한 달에 한 번은 완전히 쉬는 날을 만드세요.", en: "Stress lands in your body. Make one full rest day a month.", es: "El estrés se hace cuerpo. Hazte un día de descanso total al mes.", ja: "ストレスが体に出ます。月に一度は完全に休む日を作って。", zh: "压力会落到身上，每月安排一天彻底休息。" },
      { ko: "가을·겨울 감기와 호흡기를 조심하세요. 초기에 쉬면 금방 낫습니다.", en: "Watch colds and airways in autumn and winter. Rest early and it heals fast.", es: "Cuidado con resfriados y vías respiratorias en otoño e invierno. Descansa pronto y cura rápido.", ja: "秋冬の風邪と呼吸器に注意。早めに休めばすぐ治ります。", zh: "秋冬注意感冒和呼吸道，早休息好得快。" },
      { ko: "허리와 무릎이 신호를 보냅니다. 무리는 금하고 근력을 조금씩 기르세요.", en: "Your back and knees will signal. Avoid strain and build strength little by little.", es: "Espalda y rodillas avisarán. Evita el exceso y gana fuerza poco a poco.", ja: "腰と膝が合図を送ります。無理は禁物、筋力は少しずつ。", zh: "腰和膝盖会报警，别逞强，力量一点点练。" },
      { ko: "검진 한 번 받으세요. 미뤄 둔 검사가 한 해를 지킵니다.", en: "Get a checkup. The one you postponed protects your year.", es: "Hazte un chequeo. La revisión aplazada protege tu año.", ja: "健診を一度受けて。先延ばしの検査が一年を守ります。", zh: "去做一次体检，拖着没查的会守住这一年。" },
      { ko: "물을 자주 마시고 술을 줄이세요. 몸이 가벼워야 일이 풀립니다.", en: "Drink water often and cut alcohol. A light body gets things done.", es: "Bebe agua a menudo y reduce el alcohol. Con el cuerpo ligero todo fluye.", ja: "水をこまめに、酒は控えめに。体が軽いと仕事も運びます。", zh: "多喝水少喝酒，身子轻事情才顺。" },
      { ko: "기분의 기복이 올 때는 밖으로 나가 걸으세요. 햇빛이 약입니다.", en: "When moods swing, step outside and walk. Sunlight is the medicine.", es: "Cuando cambie el ánimo, sal a caminar. La luz del sol es la medicina.", ja: "気分の波が来たら外を歩いて。日光が薬です。", zh: "情绪起伏时出去走走，阳光就是药。" }
    ],
    h1: [
      { ko: "상반기는 정리와 준비의 시간입니다. 버릴 것을 버리면 길이 보입니다.", en: "The first half is for clearing and preparing. Drop what to drop and the road shows.", es: "La primera mitad es para ordenar y preparar. Suelta lo que sobra y verás el camino.", ja: "前半は整理と準備の時間。捨てるものを捨てれば道が見えます。", zh: "上半年是整理和准备，该丢的丢，路就显出来。" },
      { ko: "상반기에 기회 하나가 옵니다. 잡되 욕심은 절반만 내세요.", en: "One chance comes early. Take it, but want only half as much.", es: "Llega una oportunidad temprano. Tómala, pero desea solo la mitad.", ja: "前半にチャンスが一つ来ます。掴むが、欲は半分に。", zh: "上半年会来一个机会，抓住但贪心只放一半。" },
      { ko: "상반기는 사람을 만나는 데 쓰세요. 그 인맥이 하반기의 밑천이 됩니다.", en: "Spend the first half meeting people. Those ties become the capital of the second.", es: "Dedica la primera mitad a conocer gente. Esos lazos serán el capital del segundo semestre.", ja: "前半は人に会うことに使って。その人脈が後半の元手になります。", zh: "上半年用来见人，那些人脉就是下半年的本钱。" },
      { ko: "상반기에 흔들림이 있어도 정상입니다. 흔들려도 방향만 잃지 마세요.", en: "Shaking in the first half is normal. Sway, but don't lose the direction.", es: "Temblar en la primera mitad es normal. Tambalea, pero no pierdas el rumbo.", ja: "前半に揺れがあっても正常です。揺れても方向さえ失わなければ。", zh: "上半年晃一晃很正常，晃可以，别丢方向。" },
      { ko: "상반기는 돈을 모으는 데 집중하세요. 지출을 줄이면 하반기가 열립니다.", en: "Focus on saving in the first half. Cut spending and the second half opens.", es: "Céntrate en ahorrar en la primera mitad. Baja los gastos y se abre la segunda.", ja: "前半は貯めることに集中。支出を減らせば後半が開けます。", zh: "上半年专心攒钱，减少开支下半年就开了。" },
      { ko: "상반기에 시작한 일은 늦어도 여름 안에 매듭지으세요.", en: "Whatever starts in the first half should be tied up by summer.", es: "Lo que empiece en la primera mitad debe cerrarse antes del verano.", ja: "前半に始めたことは遅くとも夏までに区切りをつけて。", zh: "上半年开始的事，最晚夏天内收尾。" },
      { ko: "상반기는 몸을 만들 때입니다. 체력이 하반기 운을 결정합니다.", en: "The first half is for building your body. Stamina decides your second-half luck.", es: "La primera mitad es para entrenar el cuerpo. La resistencia decide tu suerte del segundo.", ja: "前半は体を作る時。体力が後半の運を決めます。", zh: "上半年是练身体的时候，体力决定下半年运。" },
      { ko: "상반기에는 계약서를 꼼꼼히 읽으세요. 작은 조항이 큰돈을 지킵니다.", en: "Read contracts closely in the first half. One small clause protects big money.", es: "Lee los contratos con lupa en la primera mitad. Una cláusula pequeña protege mucho dinero.", ja: "前半は契約書を細かく読んで。小さな条項が大きなお金を守ります。", zh: "上半年细读合同，一个小条款守住大钱。" },
      { ko: "상반기에는 윗사람의 도움을 받게 됩니다. 겸손하게 물어보세요.", en: "Help from above comes in the first half. Ask humbly.", es: "En la primera mitad recibirás ayuda de arriba. Pregunta con humildad.", ja: "前半は目上の助けを受けます。謙虚に尋ねてください。", zh: "上半年会得到长辈相助，谦虚地问。" },
      { ko: "상반기는 공부의 시간입니다. 배운 것을 하반기에 꺼내 쓰게 됩니다.", en: "The first half is for study. What you learn gets used in the second.", es: "La primera mitad es para estudiar. Lo aprendido se usará en la segunda.", ja: "前半は学びの時間。学んだことを後半に取り出して使います。", zh: "上半年是学习时间，学到的东西下半年用上。" }
    ],
    h2: [
      { ko: "하반기는 거두는 시간입니다. 뿌린 씨앗을 하나씩 챙기세요.", en: "The second half is for harvest. Gather what you planted, one by one.", es: "La segunda mitad es de cosecha. Recoge lo sembrado, uno por uno.", ja: "後半は収穫の時間。蒔いた種を一つずつ拾って。", zh: "下半年是收获时间，一颗颗收好播下的种子。" },
      { ko: "하반기에 판이 커집니다. 준비된 사람에게 기회가 옵니다.", en: "The board grows in the second half. Chance arrives for the prepared.", es: "El tablero crece en la segunda mitad. La oportunidad llega al preparado.", ja: "後半に場が広がります。備えた人にチャンスが来ます。", zh: "下半年局面变大，机会给准备好的人。" },
      { ko: "하반기에는 돈이 도는 것이 보입니다. 현금을 묶어 두지 마세요.", en: "You'll see money moving in the second half. Don't tie up your cash.", es: "Verás moverse el dinero en la segunda mitad. No inmovilices el efectivo.", ja: "後半はお金が回るのが見えます。現金を縛らないで。", zh: "下半年能看到钱在转，别把现金捆住。" },
      { ko: "하반기에는 사람 운이 특히 좋습니다. 나가는 자리를 아끼지 마세요.", en: "People luck is especially good in the second half. Don't skip the occasions.", es: "La suerte de gente es especialmente buena en la segunda mitad. No te pierdas las citas.", ja: "後半は特に人の運が良い。出る場を惜しまないで。", zh: "下半年人际运特别好，该去的场合别省。" },
      { ko: "하반기는 결정의 시기입니다. 미룬 결정을 연말 전에 매듭지으세요.", en: "The second half is for decisions. Close the postponed ones before year-end.", es: "La segunda mitad es de decisiones. Cierra las aplazadas antes de fin de año.", ja: "後半は決断の時。先延ばしの決定を年末前に決めて。", zh: "下半年是决断期，把拖着的决定年前定下。" },
      { ko: "하반기에 건강 신호가 옵니다. 무시하지 말고 바로 점검하세요.", en: "A health signal comes in the second half. Don't ignore it; check it right away.", es: "Llega una señal de salud en la segunda mitad. No la ignores; revísala ya.", ja: "後半に体の合図が来ます。無視せずすぐ点検して。", zh: "下半年会有健康信号，别忽视，马上检查。" },
      { ko: "하반기에는 새 인연보다 오래된 인연이 힘이 됩니다.", en: "In the second half, old ties empower you more than new ones.", es: "En la segunda mitad, los lazos viejos te dan más fuerza que los nuevos.", ja: "後半は新しい縁より古い縁が力になります。", zh: "下半年旧缘比新缘更有力。" },
      { ko: "하반기에 지출이 늘 수 있습니다. 큰일을 앞두고 미리 떼어 두세요.", en: "Spending may rise in the second half. Set money aside before the big event.", es: "El gasto puede subir en la segunda mitad. Aparta dinero antes del gran evento.", ja: "後半に出費が増え得ます。大事の前に先取りして置いて。", zh: "下半年开销可能涨，大事前先留出来。" },
      { ko: "하반기는 실력이 인정받는 때입니다. 보여 줄 기회가 오면 나가세요.", en: "The second half recognizes skill. When a chance to show it comes, step out.", es: "La segunda mitad reconoce el talento. Cuando llegue la ocasión de mostrarlo, sal.", ja: "後半は実力が認められる時。見せる機会が来たら出てください。", zh: "下半年实力受认可，展示的机会来了就上。" },
      { ko: "하반기에 한 해의 결실이 보입니다. 욕심내지 않으면 더 많이 남습니다.", en: "The year's fruit shows in the second half. Without greed, more stays with you.", es: "El fruto del año se ve en la segunda mitad. Sin codicia, queda más.", ja: "後半に一年の実りが見えます。欲を出さなければもっと残ります。", zh: "下半年看到一年的果实，不起贪心反而留得更多。" }
    ]
  };

  // ───────────────────────── 평생 운세 문구 (오행 5 × 8항목 × 5개 언어) ─────────────────────────
  var LIFE = {
    wood: {
      title: { ko: "곧게 자라는 나무", en: "A tree that grows straight", es: "Un árbol que crece recto", ja: "まっすぐ伸びる木", zh: "笔直生长的树" },
      personality: { ko: "나무의 기운을 타고났습니다. 위로 뻗으려는 힘이 강해 시작하면 멈추지 못하고, 남이 시키는 일보다 내가 세운 목표에 목숨을 겁니다. 융통성만 조금 보태면 훨씬 높이 큽니다.", en: "You were born with the energy of Wood. The drive to grow upward is strong, so once you start you can't stop—and you stake your life on goals you set, not ones handed to you. Add a little flexibility and you grow far taller.", es: "Naciste con la energía de la Madera. El impulso de crecer hacia arriba es fuerte: si empiezas, no puedes parar, y te juegas la vida por metas propias, no por las que te imponen. Con un poco de flexibilidad crecerás mucho más alto.", ja: "木の気を生まれ持っています。上へ伸びる力が強く、始めたら止まらない。人にやらされることより、自分で立てた目標に命を懸けます。柔軟さを少し足せば、もっと高く伸びます。", zh: "你天生带木气，向上生长的劲头很足，一旦开始就停不下来；比起别人安排的事，更愿为自己定的目标拼命。添一点灵活，就能长得更高。" },
      wealth: { ko: "재물은 시간을 견디는 것에서 옵니다. 벼락돈보다 오래 굴러가는 수입을 만들어야 하는 사람이고, 급할 때 돈을 꺾어 쓰면 나무가 부러집니다. 통장은 한 곳에 묶어 두고 10년 단위로 봐야 그릇이 커집니다.", en: "Wealth comes from lasting through time. You are the type to build income that keeps rolling rather than a windfall; borrow against the future in a hurry and the tree snaps. Pool your savings in one place and look at it in ten-year spans—that is how the vessel grows.", es: "La riqueza llega de aguantar en el tiempo. Eres de ingresos que siguen girando más que de golpes de suerte; si en la prisa gastas el futuro, el árbol se quiebra. Junta tus ahorros en un lugar y míralos por décadas: así crece la capacidad.", ja: "財は時間に耐えることから来ます。一発の金より、回り続ける収入を作る人。慌てて先の金を使えば木は折れます。貯蓄は一か所にまとめ、十年単位で見れば器が大きくなります。", zh: "财富来自熬得住时间。你是那种要造持续滚动收入的人，不是靠横财；急时挪用未来的钱，树就会折。把存的钱归在一处，按十年为单位来看，格局才会变大。" },
      bond: { ko: "가족에게는 표현이 서툴지만 책임감은 누구보다 강합니다. 말보다 행동으로 보여 주는 편이라 가끔 오해를 사니, 한 달에 한 번은 마음을 말로 꺼내세요. 늦게 만난 인연이 오래갑니다.", en: "You are clumsy at expressing feelings to family but carry more responsibility than anyone. Because you show love through actions, you are sometimes misunderstood—say what you feel in words once a month. A bond found later lasts longer.", es: "Con la familia eres torpe expresando, pero cargas más responsabilidad que nadie. Como demuestras el cariño con hechos, a veces te malinterpretan: di lo que sientes en voz alta una vez al mes. Un vínculo que llega tarde dura más.", ja: "家族への表現は苦手でも、責任感は誰よりも強い。行動で示すゆえに誤解されることがあるので、月に一度は気持ちを言葉に。遅く出会った縁ほど長く続きます。", zh: "对家人不善表达，但责任感比谁都强。你用行动示爱，难免被误会，每月至少一次把心意说出口。晚遇到的缘反而更长久。" },
      health: { ko: "간과 근육이 약점입니다. 스트레스를 안고 쌓으면 먼저 간이 신호를 보내니 술과 밤샘을 줄이세요. 걷기와 스트레칭이 약이고, 바람 쐬는 시간이 곧 충전입니다.", en: "Liver and muscles are your weak points. If you carry stress, the liver signals first—cut alcohol and all-nighters. Walking and stretching are your medicine, and time in open air is your recharge.", es: "Hígado y músculos son tu punto débil. Si acumulas estrés, el hígado avisa primero: baja el alcohol y las trasnoches. Caminar y estirar son tu medicina, y el aire libre es tu recarga.", ja: "肝臓と筋肉が弱点。ストレスを抱えるとまず肝が合図を出します。酒と徹夜を減らし、散歩とストレッチが薬。風に当たる時間が充電です。", zh: "肝和肌肉是弱处，压力憋着肝先报警，少酒少熬夜。走路和拉伸就是药，吹风透气就是充电。" },
      early: { ko: "초년에는 하고 싶은 것과 가야 할 길이 달라 방황이 있습니다. 하지만 그 시절의 시행착오가 평생의 밑천이 됩니다.", en: "In your early years, what you want and where you should go pull apart, so you wander. But the trial and error of those days becomes the foundation of your whole life.", es: "En los primeros años, lo que quieres y el camino que debes tomar no coinciden y andas perdido. Pero los ensayos y errores de esa época son la base de toda tu vida.", ja: "若い頃は、やりたいことと進むべき道がずれて迷います。しかしその試行錯誤が一生の土台になります。", zh: "早年想要的与该走的不一致，会迷茫。但那段试错是后半生的本钱。" },
      mid: { ko: "중년에 판을 키웁니다. 밀던 일이 터지며 이름이 알려지고, 이때 키운 사람과 시스템이 말년까지 갑니다.", en: "You expand the board in middle age. What you pushed breaks through and your name gets known; the people and systems built then carry you to the end.", es: "En la madurez amplías el tablero. Lo que empujabas da fruto y tu nombre se conoce; la gente y los sistemas que formaste entonces te llevan hasta el final.", ja: "壮年期に場を広げます。押してきたことが実り、名が知られ、その時育てた人と仕組みが晩年まで支えます。", zh: "中年把局面做大，一直推的事会成，名声传开；那时带的人和体系陪你到晚年。" },
      late: { ko: "말년에는 베푸는 자리가 편합니다. 후배에게 길을 열어 주면 그 인연이 노후의 버팀목이 됩니다.", en: "Later years suit a place of giving. Open the road for younger people, and those ties become the staff you lean on.", es: "Los últimos años sientan bien a quien da. Abre camino a los más jóvenes y esos lazos serán tu bastón.", ja: "晩年は与える立場が似合います。後輩に道を開けば、その縁が老後の支えになります。", zh: "晚年适合做给的人，给后辈开路，那份缘就是你养老的拄杖。" }
    },
    fire: {
      title: { ko: "꺼지지 않는 불", en: "A fire that never dies down", es: "Un fuego que no se apaga", ja: "消えない火", zh: "不灭的火" },
      personality: { ko: "불의 기운을 타고났습니다. 열정이 붙으면 밤을 새우고, 마음에 없는 말은 하지 못해 직설적입니다. 그 뜨거움이 사람을 끌어당기지만, 식을 때는 냉정하게 꺼지니 감정의 온도를 조절하는 게 숙제입니다.", en: "You were born with the energy of Fire. When passion catches you work through the night, and you can't say what you don't mean, so you are blunt. That heat draws people, but when it cools you go cold—managing your emotional temperature is your life lesson.", es: "Naciste con la energía del Fuego. Cuando prende la pasión, trasnochas; y no puedes decir lo que no sientes, por eso eres directo. Ese calor atrae gente, pero cuando se enfría te apagas: regular tu temperatura emocional es tu tarea.", ja: "火の気を生まれ持っています。情熱がつけば徹夜し、思っていないことは言えないので率直です。その熱は人を惹きつけますが、冷めるときは一気に冷める。感情の温度を整えるのが課題です。", zh: "你天生带火气，热情一来能熬夜，违心的话说不出口，所以直来直去。那股热会吸引人，但冷却时也冷得快，管好情绪温度是功课。" },
      wealth: { ko: "재물은 사람과 열기에서 옵니다. 무대에 설 때 돈이 따라오는 사람이라, 남 뒤에 숨으면 재물도 숨습니다. 다만 기분대로 쓰는 지출이 새는 구멍이니, 큰 지출은 하룻밤 재우고 결정하세요.", en: "Wealth comes from people and heat. You are someone money follows when you stand on stage; hide behind others and the money hides too. But mood-driven spending is the leak—let big purchases sleep a night before deciding.", es: "La riqueza viene de la gente y del calor. El dinero te sigue cuando subes al escenario; si te escondes detrás de otros, el dinero también se esconde. Pero gastar según el ánimo es la fuga: deja dormir las compras grandes una noche.", ja: "財は人と熱から来ます。舞台に立つときお金がついてくる人で、人の後ろに隠れれば財も隠れます。ただし気分次第の出費が漏れ口。大きな買い物は一晩寝かせて決めて。", zh: "财富来自人和热度。你是一上台钱就跟着来的人，躲在别人后面钱也躲起来。但凭心情花钱是漏洞，大额消费隔一夜再定。" },
      bond: { ko: "인연운이 강합니다. 사람을 끌어당기는 힘이 있어 적이 적고, 한 번 정한 사람에게는 끝까지 갑니다. 다만 화가 나면 말이 먼저 나가니, 한 박자 참는 연습 하나가 가정운을 지킵니다.", en: "Your luck with people is strong. You draw others in, so you have few enemies, and once you choose someone you stay to the end. But when anger rises words go out first—one habit of pausing a beat protects your family luck.", es: "Tu suerte con la gente es fuerte. Atraes personas, por eso tienes pocos enemigos, y a quien eliges lo sigues hasta el final. Pero cuando sube la ira las palabras salen primero: un hábito de esperar un compás protege tu suerte familiar.", ja: "縁の運が強い人。人を惹きつける力があり敵が少なく、一度選んだ人には最後まで尽くします。ただし怒ると言葉が先に出るので、一拍置く癖一つが家庭運を守ります。", zh: "你的人缘运很强，能吸引人，所以敌人少，认定了谁就走到底。但一生气话先冲出口，养成慢半拍的习惯就能守住家庭运。" },
      health: { ko: "심장과 혈압을 조심하세요. 열이 오르고 잠을 줄이면 먼저 심장이 신호를 보냅니다. 커피와 밤샘을 줄이고, 잠들기 전 30분은 화면을 끄세요.", en: "Watch your heart and blood pressure. When heat rises and sleep shrinks, the heart signals first. Cut coffee and all-nighters, and turn off screens 30 minutes before bed.", es: "Cuida corazón y presión arterial. Si sube el calor y recortas sueño, el corazón avisa primero. Baja el café y las trasnoches, y apaga las pantallas 30 minutos antes de dormir.", ja: "心臓と血圧に注意。熱が上り睡眠を削ると、まず心臓が合図を出します。コーヒーと徹夜を減らし、寝る前30分は画面を消して。", zh: "当心心脏和血压，上火又少觉时心脏先报警。少咖啡少熬夜，睡前30分钟关屏。" },
      early: { ko: "초년에는 무모해 보일 만큼 과감합니다. 그 과감함에 한 번 크게 넘어지지만, 빨리 털고 일어나는 힘도 기운에서 옵니다.", en: "In your early years you are bold to the point of recklessness. You take one big fall from that boldness—but the power to shake it off fast also comes from your fire.", es: "En los primeros años eres audaz hasta la temeridad. Por esa audacia te llevas una gran caída, pero la fuerza para levantarte rápido también viene de tu fuego.", ja: "若い頃は無謀に見えるほど大胆です。その大胆さで一度大きく転びますが、すぐに立ち上がる力もまた火の気から来ています。", zh: "早年大胆到近乎鲁莽，因此会大摔一次；但摔了能快速爬起来的劲头也来自这团火。" },
      mid: { ko: "중년에 빛을 봅니다. 앞에 나서는 자리에서 인정을 받고, 그때 만든 이름이 곧 재산이 됩니다.", en: "You shine in middle age. You get recognition where you step forward, and the name you make then becomes your property.", es: "En la madurez brillas. Recibes reconocimiento donde te pones al frente, y el nombre que haces entonces se vuelve tu propiedad.", ja: "壮年期に光を浴びます。前に出る場で認められ、その時に作った名がそのまま財産になります。", zh: "中年发光，站到前面的位置被认可，那时打出的名声就是财产。" },
      late: { ko: "말년에는 열기를 나눠 주는 자리가 어울립니다. 가르치고 이야기할 때 가장 젊게 삽니다.", en: "Later years suit sharing the warmth. You live youngest when teaching and telling stories.", es: "Los últimos años van bien compartiendo el calor. Vives más joven cuando enseñas y cuentas historias.", ja: "晩年は熱を分け与える立場が似合います。教え、語るときに最も若く生きられます。", zh: "晚年适合分热出去，教人、讲故事的时候活得最年轻。" }
    },
    earth: {
      title: { ko: "모든 것을 품는 땅", en: "Earth that holds everything", es: "La tierra que todo lo abraza", ja: "すべてを受け止める土", zh: "承载万物的大地" },
      personality: { ko: "땅의 기운을 타고났습니다. 묵묵히 버티는 힘이 대단해 남들이 못 버티는 자리를 끝까지 지켜 냅니다. 사람과 어울리며 책임을 떠안는 편이라 속앓이를 많이 하니, 거절하는 법을 배우면 한결 편해집니다.", en: "You were born with the energy of Earth. Your endurance is extraordinary—you hold a seat to the end where others quit. You tend to take on responsibilities among people and swallow a lot of worry, so learning to say no makes life much easier.", es: "Naciste con la energía de la Tierra. Tu aguante es enorme: sostienes hasta el final un lugar donde otros renuncian. Tiendes a cargar responsabilidades y a tragarte preocupaciones; aprender a decir no te hará la vida mucho más fácil.", ja: "土の気を生まれ持っています。黙々と耐える力が並外れ、人が諦める席を最後まで守り抜きます。人と関わって責任を抱え込みやすく、悩みを飲み込むので、断る術を覚えるとぐっと楽になります。", zh: "你天生带土气，默默扛劲非同一般，别人放弃的位置你能守到最后。你爱揽责任，心事多往肚里咽，学会拒绝就轻松多了。" },
      wealth: { ko: "재물은 쌓아 두는 데서 옵니다. 부동산·실물처럼 오래 남는 것에 손을 대면 잘 맞고, 사람 좋은 탓에 빌려주거나 보증서는 데서 새기가 쉽습니다. 돈 문제만큼은 단호하게 선을 그으세요.", en: "Wealth comes from accumulating. You do well with property and real assets that last, and because you are soft-hearted you leak money lending or cosigning. Draw a firm line on money matters.", es: "La riqueza viene de acumular. Te va bien con inmuebles y bienes reales que duran, y por buen corazón pierdes dinero prestando o avalando. En temas de dinero, marca una línea firme.", ja: "財は積み上げることから来ます。不動産や実物など長く残るものに縁があり、人が良いため貸したり保証人になったりして漏れやすい。お金の話だけははっきり線を引いて。", zh: "财富来自积攒，适合不动产和实物这类留得住的东西；心软借出去或做担保就容易漏。钱的事一定要把线划清。" },
      bond: { ko: "가정을 가장 중요하게 여기는 사람입니다. 곁에 있는 사람을 끝까지 챙기고, 그 정성이 넘쳐 식구들이 오히려 답답해할 수 있습니다. 한 걸음 물러서 주는 배려가 가정의 복을 키웁니다.", en: "Family matters most to you. You look after those beside you to the end, and that devotion can make them feel crowded. Stepping back one pace is what grows your family's blessing.", es: "La familia es lo más importante para ti. Cuidas hasta el final a quien tienes al lado, y tanta entrega puede abrumar. Dar un paso atrás es lo que hace crecer la bendición de tu hogar.", ja: "家庭を何より大事にする人。そばにいる人を最後まで世話し、その愛情がありがた迷惑になることも。一歩引く配慮が家庭の福を育てます。", zh: "你最看重家庭，身边人会一直照顾到底，那份操心反而可能让家人憋闷。退一步的体贴才养家福。" },
      health: { ko: "소화기와 비위가 약점입니다. 걱정을 오래 품으면 먼저 속이 부대낍니다. 끼니를 거르지 말고 따뜻하게 먹으며, 먹고 바로 눕지 마세요.", en: "Digestion and stomach are your weak points. Holding worry too long upsets your stomach first. Don't skip meals, eat warm, and don't lie down right after eating.", es: "Digestión y estómago son tu punto débil. Guardar preocupación demasiado tiempo te revuelve el estómago. No te saltes comidas, come caliente y no te acuestes justo después.", ja: "消化器と胃が弱点。心配を長く抱えるとまず胃がこたえます。食事は抜かず温かく取り、食べてすぐ横にならないで。", zh: "消化和脾胃是弱处，心事憋久了先闹胃。别落饭，吃热的，吃完别马上躺。" },
      early: { ko: "초년에는 남보다 느려 보입니다. 하지만 그 시절에 다진 뿌리가 남보다 깊어, 한 번 서면 흔들리지 않습니다.", en: "In your early years you seem slower than others. But the roots you set down then go deeper, and once you stand you don't wobble.", es: "En los primeros años pareces más lento que otros. Pero las raíces que echas entonces son más profundas, y una vez que te plantas no te mueven.", ja: "若い頃は人より遅く見えます。しかしその時期に下ろした根は人より深く、一度立てば揺らぎません。", zh: "早年看起来比别人慢，但那时扎的根比别人深，一旦站住就不摇。" },
      mid: { ko: "중년에 실력이 드러납니다. 말없이 쌓은 것이 사람들의 신뢰로 돌아오고, 그 무게가 곧 자리와 재산이 됩니다.", en: "Your ability shows in middle age. What you piled up silently returns as trust, and that weight becomes your position and your wealth.", es: "En la madurez se revela tu capacidad. Lo que acumulaste en silencio vuelve como confianza, y ese peso se vuelve tu lugar y tu riqueza.", ja: "壮年期に実力が表れます。黙々と積んだものが信頼となって返り、その重みがそのまま地位と財産になります。", zh: "中年显出实力，默默攒下的变成信任回来，那份分量就是位置和财富。" },
      late: { ko: "말년에는 품어 주는 어른으로 귀하게 여김받습니다. 집안의 기둥이 되어 손자 손녀에게 좋은 이야기를 남깁니다.", en: "In later years you are cherished as the elder who holds everyone. You become the pillar of the family and leave good stories for grandchildren.", es: "En los últimos años te valoran como el mayor que contiene a todos. Eres el pilar de la casa y dejas buenas historias a tus nietos.", ja: "晩年はみんなを包む大人として重宝されます。家の柱となり、孫に良い話を残します。", zh: "晚年成为包容众人的长辈被珍惜，是家里的柱子，给孙辈留下好故事。" }
    },
    metal: {
      title: { ko: "벼린 칼날", en: "A tempered blade", es: "Una hoja templada", ja: "鍛えられた刃", zh: "锻好的刀刃" },
      personality: { ko: "쇠의 기운을 타고났습니다. 옳고 그름이 분명하고 결정이 빠릅니다. 한 번 정하면 뒤돌아보지 않아 밀어붙이는 힘은 최고지만, 날이 서면 곁을 베기 쉬우니 둥글게 말하는 법 하나면 완벽합니다.", en: "You were born with the energy of Metal. Right and wrong are clear to you and decisions are quick. Once you decide you never look back, so your drive is unmatched—but a sharp edge cuts those nearby, and one habit of speaking roundly makes you complete.", es: "Naciste con la energía del Metal. Distingues bien lo correcto de lo incorrecto y decides rápido. Una vez decidido no miras atrás, así que tu empuje es inigualable; pero el filo corta a los cercanos: hablar un poco más redondo te vuelve completo.", ja: "金の気を生まれ持っています。善悪の区別がはっきりし、決断が速い。一度決めたら振り返らないので押し切る力は抜群ですが、刃が立てば側を傷つけやすい。丸く言う癖一つで完璧になります。", zh: "你天生带金气，是非分明，决断快，定了就不回头，推进力无人能比；但刃太利容易伤到身边人，学会把话讲圆就圆满了。" },
      wealth: { ko: "재물은 원칙을 지키는 것에서 옵니다. 셈이 정확해 남의 돈을 굴려 주는 일에도 잘 맞고, 서명 앞에서만 신중하면 큰 손실은 막습니다. 거래는 문서로 남기고, 지인과의 돈 거래는 특히 조심하세요.", en: "Wealth comes from keeping principles. Your arithmetic is precise, which suits managing money for others too; be careful only before signing and you avoid big losses. Leave deals in writing, and be especially careful lending to acquaintances.", es: "La riqueza viene de guardar principios. Tu cálculo es exacto, lo que sirve también para administrar dinero ajeno; sé cuidadoso solo al firmar y evitarás grandes pérdidas. Deja los tratos por escrito y cuida mucho prestar a conocidos.", ja: "財は原則を守ることから来ます。計算が正確で人のお金を回す仕事にも向きます。署名の前だけ慎重なら大きな損は防げます。取引は書面に残し、知人との金の貸し借りは特に気をつけて。", zh: "财富来自守原则，你算得精确，替人理财也合适；只在签字前谨慎就能挡住大亏。交易要留字据，和熟人借钱尤其小心。" },
      bond: { ko: "겉은 차가워 보여도 속은 정 많습니다. 표현을 아껴 곁의 사람이 서운해하니, 고마움과 미안함은 반드시 말로 전하세요. 한 번 믿은 인연은 끝까지 갑니다.", en: "You look cold outside but are full of warmth inside. Because you ration expressions, those close to you feel left out—always say thanks and sorry out loud. Once you trust someone, you stay to the end.", es: "Pareces frío por fuera pero tienes mucha calidez dentro. Como ahorras expresiones, los cercanos se sienten apartados: di siempre en voz alta el agradecimiento y el perdón. A quien confías lo sigues hasta el final.", ja: "外は冷たく見えても中は情に厚い人。表現を惜しむので側の人が寂しがります。感謝と詫びは必ず言葉で伝えて。一度信じた縁は最後まで続きます。", zh: "外表冷，内里情多。你省表达，身边人觉得被冷落，感谢和抱歉一定说出口。信过的人会走到底。" },
      health: { ko: "폐와 호흡기, 피부가 약점입니다. 건조하고 찬 공기에 예민하니 환기와 보습을 챙기세요. 스트레스는 안으로 삭여 두지 말고 운동으로 풀어야 몸이 상하지 않습니다.", en: "Lungs, airways and skin are your weak points. You are sensitive to dry, cold air, so ventilate and moisturize. Don't swallow stress—work it out with exercise or the body suffers.", es: "Pulmones, vías respiratorias y piel son tu punto débil. Te afecta el aire seco y frío: ventila e hidrata. No te tragues el estrés; sácalo con ejercicio o el cuerpo se daña.", ja: "肺と呼吸器、皮膚が弱点。乾いた冷たい空気に敏感なので換気と保湿を。ストレスは飲み込まず運動で出さないと体を壊します。", zh: "肺、呼吸道和皮肤是弱处，对干冷空气敏感，要通风保湿。压力别咽下去，用运动散出来，不然身体受损。" },
      early: { ko: "초년에는 남보다 빠르게 앞서갑니다. 다만 성급함이 한 번 크게 부딪히게 하니, 그 경험이 날을 벼려 주는 망치가 됩니다.", en: "In your early years you move ahead faster than others. But haste makes you collide once, hard—and that experience is the hammer that tempers your edge.", es: "En los primeros años avanzas más rápido que otros. Pero la prisa te hace chocar una vez, fuerte; y esa experiencia es el martillo que templa tu filo.", ja: "若い頃は人より速く進みます。ただ性急さで一度大きくぶつかり、その経験が刃を鍛える槌になります。", zh: "早年比别人走得快，但性急会让你大撞一次，那段经历就是锻刃的锤子。" },
      mid: { ko: "중년에 결단이 재산을 만듭니다. 남들이 망설일 때 정리하고 들어가는 판단이 맞아떨어집니다.", en: "In middle age your decisions make wealth. The judgment to clear out and step in while others hesitate lands right.", es: "En la madurez tus decisiones crean riqueza. Aciertas al recoger y entrar cuando otros dudan.", ja: "壮年期に決断が財産を作ります。人がためらう時に整理して入る判断が当たります。", zh: "中年决断生财，别人犹豫时你先清了再进的判断会押对。" },
      late: { ko: "말년에는 맑고 깔끔한 자리가 편합니다. 뒤를 정리하고 미련을 두지 않을 때 가장 오래 평안합니다.", en: "Later years suit a clear, clean place. You stay peaceful longest when you settle what's behind and hold no regret.", es: "Los últimos años sientan bien a un lugar claro y ordenado. Vives más en paz cuando cierras lo que queda atrás sin apegos.", ja: "晩年は澄んで清潔な場が心地よい。後を片付け、未練を置かないときに最も長く平穏でいられます。", zh: "晚年适合干净清爽的位置，收拾好后事、不留牵挂时最平安。" }
    },
    water: {
      title: { ko: "흐르는 물", en: "Flowing water", es: "Agua que fluye", ja: "流れる水", zh: "流动的水" },
      personality: { ko: "물의 기운을 타고났습니다. 눈치가 빠르고 흐름을 읽는 감각이 있어 남들이 못 보는 기회를 먼저 봅니다. 어디에나 맞춰지는 유연함이 무기지만, 속을 잘 드러내지 않아 혼자 앓는 일이 많습니다.", en: "You were born with the energy of Water. You read a room fast and sense the flow, seeing chances others miss. Your ability to fit anywhere is your weapon, but you keep things in, so you often suffer alone.", es: "Naciste con la energía del Agua. Lees rápido el ambiente y sientes la corriente, y ves oportunidades que otros no. Tu flexibilidad es tu arma, pero te guardas lo que sientes y sufres a solas a menudo.", ja: "水の気を生まれ持っています。空気を読むのが速く流れを掴む感覚があり、人が見えない機会を先に見ます。どこにでも馴染む柔軟さが武器ですが、内を明かさないので一人で抱え込むことが多いです。", zh: "你天生带水气，眼色快，会读流向，能先看到别人看不到的机会。到哪都能合的灵活是武器，但心事不外露，常一个人扛。" },
      wealth: { ko: "재물은 흐르는 곳에서 옵니다. 한곳에 묶어 두기보다 사람과 정보가 도는 자리에 있어야 돈이 붙습니다. 다만 들어오는 것만큼 새는 것도 빨라, 나가는 돈을 적어 보는 습관 하나면 새는 곳을 막습니다.", en: "Wealth comes where things flow. Rather than tying money to one place, you need to be where people and information circulate for money to stick. But it leaks as fast as it comes—one habit of writing down what goes out plugs the leak.", es: "La riqueza llega donde todo fluye. Más que atar el dinero a un lugar, necesitas estar donde circulan personas e información para que el dinero se pegue. Pero se escapa tan rápido como entra: anotar lo que sale tapa la fuga.", ja: "財は流れるところから来ます。一か所に縛るより、人と情報が回る場にいるほどお金がつきます。ただし入るだけ早く漏れるので、出ていくお金を書く習慣一つが漏れを止めます。", zh: "财富来自流动的地方，比起把钱拴在一处，你待在人和信息流转的地方钱才粘得住。但漏得也快，记下花出去的钱这个习惯就能堵漏。" },
      bond: { ko: "사람을 읽는 힘이 있어 인연이 넓습니다. 다만 속마음을 말하지 않아 가까운 사람도 알기 어려우니, 하루에 한 번은 그대로를 보여 주세요. 깊은 한 사람이 평생의 버팀목이 됩니다.", en: "You read people well, so your ties are wide. But you don't say what's inside, so even those close find you hard to know—show it as it is once a day. One deep person becomes your lifelong support.", es: "Lees bien a la gente, por eso tus vínculos son amplios. Pero no dices lo que llevas dentro y hasta los cercanos te conocen poco: muéstralo tal cual una vez al día. Una persona profunda será tu apoyo de por vida.", ja: "人を読む力があり縁が広い。ただ本音を言わないので近い人にも分かりにくい。一日に一度はそのままを見せてください。深い一人が一生の支えになります。", zh: "你读人准，缘广；但心里话不说，亲近的人也难看透，每天至少一次如实露出。深交的一个人就是一辈子的靠山。" },
      health: { ko: "신장과 방광, 냉증을 조심하세요. 찬 음식과 밤샘을 줄이고, 몸을 따뜻하게 해 두어야 기운이 돕니다. 어두워지면 생각을 접고 잠에 들세요.", en: "Watch kidneys, bladder and cold sensitivity. Cut cold food and all-nighters, and keep your body warm for energy to move. When it gets dark, put thoughts down and sleep.", es: "Cuida riñones, vejiga y la sensibilidad al frío. Reduce la comida fría y las trasnoches, y mantén el cuerpo caliente para que la energía circule. Cuando oscurece, deja los pensamientos y duerme.", ja: "腎臓と膀胱、冷えに注意。冷たい物と徹夜を減らし、体を温めていないと気が回りません。暗くなったら考えを手放して眠って。", zh: "注意肾、膀胱和怕冷，少吃凉少熬夜，身子要暖着气才转得动。天黑了就放下想法睡。" },
      early: { ko: "초년에는 이곳저곳 흐르며 길을 찾습니다. 흩어져 보이던 경험이 하나로 이어지는 순간이 반드시 옵니다.", en: "In your early years you flow here and there looking for the way. The moment scattered experiences link into one will surely come.", es: "En los primeros años fluyes de un lado a otro buscando el camino. Llegará sin falta el momento en que las experiencias dispersas se unan en una.", ja: "若い頃はあちこち流れながら道を探します。散らばって見えた経験が一つにつながる瞬間が必ず来ます。", zh: "早年东流西走找路，散落的经历连成一条线的瞬间一定会来。" },
      mid: { ko: "중년에 흐름을 타기 시작합니다. 남들이 모르는 길을 먼저 열고, 그 자리에서 큰 그릇이 됩니다.", en: "In middle age you catch the current. You open roads others don't know first, and in that place you become a big vessel.", es: "En la madurez empiezas a tomar la corriente. Abres primero caminos que otros no conocen y en ese lugar te vuelves un gran recipiente.", ja: "壮年期に流れに乗り始めます。人が知らない道を先に開き、その場で大きな器になります。", zh: "中年开始顺上流，先开别人不知道的路，在那里成了大格局。" },
      late: { ko: "말년에는 지혜로운 어른으로 사람을 모읍니다. 조용히 귀를 열어 주는 것만으로 복이 따릅니다.", en: "In later years you gather people as a wise elder. Blessing follows just by quietly opening your ears.", es: "En los últimos años reúnes gente como un mayor sabio. La bendición sigue solo con abrir los oídos en silencio.", ja: "晩年は知恵ある大人として人を集めます。静かに耳を開くだけで福がついてきます。", zh: "晚年成为有智慧的长辈聚拢人，只要安静地听一听，福就跟着来。" }
    }
  };

  // 라이프패스 1~9 키워드
  var LIFEPATH = {
    1: { ko: "앞장서서 길을 여는 사람", en: "The one who steps first and opens the road", es: "Quien da el primer paso y abre camino", ja: "先頭に立って道を開く人", zh: "带头开路的人" },
    2: { ko: "곁을 챙기며 신뢰를 쌓는 사람", en: "The one who builds trust by caring close by", es: "Quien gana confianza cuidando a los suyos", ja: "身近を大切にして信頼を築く人", zh: "细心照顾身边、积累信任的人" },
    3: { ko: "말과 아이디어로 꽃을 피우는 사람", en: "The one who blooms through words and ideas", es: "Quien florece con palabras e ideas", ja: "言葉とアイデアで花を咲かせる人", zh: "用言语和点子开出花的人" },
    4: { ko: "뿌리 내려 오래 버티는 사람", en: "The one who takes root and outlasts", es: "Quien echa raíces y resiste", ja: "根を下ろして長く耐える人", zh: "扎根久扛的人" },
    5: { ko: "변화를 즐기며 판을 넓히는 사람", en: "The one who loves change and widens the field", es: "Quien disfruta el cambio y amplía el terreno", ja: "変化を楽しみ場を広げる人", zh: "享受变化、扩大局面的人" },
    6: { ko: "책임지고 품어 주는 사람", en: "The one who takes responsibility and holds others", es: "Quien asume y cobija", ja: "責任を持って包み込む人", zh: "担起责任、包容他人的人" },
    7: { ko: "혼자만의 깊이로 답을 찾는 사람", en: "The one who finds answers in private depth", es: "Quien halla respuestas en su profundidad", ja: "一人の深みで答えを見つける人", zh: "在独处的深处找到答案的人" },
    8: { ko: "큰 그릇을 키우며 이끄는 사람", en: "The one who grows a big vessel and leads", es: "Quien cultiva un gran recipiente y guía", ja: "大きな器を育てて導く人", zh: "养成大格局、引领他人的人" },
    9: { ko: "베풀수록 커지는 사람", en: "The one who grows by giving", es: "Quien crece cuanto más da", ja: "与えるほど大きくなる人", zh: "越给越丰盛的人" }
  };

  function lifeTexts(lifeP) {
    var L = LIFE[lifeP.element];
    return { title: L.title, personality: L.personality, wealth: L.wealth, bond: L.bond, health: L.health, early: L.early, mid: L.mid, late: L.late };
  }
  function lifepathText(n) { return LIFEPATH[n] || null; }

  return {
    LANGS: LANGS, ELEMENTS: ELEMENTS, ELEMENT_HANJA: ELEMENT_HANJA, ELEMENT_NAME: ELEMENT_NAME, YINYANG: YINYANG,
    COLOR_NAME: COLOR_NAME, YEAR: YEAR, LIFE: LIFE, LIFEPATH: LIFEPATH,
    parseBirth: parseBirth, adjustedYear: adjustedYear, zodiacOf: zodiacOf,
    stemIdxOf: stemIdxOf, branchIdxOf: branchIdxOf, lifePathOf: lifePathOf,
    profileOf: profileOf, yearInfo: yearInfo, yearLabel: yearLabel,
    lifeProfile: lifeProfile, computeYear: computeYear, lifeTexts: lifeTexts, lifepathText: lifepathText
  };
});

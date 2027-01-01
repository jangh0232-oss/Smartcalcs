/* 오늘한눈 — 오늘의 운세 엔진 v3 (날짜 시드 기반 결정론적, 9개 언어 KO·EN·ES·JA·ZH·FR·DE·RU·HI)
 * 같은 날짜 + 같은 띠/별자리 → 항상 같은 결과.
 * Android 위젯(FortuneEngine.kt)과 동일한 알고리즘(FNV-1a 32bit + LCG)을 사용합니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MPFortune = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var LANGS = ['ko', 'en', 'es', 'ja', 'zh', 'fr', 'de', 'ru', 'hi'];

  var ZODIACS = [
    { id: 'aries', emoji: '♈', name: { ko: '양자리', en: 'Aries', es: 'Aries', ja: 'おひつじ座', zh: '白羊座', fr: "Bélier", de: "Widder", ru: "Овен", hi: "मेष"} },
    { id: 'taurus', emoji: '♉', name: { ko: '황소자리', en: 'Taurus', es: 'Tauro', ja: 'おうし座', zh: '金牛座', fr: "Taureau", de: "Stier", ru: "Телец", hi: "वृषभ"} },
    { id: 'gemini', emoji: '♊', name: { ko: '쌍둥이자리', en: 'Gemini', es: 'Géminis', ja: 'ふたご座', zh: '双子座', fr: "Gémeaux", de: "Zwillinge", ru: "Близнецы", hi: "मिथुन"} },
    { id: 'cancer', emoji: '♋', name: { ko: '게자리', en: 'Cancer', es: 'Cáncer', ja: 'かに座', zh: '巨蟹座', fr: "Cancer", de: "Krebs", ru: "Рак", hi: "कर्क"} },
    { id: 'leo', emoji: '♌', name: { ko: '사자자리', en: 'Leo', es: 'Leo', ja: 'しし座', zh: '狮子座', fr: "Lion", de: "Löwe", ru: "Лев", hi: "सिंह"} },
    { id: 'virgo', emoji: '♍', name: { ko: '처녀자리', en: 'Virgo', es: 'Virgo', ja: 'おとめ座', zh: '处女座', fr: "Vierge", de: "Jungfrau", ru: "Дева", hi: "कन्या"} },
    { id: 'libra', emoji: '♎', name: { ko: '천칭자리', en: 'Libra', es: 'Libra', ja: 'てんびん座', zh: '天秤座', fr: "Balance", de: "Waage", ru: "Весы", hi: "तुला"} },
    { id: 'scorpio', emoji: '♏', name: { ko: '전갈자리', en: 'Scorpio', es: 'Escorpio', ja: 'さそり座', zh: '天蝎座', fr: "Scorpion", de: "Skorpion", ru: "Скорпион", hi: "वृश्चिक"} },
    { id: 'sagittarius', emoji: '♐', name: { ko: '사수자리', en: 'Sagittarius', es: 'Sagitario', ja: 'いて座', zh: '射手座', fr: "Sagittaire", de: "Schütze", ru: "Стрелец", hi: "धनु"} },
    { id: 'capricorn', emoji: '♑', name: { ko: '염소자리', en: 'Capricorn', es: 'Capricornio', ja: 'やぎ座', zh: '摩羯座', fr: "Capricorne", de: "Steinbock", ru: "Козерог", hi: "मकर"} },
    { id: 'aquarius', emoji: '♒', name: { ko: '물병자리', en: 'Aquarius', es: 'Acuario', ja: 'みずがめ座', zh: '水瓶座', fr: "Verseau", de: "Wassermann", ru: "Водолей", hi: "कुंभ"} },
    { id: 'pisces', emoji: '♓', name: { ko: '물고기자리', en: 'Pisces', es: 'Piscis', ja: 'うお座', zh: '双鱼座', fr: "Poissons", de: "Fische", ru: "Рыбы", hi: "मीन"} }
  ];

  var ZODIAC_INFO = {
    aries: { ko: '앞장서서 길을 여는 날', en: 'A day to step up and lead', es: 'Un día para dar el primer paso', ja: '先頭に立って道を開く日', zh: '带头开路的一天', fr: "Un jour pour faire le premier pas et mener", de: "Ein Tag, um voranzugehen und zu führen", ru: "День, чтобы шагнуть вперёд и повести", hi: "आगे बढ़कर नेतृत्व करने का दिन"},
    taurus: { ko: '천천히 쌓을수록 단단해지는 날', en: 'Slow and steady builds solid ground', es: 'Paso a paso se construye algo sólido', ja: 'ゆっくり積み重ねるほど強くなる日', zh: '慢慢积累更扎实的一天', fr: "Lentement mais sûrement, on bâtit du solide", de: "Langsam und stetig wächst etwas Solides", ru: "Медленно и верно строится прочное", hi: "धीमे-धीमे पक्की नींव बनती है"},
    gemini: { ko: '말과 아이디어가 통하는 날', en: 'Words and ideas click today', es: 'Las palabras y las ideas conectan hoy', ja: '言葉とアイデアが通じる日', zh: '言语和点子畅通的一天', fr: "Les mots et les idées passent aujourd’hui", de: "Worte und Ideen treffen heute ins Schwarze", ru: "Слова и идеи сегодня попадают в цель", hi: "बातें और विचार आज बन जाते हैं"},
    cancer: { ko: '곁을 챙길수록 마음이 채워지는 날', en: 'Caring for others fills you up', es: 'Cuidar a los tuyos te llena por dentro', ja: '身近な人を大切にするほど満たされる日', zh: '照顾身边人让内心更充实的一天', fr: "Prendre soin des autres vous remplit", de: "Für andere zu sorgen erfüllt dich", ru: "Забота о других наполняет тебя", hi: "औरों की देखभाल से मन भरता है"},
    leo: { ko: '당당하게 나서면 빛이 따르는 날', en: 'Stand tall and the light follows', es: 'Con confianza, la luz te sigue', ja: '堂々と進めば光が差す日', zh: '自信向前，光芒跟随的一天', fr: "Tenez-vous droit, la lumière suit", de: "Steh aufrecht, das Licht folgt dir", ru: "Стой прямо — и свет последует за тобой", hi: "सीना तानकर खड़े रहो, रोशनी पीछे आती है"},
    virgo: { ko: '꼼꼼함이 실력으로 남는 날', en: 'Careful detail becomes your edge', es: 'El detalle cuidadoso se vuelve tu ventaja', ja: '丁寧さが実力になる日', zh: '细心变成本领的一天', fr: "Le souci du détail devient votre force", de: "Sorgfalt im Detail wird zu deinem Vorteil", ru: "Внимание к деталям становится твоим преимуществом", hi: "बारीकी तुम्हारी ताक़त बनती है"},
    libra: { ko: '균형을 잡으면 일이 술술 풀리는 날', en: 'Balance makes things flow', es: 'Con equilibrio todo fluye', ja: 'バランスを取れば物事が進む日', zh: '掌握平衡，事情顺利的一天', fr: "L’équilibre fait tout couler", de: "Gleichgewicht bringt alles ins Fließen", ru: "Равновесие приводит всё в движение", hi: "संतुलन से सब कुछ बहने लगता है"},
    scorpio: { ko: '깊이 파고들면 답이 보이는 날', en: 'Dig deep and answers appear', es: 'Si profundizas, aparece la respuesta', ja: '深く掘り下げれば答えが見える日', zh: '深入挖掘就能看到答案的一天', fr: "Creusez et les réponses apparaissent", de: "Grabe tiefer und die Antwort zeigt sich", ru: "Копни глубже — и ответ проявится", hi: "गहराई तक खोदो, जवाब दिख जाएगा"},
    sagittarius: { ko: '멀리 내다볼수록 길이 열리는 날', en: 'Look far and the road opens', es: 'Mirar lejos abre el camino', ja: '遠くを見るほど道が開ける日', zh: '眼光越远，路越宽的一天', fr: "Regardez loin et la route s’ouvre", de: "Schau weit und der Weg öffnet sich", ru: "Смотри далеко — и дорога откроется", hi: "दूर देखो, रास्ता खुल जाएगा"},
    capricorn: { ko: '한 걸음씩 쌓으면 이기는 날', en: 'One steady step wins the day', es: 'Un paso firme tras otro gana el día', ja: '一歩ずつ積み重ねれば勝てる日', zh: '一步步积累就能取胜的一天', fr: "Un pas régulier gagne la journée", de: "Ein steter Schritt gewinnt den Tag", ru: "Один ровный шаг выигрывает день", hi: "एक सधा क़दम दिन जीत लेता है"},
    aquarius: { ko: '새로운 시도가 통하는 날', en: 'A day new ideas work', es: 'Un día en que lo nuevo funciona', ja: '新しい試みが通じる日', zh: '新尝试行得通的一天', fr: "Un jour où les idées neuves marchent", de: "Ein Tag, an dem neue Ideen wirken", ru: "День, когда новые идеи работают", hi: "नए विचार काम करने वाला दिन"},
    pisces: { ko: '직감을 믿으면 흐름을 타는 날', en: 'Trust your gut and ride the flow', es: 'Confía en tu intuición y sigue la corriente', ja: '直感を信じれば流れに乗れる日', zh: '相信直觉就能顺势的一天', fr: "Fiez-vous à votre instinct et suivez le courant", de: "Trau deinem Bauchgefühl und reite die Welle", ru: "Доверься чутью и плыви по течению", hi: "अपनी अंतर्ज्ञान पर भरोसा करो और बहाव के साथ चलो"}
  };

  var ZODIAC_TRAIT = {
    aries: { ko: '행동력', en: 'drive', es: 'iniciativa', ja: '行動力', zh: '行动力', fr: "élan", de: "Antrieb", ru: "напор", hi: "पहल"},
    taurus: { ko: '지구력', en: 'patience', es: 'constancia', ja: '忍耐力', zh: '耐力', fr: "patience", de: "Geduld", ru: "терпение", hi: "धैर्य"},
    gemini: { ko: '기민함', en: 'wit', es: 'agilidad mental', ja: '機転', zh: '机敏', fr: "vivacité", de: "Geistesgegenwart", ru: "смекалка", hi: "चतुराई"},
    cancer: { ko: '다정함', en: 'warmth', es: 'cariño', ja: '優しさ', zh: '温情', fr: "chaleur", de: "Wärme", ru: "теплота", hi: "गर्माहट"},
    leo: { ko: '자신감', en: 'confidence', es: 'confianza', ja: '自信', zh: '自信', fr: "assurance", de: "Selbstvertrauen", ru: "уверенность", hi: "आत्मविश्वास"},
    virgo: { ko: '정확함', en: 'precision', es: 'precisión', ja: '正確さ', zh: '精准', fr: "précision", de: "Präzision", ru: "точность", hi: "सटीकता"},
    libra: { ko: '조화', en: 'harmony', es: 'armonía', ja: '調和', zh: '和谐', fr: "harmonie", de: "Harmonie", ru: "гармония", hi: "सामंजस्य"},
    scorpio: { ko: '집중력', en: 'focus', es: 'concentración', ja: '集中力', zh: '专注力', fr: "concentration", de: "Fokus", ru: "сосредоточенность", hi: "एकाग्रता"},
    sagittarius: { ko: '낙천성', en: 'optimism', es: 'optimismo', ja: '楽天家', zh: '乐观', fr: "optimisme", de: "Optimismus", ru: "оптимизм", hi: "आशावाद"},
    capricorn: { ko: '책임감', en: 'diligence', es: 'responsabilidad', ja: '責任感', zh: '责任感', fr: "persévérance", de: "Ausdauer", ru: "упорство", hi: "लगन"},
    aquarius: { ko: '독창성', en: 'originality', es: 'originalidad', ja: '独創性', zh: '独创性', fr: "originalité", de: "Originalität", ru: "оригинальность", hi: "मौलिकता"},
    pisces: { ko: '공감력', en: 'empathy', es: 'empatía', ja: '共感力', zh: '共情力', fr: "empathie", de: "Empathie", ru: "сопереживание", hi: "सहानुभूति"}
  };

  var ANIMALS = [
    { id: 'rat', emoji: '🐭', years: '1948·1960·1972·1984·1996·2008·2020', name: { ko: '쥐', en: 'Rat', es: 'Rata', ja: 'ねずみ', zh: '鼠', fr: "Rat", de: "Ratte", ru: "Крыса", hi: "चूहा"} },
    { id: 'ox', emoji: '🐮', years: '1949·1961·1973·1985·1997·2009·2021', name: { ko: '소', en: 'Ox', es: 'Buey', ja: 'うし', zh: '牛', fr: "Bœuf", de: "Ochse", ru: "Бык", hi: "बैल"} },
    { id: 'tiger', emoji: '🐯', years: '1950·1962·1974·1986·1998·2010·2022', name: { ko: '호랑이', en: 'Tiger', es: 'Tigre', ja: 'とら', zh: '虎', fr: "Tigre", de: "Tiger", ru: "Тигр", hi: "बाघ"} },
    { id: 'rabbit', emoji: '🐰', years: '1951·1963·1975·1987·1999·2011·2023', name: { ko: '토끼', en: 'Rabbit', es: 'Conejo', ja: 'うさぎ', zh: '兔', fr: "Lapin", de: "Hase", ru: "Кролик", hi: "खरगोश"} },
    { id: 'dragon', emoji: '🐲', years: '1952·1964·1976·1988·2000·2012·2024', name: { ko: '용', en: 'Dragon', es: 'Dragón', ja: 'たつ', zh: '龙', fr: "Dragon", de: "Drache", ru: "Дракон", hi: "ड्रैगन"} },
    { id: 'snake', emoji: '🐍', years: '1953·1965·1977·1989·2001·2013·2025', name: { ko: '뱀', en: 'Snake', es: 'Serpiente', ja: 'へび', zh: '蛇', fr: "Serpent", de: "Schlange", ru: "Змея", hi: "साँप"} },
    { id: 'horse', emoji: '🐴', years: '1954·1966·1978·1990·2002·2014·2026', name: { ko: '말', en: 'Horse', es: 'Caballo', ja: 'うま', zh: '马', fr: "Cheval", de: "Pferd", ru: "Лошадь", hi: "घोड़ा"} },
    { id: 'goat', emoji: '🐑', years: '1955·1967·1979·1991·2003·2015·2027', name: { ko: '양', en: 'Goat', es: 'Cabra', ja: 'ひつじ', zh: '羊', fr: "Chèvre", de: "Ziege", ru: "Коза", hi: "बकरी"} },
    { id: 'monkey', emoji: '🐵', years: '1956·1968·1980·1992·2004·2016·2028', name: { ko: '원숭이', en: 'Monkey', es: 'Mono', ja: 'さる', zh: '猴', fr: "Singe", de: "Affe", ru: "Обезьяна", hi: "बंदर"} },
    { id: 'rooster', emoji: '🐔', years: '1957·1969·1981·1993·2005·2017·2029', name: { ko: '닭', en: 'Rooster', es: 'Gallo', ja: 'とり', zh: '鸡', fr: "Coq", de: "Hahn", ru: "Петух", hi: "मुर्गा"} },
    { id: 'dog', emoji: '🐶', years: '1958·1970·1982·1994·2006·2018·2030', name: { ko: '개', en: 'Dog', es: 'Perro', ja: 'いぬ', zh: '狗', fr: "Chien", de: "Hund", ru: "Собака", hi: "कुत्ता"} },
    { id: 'pig', emoji: '🐷', years: '1959·1971·1983·1995·2007·2019·2031', name: { ko: '돼지', en: 'Pig', es: 'Cerdo', ja: 'いのしし', zh: '猪', fr: "Cochon", de: "Schwein", ru: "Свинья", hi: "सूअर"} }
  ];

  var ANIMAL_INFO = {
    rat: { ko: '눈치 빠른 한 수가 통하는 날', en: 'A quick read pays off today', es: 'Un buen instinto da resultado hoy', ja: '機転の一手が効く日', zh: '机灵一步奏效的一天', fr: "Un bon flair rapporte aujourd’hui", de: "Ein schneller Blick zahlt sich heute aus", ru: "Быстрый глаз сегодня окупается", hi: "तेज़ नज़र आज फल देती है"},
    ox: { ko: '묵묵히 해낸 일이 인정받는 날', en: 'Quiet effort gets noticed', es: 'El esfuerzo constante se reconoce hoy', ja: '黙々とやり遂げたことが認められる日', zh: '默默付出得到认可的一天', fr: "L’effort discret se fait remarquer", de: "Stille Mühe wird bemerkt", ru: "Тихий труд замечают", hi: "चुपचाप किया काम पहचाना जाता है"},
    tiger: { ko: '과감한 한 걸음이 기회를 부르는 날', en: 'A bold step invites opportunity', es: 'Un paso audaz abre oportunidades', ja: '思い切った一歩がチャンスを呼ぶ日', zh: '果断一步招来机会的一天', fr: "Un pas audacieux appelle l’occasion", de: "Ein kühner Schritt lädt Gelegenheiten ein", ru: "Смелый шаг приглашает удачу", hi: "बड़ा क़दम मौक़े बुलाता है"},
    rabbit: { ko: '부드러운 처신이 이기는 날', en: 'Gentle moves win the day', es: 'La suavidad te hace ganar hoy', ja: '柔らかな振る舞いが勝つ日', zh: '以柔克刚的一天', fr: "La douceur gagne la journée", de: "Sanfte Schritte gewinnen den Tag", ru: "Мягкие ходы выигрывают день", hi: "कोमल चालें दिन जीतती हैं"},
    dragon: { ko: '큰 그림이 현실로 다가오는 날', en: 'The big picture comes closer', es: 'El gran plan se acerca a la realidad', ja: '大きな構想が現実に近づく日', zh: '宏伟蓝图贴近现实的一天', fr: "Le grand dessein se rapproche", de: "Das große Ganze rückt näher", ru: "Большая картина становится ближе", hi: "बड़ी तस्वीर क़रीब आती है"},
    snake: { ko: '신중한 판단이 빛을 내는 날', en: 'Careful judgment shines', es: 'La prudencia brilla hoy', ja: '慎重な判断が光る日', zh: '审慎判断闪光的一天', fr: "Le jugement prudent brille", de: "Besonnenes Urteil glänzt", ru: "Взвешенное суждение сияет", hi: "सोचा-समझा फ़ैसला चमकता है"},
    horse: { ko: '발 빠른 행동이 이득이 되는 날', en: 'Moving fast brings gains', es: 'Actuar rápido trae beneficio', ja: '素早い行動が実を結ぶ日', zh: '迅速行动获益的一天', fr: "Aller vite rapporte", de: "Schnelles Handeln bringt Gewinn", ru: "Быстрота приносит прибыль", hi: "तेज़ी फ़ायदा देती है"},
    goat: { ko: '섬세한 배려가 복으로 돌아오는 날', en: 'Small kindness returns to you', es: 'La atención amable vuelve como fortuna', ja: '細やかな気配りが福で返る日', zh: '细腻体贴化为福气的一天', fr: "Une petite gentillesse vous revient", de: "Kleine Freundlichkeit kehrt zu dir zurück", ru: "Маленькая доброта возвращается к тебе", hi: "छोटी शुभता लौटकर आती है"},
    monkey: { ko: '재치 있는 아이디어가 통하는 날', en: 'Clever ideas land well', es: 'Las ideas ingeniosas funcionan', ja: 'ひらめきが通じる日', zh: '机智点子行得通的一天', fr: "Les idées astucieuses portent", de: "Kluge Ideen kommen an", ru: "Умные идеи доходят", hi: "चतुर विचार काम करते हैं"},
    rooster: { ko: '정확한 마무리가 실력을 보여 주는 날', en: 'A clean finish shows mastery', es: 'El buen cierre demuestra tu valía', ja: '正確な締めくくりが実力を示す日', zh: '精准收尾展现实力的一天', fr: "Une fin propre montre la maîtrise", de: "Ein sauberer Abschluss zeigt Meisterschaft", ru: "Чистое завершение показывает мастерство", hi: "सफ़ाई से पूरा किया काम हुनर दिखाता है"},
    dog: { ko: '진심이 그대로 전해지는 날', en: 'Sincerity comes through clearly', es: 'La sinceridad llega tal cual', ja: '真心がそのまま伝わる日', zh: '真心如实传达的一天', fr: "La sincérité passe clairement", de: "Aufrichtigkeit kommt klar an", ru: "Искренность доходит ясно", hi: "सच्चाई साफ़-साफ़ पहुँचती है"},
    pig: { ko: '넉넉한 마음이 좋은 인연을 부르는 날', en: 'A generous heart draws good ties', es: 'Un corazón generoso atrae buenas relaciones', ja: 'ゆとりのある心が良縁を呼ぶ日', zh: '宽厚之心招来良缘的一天', fr: "Un cœur généreux attire de bons liens", de: "Ein großzügiges Herz zieht gute Bindungen an", ru: "Щедрое сердце притягивает добрые связи", hi: "उदार मन अच्छे रिश्ते खींचता है"}
  };

  // v3: 점 봐 주는 사람이 콕 짚어 주는 말투의 운세 풀 (날짜+별자리/띠 시드로 매일 다르게 선택)
  // 총운 · 금전운 · 애정운 · 건강운 각 12개 × 5개 언어 — Android FortuneEngine.kt 와 같은 내용·같은 순서
  // v3: 점 봐 주는 사람이 콕 짚어 주는 말투의 운세 풀 (날짜+별자리/띠 시드로 매일 다르게 선택)
  // 총운 · 금전운 · 애정운 · 건강운 각 12개 × 5개 언어 — Android FortuneEngine.kt 와 같은 내용·같은 순서
  // v3: 점 봐 주는 사람이 콕 짚어 주는 말투의 운세 풀 (날짜+별자리/띠 시드로 매일 다르게 선택)
  // 총운 · 금전운 · 애정운 · 건강운 각 12개 × 5개 언어 — Android FortuneEngine.kt 와 같은 내용·같은 순서
  var LINES = {
    total: [
      { ko: "오늘은 밀어붙일 날이 아닙니다. 먼저 손 내미는 쪽이 이깁니다.", en: "Not a day to push. Whoever reaches out first wins today.", es: "Hoy no es día de empujar. Gana quien da el primer paso.", ja: "押し込む日ではありません。先に手を伸ばした方が勝ちます。", zh: "今天不宜强推，先伸手的人会赢。", fr: "Ce n’est pas un jour pour forcer. Celui qui tend la main le premier gagne.", de: "Heute nicht drängeln. Wer zuerst auf den anderen zugeht, gewinnt.", ru: "Сегодня не напирай. Выигрывает тот, кто первым протянет руку.", hi: "आज धक्का देने का दिन नहीं। जो पहले हाथ बढ़ाता है, वही जीतता है।"},
      { ko: "묵혀 둔 연락 하나가 판을 바꿉니다. 망설이지 말고 보내세요.", en: "Holding back a message? Send it. It turns the day.", es: "Un mensaje guardado lo cambia todo. Envíalo ya.", ja: "ためていた連絡ひとつが流れを変えます。迷わず送ってください。", zh: "一条搁置已久的消息会扭转局面，别再犹豫，发出去。", fr: "Un message retenu ? Envoyez-le. Il change la journée.", de: "Eine Nachricht zurückgehalten? Schick sie. Sie dreht den Tag.", ru: "Задержал сообщение? Отправь. Оно переломит день.", hi: "कोई संदेश रोका है? भेज दो। वही दिन पलटता है।"},
      { ko: "운이 트이는 시각은 오후 세 시. 미뤄 둔 일은 그때 꺼내세요.", en: "Luck opens near 3 p.m. Bring out what you put off then.", es: "La suerte abre a las tres. Saca lo que pospusiste.", ja: "運が開くのは午後三時。先延ばしの用事はその時に出しましょう。", zh: "运势在下午三点打开，拖延的事那时再拿出来。", fr: "La chance s’ouvre vers 15 h. Sortez alors ce que vous remettez à plus tard.", de: "Das Glück öffnet sich gegen 15 Uhr. Hol dann hervor, was du aufgeschoben hast.", ru: "Удача открывается около трёх часов дня. Тогда и достань отложенное.", hi: "क़िस्मत दोपहर करीब तीन बजे खुलती है। टाली हुई बात तब निकालो।"},
      { ko: "오늘은 말보다 눈치가 빠른 사람이 웃습니다. 한 박자 늦추세요.", en: "Watch before you speak today. Hold back one beat.", es: "Hoy gana quien observa, no quien habla. Espera un compás.", ja: "今日は口より察しの速い人が笑います。一拍遅らせて。", zh: "今天赢的是眼快的人，不是嘴快的人，慢半拍。", fr: "Observez avant de parler aujourd’hui. Retardez d’un temps.", de: "Heute erst schauen, dann sprechen. Halte einen Takt inne.", ru: "Сегодня сначала смотри, потом говори. Придержи один такт.", hi: "आज बोलने से पहले देखो। एक घड़ी की देर करो।"},
      { ko: "작은 지출 하나가 큰 기회를 부릅니다. 오늘은 지르지 마세요.", en: "A small splurge scares off a big chance today. Don't spend.", es: "Un gasto pequeño espanta una gran ocasión. Hoy frena.", ja: "小さな出費が大きな機会を逃します。今日は衝動買いしないで。", zh: "一笔小开销会吓跑大机会，今天别冲动。", fr: "Une petite folie fait fuir une grande occasion aujourd’hui. Ne dépensez pas.", de: "Eine kleine Extravaganz verscheucht heute eine große Chance. Gib nichts aus.", ru: "Маленькая трата сегодня отпугнёт большую возможность. Не трать.", hi: "छोटी-सी फ़िज़ूलख़र्ची आज बड़ा मौक़ा भगा देती है। ख़र्च मत करो।"},
      { ko: "당신 편이 하나 늘어납니다. 먼저 다가가면 문이 열립니다.", en: "You gain an ally today. Step up first and the door opens.", es: "Ganas un aliado hoy. Acércate primero y abre la puerta.", ja: "味方が一人増えます。先に近づけば扉が開きます。", zh: "今天会多一个盟友，先走近一步，门就开了。", fr: "Vous gagnez un allié aujourd’hui. Avancez le premier et la porte s’ouvre.", de: "Du gewinnst heute einen Verbündeten. Geh zuerst einen Schritt und die Tür öffnet sich.", ru: "Сегодня ты приобретаешь союзника. Шагни первым — и дверь откроется.", hi: "आज तुम्हें एक साथी मिलता है। पहले क़दम बढ़ाओ, दरवाज़ा खुलेगा।"},
      { ko: "한 번 더 확인하세요. 오늘의 실수는 그 한 번에서 갈립니다.", en: "Check it again. Today's slip hides in one skipped glance.", es: "Revisa otra vez. El error de hoy está en ese vistazo.", ja: "もう一度確認を。今日のミスはその一度で分かれます。", zh: "再确认一次，今天的失误就分在这一眼。", fr: "Vérifiez encore une fois. L’erreur du jour se cache dans un coup d’œil sauté.", de: "Prüfe es noch einmal. Der Fehler des Tages steckt in einem übersprungenen Blick.", ru: "Проверь ещё раз. Ошибка дня прячется в пропущенном взгляде.", hi: "एक बार और जाँच लो। आज की ग़लती एक छोड़ी हुई नज़र में छिपी है।"},
      { ko: "기다리던 답이 옵니다. 전화를 받을 준비를 해 두세요.", en: "The answer you waited for arrives. Keep your phone near.", es: "Llega la respuesta que esperabas. Ten el teléfono a mano.", ja: "待っていた返事が届きます。電話に出られるようにしておいて。", zh: "等的答复会来，把电话准备好接。", fr: "La réponse attendue arrive. Gardez votre téléphone à portée.", de: "Die lang erwartete Antwort kommt. Halte dein Telefon griffbereit.", ru: "Жданный ответ приходит. Держи телефон под рукой.", hi: "जिस जवाब का इंतज़ार था, वह आता है। फ़ोन पास रखो।"},
      { ko: "지금의 막힘은 자리를 탓입니다. 오후에 바깥 공기를 쐬세요.", en: "The block is the seat you're in. Step outside after lunch.", es: "El bloqueo es del lugar. Sal a tomar aire por la tarde.", ja: "行き詰まりは場所のせい。午後に外の空気を吸って。", zh: "卡住不是你的错，是位置。下午出去透透气。", fr: "Le blocage vient de la place que vous occupez. Sortez prendre l’air après le déjeuner.", de: "Der Stillstand liegt an deinem Platz. Geh nach dem Mittagessen an die frische Luft.", ru: "Затор — в месте, где ты сидишь. После обеда выйди подышать.", hi: "रुकावट जगह की है जहाँ तुम बैठे हो। दोपहर के बाद बाहर निकलकर हवा लो।"},
      { ko: "결정을 미루면 흐름이 끊깁니다. 오늘 안에 못 박으세요.", en: "Delay the call and the flow breaks. Settle it today.", es: "Si aplazas la decisión se corta el flujo. Ciérrala hoy.", ja: "決定を先送りすると流れが切れます。今日中に決めて。", zh: "决定一拖，气就断了，今天内敲定。", fr: "Reporter la décision coupe l’élan. Réglez-la aujourd’hui.", de: "Schiebst du die Entscheidung auf, reißt der Faden. Bring sie heute zu Ende.", ru: "Отложишь решение — оборвётся нить. Закрой вопрос сегодня.", hi: "फ़ैसला टाला, तो लय टूट जाएगी। आज ही तय करो।"},
      { ko: "웃는 얼굴이 오늘의 무기입니다. 먼저 인사하면 판이 열립니다.", en: "A smile is your weapon today. Greet first and doors open.", es: "Una sonrisa es tu arma hoy. Saluda primero y se abre.", ja: "笑顔が今日の武器。先に挨拶すれば場が開きます。", zh: "笑容是今天的武器，先打招呼，局面就开。", fr: "Le sourire est votre arme du jour. Saluez d’abord et les portes s’ouvrent.", de: "Ein Lächeln ist heute deine Waffe. Grüße zuerst und Türen öffnen sich.", ru: "Улыбка — твоё оружие сегодня. Поздоровайся первым — и двери откроются.", hi: "आज मुस्कान तुम्हारा हथियार है। पहले नमस्ते करो, दरवाज़े खुलेंगे।"},
      { ko: "운은 준비된 사람에게 미소 짓습니다. 메모 한 줄이 답입니다.", en: "Luck smiles on the prepared. One line of notes is it.", es: "La suerte sonríe al que se prepara. Una nota basta.", ja: "運は備えた人に微笑みます。メモ一行が答えです。", zh: "好运眷顾有准备的人，一行笔记就是答案。", fr: "La chance sourit aux préparés. Une ligne de notes suffit.", de: "Glück lächelt dem Vorbereiteten zu. Eine Zeile Notizen reicht.", ru: "Удача улыбается подготовленным. Достаточно одной строки заметок.", hi: "क़िस्मत तैयार लोगों पर मुस्कुराती है। नोट की एक पंक्ति ही काफ़ी है।"},
    ],
    money: [
      { ko: "지갑 열기 전에 10초만 멈추세요. 오늘은 지키는 게 버는 날입니다.", en: "Count to ten before paying. Today saving beats earning.", es: "Espera 10 segundos antes de pagar. Hoy guardar es ganar.", ja: "財布を開く前に10秒止まって。今日は守るが勝ちです。", zh: "掏钱前先停10秒，今天守住就是赚。", fr: "Comptez jusqu’à dix avant de payer. Aujourd’hui, garder vaut mieux que gagner.", de: "Zähl bis zehn, bevor du zahlst. Heute ist Sparen besser als Verdienen.", ru: "Посчитай до десяти, прежде чем платить. Сегодня сохранить важнее, чем заработать.", hi: "भुगतान से पहले दस तक गिनो। आज बचाना कमाने से बढ़कर है।"},
      { ko: "작은 돈 아끼다 큰 기회 놓칩니다. 제안은 끝까지 들으세요.", en: "Saving pennies costs the big chance. Hear the offer out.", es: "Ahorrar centavos cuesta caro. Escucha la oferta entera.", ja: "小銭を惜しんで大機会を逃します。提案は最後まで聞いて。", zh: "省小钱会丢大机会，把提议听完。", fr: "Économiser des centimes coûte la grande occasion. Écoutez l’offre jusqu’au bout.", de: "Am Kleingeld zu sparen kostet die große Chance. Hör dir das Angebot ganz an.", ru: "Экономия на мелочах стоит большой возможности. Выслушай предложение до конца.", hi: "पाई-पाई बचाने में बड़ा मौक़ा चूकता है। पेशकश पूरी सुनो।"},
      { ko: "들어오는 돈이 있습니다. 말하지 말고 통장부터 확인하세요.", en: "Money is coming in. Say nothing; check your account.", es: "Entra dinero. No lo cuentes; mira primero tu cuenta.", ja: "入ってくるお金があります。黙って通帳を確認して。", zh: "有一笔钱要进来，先别说，查查账户。", fr: "De l’argent rentre. Ne dites rien ; vérifiez d’abord votre compte.", de: "Geld kommt herein. Sag nichts; prüf erst dein Konto.", ru: "Деньги приходят. Ничего не говори; сначала загляни в счёт.", hi: "पैसा आ रहा है। किसी से मत कहो; पहले खाता देखो।"},
      { ko: "충동 결제가 오늘의 복을 깎습니다. 장바구니에서 하룻밤 재우세요.", en: "An impulse buy cuts your luck today. Let the cart sleep.", es: "Una compra impulsiva recorta tu suerte. Deja el carrito.", ja: "衝動買いが今日の運を削ります。カートで一晩寝かせて。", zh: "冲动消费削减今天的福气，放购物车里过一夜。", fr: "Un achat impulsif coupe votre chance aujourd’hui. Laissez passer la nuit au panier.", de: "Ein Spontankauf schmälert heute dein Glück. Lass den Warenkorb über Nacht stehen.", ru: "Импульсная покупка урезает удачу. Оставь корзину на ночь.", hi: "आज बिना सोचे की ख़रीद क़िस्मत घटाती है। कार्ट को रात भर पड़ा रहने दो।"},
      { ko: "오늘은 받을 돈을 챙기는 날입니다. 미뤄 둔 연락을 지금 보내세요.", en: "Today is collection day. Send that overdue message now.", es: "Hoy toca cobrar. Manda ya ese mensaje pendiente.", ja: "今日は受け取るお金を回収する日。先延ばしの連絡を今送って。", zh: "今天是收钱的日子，把拖着的催款消息现在发出去。", fr: "Aujourd’hui, on encaisse. Envoyez tout de suite ce message en retard.", de: "Heute wird kassiert. Schick die überfällige Nachricht jetzt.", ru: "Сегодня день сбора. Отправь просроченное сообщение сейчас.", hi: "आज वसूली का दिन है। अटकी हुई बात अभी भेजो।"},
      { ko: "남이 시키는 투자, 오늘은 흔들립니다. 내 돈은 내가 지키세요.", en: "Someone else's hot tip wobbles today. Guard your money.", es: "La inversión recomendada tiembla hoy. Guarda tu dinero.", ja: "人に勧められた投資は今日ぶれます。自分のお金は自分で守って。", zh: "别人推荐的投资今天会晃，自己的钱自己守。", fr: "Le bon tuyau d’un autre vacille aujourd’hui. Protégez votre argent.", de: "Der heiße Tipp eines anderen wackelt heute. Beschütze dein Geld.", ru: "Чужой горячий совет сегодня шатается. Береги свои деньги.", hi: "किसी और की गर्म टिप आज डगमगाती है। अपना पैसा बचाओ।"},
      { ko: "작은 지출이 인연을 만듭니다. 오늘 쓴 한 잔이 크게 돌아옵니다.", en: "A small spend makes a friend. Today's cup returns bigger.", es: "Un gasto pequeño crea un lazo. Esa copa vuelve con más.", ja: "小さな出費がご縁を作ります。今日の一杯は大きく返ります。", zh: "小花费结善缘，今天的一杯会大大回报。", fr: "Une petite dépense crée un lien. Le verre du jour revient plus grand.", de: "Eine kleine Ausgabe schafft einen Freund. Das heutige Glas kommt größer zurück.", ru: "Небольшая трата заводит друга. Сегодняшний бокал вернётся большим.", hi: "छोटा ख़र्च दोस्त बनाता है। आज का गिलास बड़ा होकर लौटता है।"},
      { ko: "서명 전에 숫자를 두 번 세세요. 한 글자가 돈이 되는 날입니다.", en: "Count twice before signing. One digit is money today.", es: "Cuenta dos veces antes de firmar. Un dígito es dinero hoy.", ja: "署名前に数字を二度数えて。今日は一字がお金になります。", zh: "签字前数字数两遍，今天一个字就是钱。", fr: "Comptez deux fois avant de signer. Un chiffre, c’est de l’argent aujourd’hui.", de: "Zähl zweimal, bevor du unterschreibst. Eine Ziffer ist heute Geld.", ru: "Посчитай дважды перед подписью. Сегодня одна цифра — это деньги.", hi: "हस्ताक्षर से पहले दो बार गिनो। आज एक अंक ही पैसा है।"},
      { ko: "나갈 돈이 더 무서운 날입니다. 큰 결제는 내일로 미루세요.", en: "Outgoing money is the danger today. Big payments wait.", es: "El dinero que sale asusta hoy. Los pagos grandes, mañana.", ja: "出ていくお金が怖い日。大きな支払いは明日に回して。", zh: "今天该怕的是花钱，大额支付推到明天。", fr: "C’est l’argent qui sort qui inquiète aujourd’hui. Les gros paiements attendront.", de: "Heute ist das Geld, das hinausgeht, die Gefahr. Große Zahlungen warten.", ru: "Сегодня опасны уходящие деньги. Крупные платежи подождут.", hi: "आज जाने वाला पैसा डराता है। बड़े भुगतान कल पर टालो।"},
      { ko: "뜻밖의 돈이 들어옵니다. 작은 것에 욕심내지 마세요.", en: "Unexpected money arrives. Don't get greedy over it.", es: "Llega dinero inesperado. No te pierdas por lo pequeño.", ja: "思いがけないお金が入ります。小さいもので欲を出さないで。", zh: "有意外的钱进来，别为小利起贪心。", fr: "Une somme inattendue arrive. N’en devenez pas gourmand.", de: "Unerwartetes Geld kommt herein. Werde nicht gierig.", ru: "Приходят неожиданные деньги. Не жадничай.", hi: "अनचाहा पैसा आता है। उस पर लालच मत करो।"},
      { ko: "오늘은 버는 날이 아니라 모으는 날. 통장을 한 번 들여다보세요.", en: "Not a day to earn but to gather. Check your account once.", es: "Hoy no es para ganar sino para juntar. Mira tu cuenta.", ja: "今日は稼ぐ日ではなく貯める日。通帳を一度のぞいて。", zh: "今天不是赚钱日而是攒钱日，看一眼账户。", fr: "Non pas gagner mais thésauriser aujourd’hui. Jetez un œil à votre compte.", de: "Kein Tag zum Verdienen, sondern zum Sammeln. Sieh dein Konto einmal an.", ru: "Сегодня не зарабатывать, а копить. Загляни в счёт один раз.", hi: "आज कमाने का नहीं, जमा करने का दिन। खाते में एक बार झाँक लो।"},
      { ko: "빌려준 돈은 잊고, 받을 돈은 기억하세요. 오늘 그 연락을 하세요.", en: "Forget what you lent, remember what's owed. Call today.", es: "Olvida lo prestado, recuerda lo que te deben. Llama.", ja: "貸したお金は忘れ、もらうお金は覚えて。今日その連絡を。", zh: "借出去的钱忘掉，该收的钱记住，今天就联系。", fr: "Oubliez ce que vous avez prêté, souvenez-vous de ce qu’on vous doit. Appelez aujourd’hui.", de: "Vergiss, was du verliehen hast, merke, was dir zusteht. Ruf heute an.", ru: "Забудь, что дал в долг, помни, что должны тебе. Позвони сегодня.", hi: "दिया हुआ भूल जाओ, लेना याद रखो। आज वह फ़ोन करो।"},
    ],
    love: [
      { ko: "말 한마디에 상대 마음이 돌아섭니다. 잔소리 대신 칭찬부터 꺼내세요.", en: "One sentence turns their heart. Praise first, not nagging.", es: "Una frase cambia su corazón. Elogio primero, no queja.", ja: "ひと言で相手の心が向きます。小言より褒め言葉から。", zh: "一句话就能让对方回心，先夸别唠叨。", fr: "Une phrase change le cœur de l’autre. Un compliment d’abord, pas des reproches.", de: "Ein Satz stimmt das Herz des anderen um. Erst Lob, kein Nörgeln.", ru: "Одна фраза поворачивает сердце другого. Сначала похвала, не ворчание.", hi: "एक बात सामने वाले का मन मोड़ देती है। पहले तारीफ़, ताना नहीं।"},
      { ko: "생각지 못한 사람이 당신 편을 듭니다. 오늘 저녁은 같이 보내세요.", en: "An unexpected ally backs you. Share tonight with them.", es: "Alguien inesperado te apoya. Hoy comparte la noche.", ja: "思いがけない人が味方になります。今夜は一緒に過ごして。", zh: "意想不到的人会站你这边，今晚一起过。", fr: "Un allié inattendu vous soutient. Partagez la soirée avec lui.", de: "Ein unerwarteter Verbündeter steht dir bei. Verbring den Abend mit ihm.", ru: "Нежданный союзник встаёт на твою сторону. Проведи с ним вечер.", hi: "अनजान साथी तुम्हारे पक्ष में आता है। आज शाम उसके साथ बिताओ।"},
      { ko: "묵혀 둔 오해가 풀립니다. 먼저 말 걸면 관계가 한 단계 깊어집니다.", en: "An old misunderstanding clears. Speak first, grow closer.", es: "Se aclara un viejo malentendido. Da el primer paso.", ja: "ためた誤解が解けます。先に声をかければ関係が深まります。", zh: "积压的误会会解开，先开口，关系更深一层。", fr: "Un vieux malentendu se dissipe. Parlez le premier, rapprochez-vous.", de: "Ein altes Missverständnis klärt sich. Sprich zuerst, kommt euch näher.", ru: "Старое недоразумение рассеивается. Заговори первым — станете ближе.", hi: "पुरानी ग़लतफ़हमी दूर होती है। पहले बात करो, रिश्ता गहरा होगा।"},
      { ko: "가까운 사람에게 한 걸음 더 다가가세요. 그쪽도 기다리고 있습니다.", en: "Step one closer to someone near. They are waiting too.", es: "Acércate un paso a alguien cercano. También te espera.", ja: "身近な人へもう一歩近づいて。相手も待っています。", zh: "向身边的人多走一步，对方也在等。", fr: "Faites un pas de plus vers un proche. L’autre attend aussi.", de: "Geh einen Schritt auf einen Menschen bei dir zu. Er wartet auch.", ru: "Шагни навстречу ближнему. Он тоже ждёт.", hi: "अपने क़रीबी की ओर एक क़दम बढ़ाओ। वह भी इंतज़ार कर रहा है।"},
      { ko: "오늘은 고맙다는 말이 무기입니다. 생각난 얼굴에 바로 보내세요.", en: "A thank-you is your weapon today. Send it right now.", es: "Hoy un «gracias» es tu arma. Mándalo a quien pienses.", ja: "今日は「ありがとう」が武器。浮かんだ人にすぐ送って。", zh: "今天一句谢谢就是武器，想到谁就发给谁。", fr: "Merci est votre arme du jour. Envoyez-le à la personne qui vous vient.", de: "Danke ist heute deine Waffe. Schick es der Person, die dir gerade einfällt.", ru: "Спасибо — твоё оружие сегодня. Отправь тому, о ком подумал.", hi: "आज धन्यवाद तुम्हारा हथियार है। जिसका ख़याल आए, उसे अभी भेजो।"},
      { ko: "새로운 인연이 들어오는 날. 모임에서 한 자리 옮겨 앉아 보세요.", en: "New ties arrive today. Change seats once at the party.", es: "Llegan nuevos vínculos. Cambia de asiento en la reunión.", ja: "新しいご縁が入る日。集まりで一つ席を移ってみて。", zh: "有新缘分进来，聚会时换个座位坐。", fr: "De nouveaux liens arrivent. Changez une fois de place en soirée.", de: "Neue Bindungen kommen heute. Wechsel auf der Feier einmal den Platz.", ru: "Приходят новые связи. На встрече пересядь один раз.", hi: "नए रिश्ते आते हैं। महफ़िल में एक बार जगह बदलकर बैठो।"},
      { ko: "솔직한 한마디가 통합니다. 꾸민 말 대신 마음을 그대로 말하세요.", en: "Honesty lands today. Say your heart plainly.", es: "La sinceridad funciona hoy. Di tu sentir sin adornos.", ja: "正直なひと言が通じます。飾らずそのままの心を。", zh: "实话最有效，别修饰，把心里话直说。", fr: "La sincérité porte aujourd’hui. Dites votre cœur simplement.", de: "Aufrichtigkeit kommt heute an. Sag dein Herz schlicht.", ru: "Искренность сегодня доходит. Скажи о своём чувстве просто.", hi: "आज सच बात करता है। दिल की बात सीधे कहो।"},
      { ko: "오해는 그냥 두지 마세요. 오늘 안에 풀면 내일이 편해집니다.", en: "Settle a misunderstanding today and tomorrow is lighter.", es: "No dejes un malentendido. Acláralo hoy y pesa menos.", ja: "誤解は放っておかないで。今日中に解けば明日が楽です。", zh: "别把误解放着，今天解开，明天轻松。", fr: "Réglez un malentendu aujourd’hui et demain sera plus léger.", de: "Kläre heute ein Missverständnis und morgen ist es leichter.", ru: "Закрой недоразумение сегодня — и завтра будет легче.", hi: "ग़लतफ़हमी आज ही सुलझाओ, कल हल्का लगेगा।"},
      { ko: "기다리던 연락이 옵니다. 먼저 재촉하지 마세요.", en: "The call you're waiting for is coming. Don't rush it.", es: "Llega el mensaje que esperas. No lo apresures.", ja: "待っていた連絡が来ます。先に急かさないで。", zh: "等的联系会来，别先催。", fr: "L’appel que vous attendez arrive. Ne le bousculez pas.", de: "Der Anruf, auf den du wartest, kommt. Hetz ihn nicht.", ru: "Жданный звонок идёт. Не торопи его.", hi: "जिस फ़ोन का इंतज़ार है, वह आ रहा है। जल्दबाज़ी मत करो।"},
      { ko: "함께하는 저녁이 복을 부릅니다. 한 사람만 따로 불러 보세요.", en: "A shared dinner invites luck. Invite one person tonight.", es: "Una cena compartida llama a la suerte. Invita a alguien.", ja: "一緒の夕食が福を呼びます。一人だけ誘ってみて。", zh: "一起吃晚饭招福，单独约一个人。", fr: "Un dîner partagé appelle la chance. Invitez une personne ce soir.", de: "Ein gemeinsames Abendessen lädt das Glück ein. Lade heute eine Person ein.", ru: "Общий ужин зовёт удачу. Позови сегодня одного человека.", hi: "साथ की शाम क़िस्मत बुलाती है। आज एक ही व्यक्ति को बुलाओ।"},
      { ko: "싸움이 났다면 먼저 웃는 쪽이 이깁니다. 한 번만 손 내미세요.", en: "If there's a fight, the first to smile wins. Reach out.", es: "Si hubo pelea, gana quien sonríe primero. Tiende la mano.", ja: "けんかをしたなら先に笑った方が勝ち。一度だけ手を伸ばして。", zh: "吵了架先笑的人赢，先伸一次手。", fr: "S’il y a eu dispute, le premier à sourire gagne. Tendez la main.", de: "Nach einem Streit gewinnt, wer zuerst lächelt. Streck die Hand aus.", ru: "Если вышла ссора — выигрывает тот, кто первым улыбнётся. Протяни руку.", hi: "झगड़ा हुआ हो, तो पहले मुस्कुराने वाला जीतता है। एक बार हाथ बढ़ाओ।"},
      { ko: "당신 마음을 아는 사람이 하나 있습니다. 오늘 그에게 기대세요.", en: "One person truly knows your heart. Lean on them today.", es: "Hay alguien que conoce tu corazón. Apóyate en esa persona.", ja: "あなたの心を知る人が一人います。今日はその人に頼って。", zh: "有一个人懂你的心，今天靠一靠他。", fr: "Une personne connaît vraiment votre cœur. Appuyez-vous sur elle aujourd’hui.", de: "Eine Person kennt dein Herz wirklich. Stütz dich heute auf sie.", ru: "Один человек по-настоящему знает твоё сердце. Сегодня опирайся на него.", hi: "एक व्यक्ति तुम्हारा दिल जानता है। आज उसका सहारा लो।"},
    ],
    health: [
      { ko: "어깨와 눈이 먼저 지칩니다. 일어나 스트레칭해야 밤이 편합니다.", en: "Neck and eyes tire first. Stand and stretch before night.", es: "Cuello y ojos se cansan antes. Estírate y dormirás bien.", ja: "肩と目が先に疲れます。立って伸ばせば夜が楽になります。", zh: "肩和眼最先累，起身拉伸，晚上才舒服。", fr: "La nuque et les yeux fatiguent d’abord. Levez-vous et étirez-vous avant la nuit.", de: "Nacken und Augen ermüden zuerst. Steh auf und dehne dich vor der Nacht.", ru: "Шея и глаза устают первыми. Встань и потянись до ночи.", hi: "गर्दन और आँखें पहले थकती हैं। उठकर खिंचाव करो, रात आराम से कटेगी।"},
      { ko: "잠을 줄이면 운도 줄어듭니다. 오늘은 30분 먼저 누우세요.", en: "Cut sleep and luck shrinks. Go to bed 30 minutes early.", es: "Menos sueño, menos suerte. Duerme media hora antes.", ja: "睡眠を削ると運も削られます。今日は30分早く寝て。", zh: "少睡就少运，今天早30分钟躺下。", fr: "Moins de sommeil, moins de chance. Couchez-vous 30 minutes plus tôt.", de: "Weniger Schlaf, weniger Glück. Geh 30 Minuten früher ins Bett.", ru: "Меньше сна — меньше удачи. Ляг на 30 минут раньше.", hi: "नींद घटी, तो भाग्य भी घटा। आज 30 मिनट पहले सो जाओ।"},
      { ko: "찬 음식보다 따뜻한 물 한 잔. 속이 편해야 하루가 풉니다.", en: "Warm water over cold food. A calm stomach opens the day.", es: "Agua caliente en vez de frío. Calma el estómago y fluye.", ja: "冷たい物より温かいお水を一杯。お腹が楽だと一日が開けます。", zh: "冷食不如一杯温水，胃舒服了一天顺。", fr: "De l’eau chaude plutôt que du froid. Un ventre tranquille ouvre la journée.", de: "Warmes Wasser statt kalter Speisen. Ein ruhiger Magen öffnet den Tag.", ru: "Тёплая вода вместо холодной еды. Спокойный живот открывает день.", hi: "ठंडे खाने से अच्छा गर्म पानी। पेट हल्का, तो दिन खुलता है।"},
      { ko: "고개 숙인 채 오래 앉아 있습니다. 한 시간마다 목을 펴 주세요.", en: "You sit head-down too long. Free your neck every hour.", es: "Demasiado rato mirando abajo. Estira el cuello cada hora.", ja: "うつむいて長く座っています。一時間ごとに首を伸ばして。", zh: "低头坐太久了，每小时抬头伸伸脖。", fr: "Tête baissée trop longtemps. Libérez votre nuque chaque heure.", de: "Zu lange mit gesenktem Kopf gesessen. Lockere jede Stunde den Nacken.", ru: "Ты долго сидишь с опущенной головой. Каждый час разминай шею.", hi: "सिर झुकाकर बहुत देर बैठे हो। हर घंटे गर्दन खोलो।"},
      { ko: "오늘의 컨디션은 목에서 갈립니다. 스트레칭 5분이 약입니다.", en: "Energy starts in your neck today. Stretch five minutes.", es: "Tu energía está en el cuello. Estírate cinco minutos.", ja: "今日の調子は首で決まります。5分のストレッチが薬です。", zh: "今天的状态看脖子，拉伸5分钟就是药。", fr: "L’énergie part de la nuque aujourd’hui. Cinq minutes d’étirements.", de: "Die Energie beginnt heute im Nacken. Fünf Minuten Dehnen.", ru: "Энергия сегодня начинается с шеи. Пять минут растяжки.", hi: "आज सेहत गर्दन से तय होती है। पाँच मिनट का खिंचाव दवा है।"},
      { ko: "커피보다 물이 필요한 날. 두 잔만 더 마셔도 얼굴이 달라집니다.", en: "You need water, not coffee. Two more glasses brighten you.", es: "Necesitas agua, no café. Dos vasos más cambian tu cara.", ja: "コーヒーより水が必要な日。あと二杯で顔色が変わります。", zh: "今天要水不要咖啡，再多两杯脸色就变。", fr: "Il vous faut de l’eau, pas du café. Deux verres de plus éclaircissent le teint.", de: "Du brauchst Wasser, nicht Kaffee. Zwei Gläser mehr machen den Teint frischer.", ru: "Тебе нужна вода, а не кофе. Ещё два стакана освежат лицо.", hi: "आज कॉफ़ी नहीं, पानी चाहिए। दो गिलास और पीने से चेहरा खिलता है।"},
      { ko: "늦은 밤 고민이 몸을 갉아먹습니다. 오늘은 일찍 불을 끄세요.", en: "Late-night worries gnaw at you. Lights out early tonight.", es: "El desvelo te desgasta. Hoy apaga la luz temprano.", ja: "夜更けの悩みは体をむしばみます。今日は早めに明かりを消して。", zh: "深夜的愁啃身体，今天早点关灯。", fr: "Les soucis du soir vous rongent. Éteignez tôt ce soir.", de: "Sorgen der Nacht nagen an dir. Mach heute früh das Licht aus.", ru: "Ночные тревоги гложут тебя. Сегодня погаси свет рано.", hi: "देर रात की फ़िक्र शरीर कुतरती है। आज बत्ती जल्दी बुझाओ।"},
      { ko: "가벼운 산책 한 바퀴가 막힌 머리를 뚫어 줍니다.", en: "One light lap around the block clears a blocked head.", es: "Una vuelta de paseo ligero despeja la mente trabada.", ja: "軽い散歩一周が詰まった頭を開いてくれます。", zh: "轻松散步一圈，疏通卡住的脑袋。", fr: "Un petit tour de quartier débloque une tête bouchée.", de: "Eine leichte Runde um den Block öffnet einen blockierten Kopf.", ru: "Лёгкий круг вокруг дома прочищает забитую голову.", hi: "मोहल्ले का एक हल्का चक्कर जाम दिमाग़ खोलता है।"},
      { ko: "무리한 운동은 금물. 몸이 먼저 신호를 보내면 바로 멈추세요.", en: "No overdoing it today. Stop the moment your body signals.", es: "Nada de excesos hoy. Para en cuanto el cuerpo avise.", ja: "無理な運動は禁物。体が先に合図を出したらすぐ止めて。", zh: "别逞强运动，身体先报警就立刻停。", fr: "Pas d’excès aujourd’hui. Arrêtez dès que le corps signale.", de: "Heute keine Übertreibung. Hör sofort auf, wenn der Körper ein Zeichen gibt.", ru: "Сегодня без перегрузок. Остановись сразу, как тело подаст знак.", hi: "आज ज़ोर मत लगाओ। शरीर पहले इशारा दे, तो तुरंत रुको।"},
      { ko: "식사 시간부터 챙기세요. 거른 밥이 머리를 무겁게 합니다.", en: "Start with meals. A skipped meal makes your head heavy.", es: "Empieza por las comidas. Saltarte una te pesa la cabeza.", ja: "食事の時間から整えて。抜いたごはんが頭を重くします。", zh: "先把饭点顾好，少一顿饭脑袋就沉。", fr: "Commencez par les repas. Un repas sauté alourdit la tête.", de: "Fang bei den Mahlzeiten an. Eine ausgelassene Mahlzeit macht den Kopf schwer.", ru: "Начни с еды. Пропущенный приём утяжеляет голову.", hi: "खाने के वक़्त से शुरू करो। छूटा खाना सिर भारी करता है।"},
      { ko: "허리와 무릎을 조심하세요. 무거운 것 들기 전에 숨을 고르세요.", en: "Mind your lower back and knees. Breathe before lifting.", es: "Cuida espalda y rodillas. Respira antes de levantar peso.", ja: "腰とひざに注意。重い物を持つ前に息を整えて。", zh: "腰和膝盖要当心，搬重物前先缓口气。", fr: "Attention aux lombaires et aux genoux. Respirez avant de soulever.", de: "Achte auf unteren Rücken und Knie. Atme durch, bevor du hebst.", ru: "Береги поясницу и колени. Вдохни перед тем, как поднять.", hi: "कमर और घुटनों का ध्यान रखो। वज़न उठाने से पहले साँस लो।"},
      { ko: "숨을 깊게 들이쉬세요. 오늘의 답은 맑은 머리에서 나옵니다.", en: "Breathe in deep. Today's answer comes from a clear head.", es: "Respira hondo. La respuesta sale de una mente clara.", ja: "深く息を吸って。今日の答えは澄んだ頭から出ます。", zh: "深吸一口气，今天的答案从清醒的头脑里来。", fr: "Inspirez profondément. La réponse du jour vient d’une tête claire.", de: "Tief einatmen. Die Antwort des Tages kommt aus einem klaren Kopf.", ru: "Вдохни глубоко. Ответ дня приходит из ясной головы.", hi: "गहरी साँस लो। आज का जवाब साफ़ दिमाग़ से आता है।"},
    ]
  };

  var COLORS = [
    { hex: '#10b981', name: { ko: '에메랄드', en: 'Emerald', es: 'Esmeralda', ja: 'エメラルド', zh: '翡翠绿', fr: "Émeraude", de: "Smaragd", ru: "Изумруд", hi: "पन्ना"} },
    { hex: '#e8b84b', name: { ko: '골드', en: 'Gold', es: 'Dorado', ja: 'ゴールド', zh: '金色', fr: "Or", de: "Gold", ru: "Золото", hi: "सुनहरा"} },
    { hex: '#3b82f6', name: { ko: '네이비', en: 'Navy', es: 'Azul marino', ja: 'ネイビー', zh: '藏青', fr: "Bleu marine", de: "Marineblau", ru: "Тёмно-синий", hi: "गहरा नीला"} },
    { hex: '#ff7a6b', name: { ko: '코랄', en: 'Coral', es: 'Coral', ja: 'コーラル', zh: '珊瑚色', fr: "Corail", de: "Koralle", ru: "Коралл", hi: "मूँगा"} },
    { hex: '#a78bfa', name: { ko: '라벤더', en: 'Lavender', es: 'Lavanda', ja: 'ラベンダー', zh: '薰衣草紫', fr: "Lavande", de: "Lavendel", ru: "Лаванда", hi: "लैवेंडर"} },
    { hex: '#38bdf8', name: { ko: '스카이', en: 'Sky', es: 'Cielo', ja: 'スカイブルー', zh: '天蓝', fr: "Ciel", de: "Himmelblau", ru: "Небесный", hi: "आकाशी"} },
    { hex: '#6ee7b7', name: { ko: '민트', en: 'Mint', es: 'Menta', ja: 'ミント', zh: '薄荷绿', fr: "Menthe", de: "Minze", ru: "Мята", hi: "पुदीना"} },
    { hex: '#fb7185', name: { ko: '로즈', en: 'Rose', es: 'Rosa', ja: 'ローズ', zh: '玫瑰红', fr: "Rose", de: "Rosé", ru: "Роза", hi: "गुलाबी"} },
    { hex: '#e7d3a7', name: { ko: '샌드', en: 'Sand', es: 'Arena', ja: 'サンド', zh: '沙色', fr: "Sable", de: "Sand", ru: "Песок", hi: "रेत"} },
    { hex: '#84cc16', name: { ko: '올리브', en: 'Olive', es: 'Oliva', ja: 'オリーブ', zh: '橄榄绿', fr: "Olive", de: "Olive", ru: "Олива", hi: "ज़ैतून"} },
    { hex: '#8b5cf6', name: { ko: '퍼플', en: 'Purple', es: 'Púrpura', ja: 'パープル', zh: '紫色', fr: "Violet", de: "Lila", ru: "Фиолетовый", hi: "बैंगनी"} },
    { hex: '#cbd5e1', name: { ko: '실버', en: 'Silver', es: 'Plata', ja: 'シルバー', zh: '银色', fr: "Argent", de: "Silber", ru: "Серебро", hi: "चाँदी"} }
  ];

  var GRADES = [
    { min: 85, cls: 'great', label: { ko: '아주 좋음', en: 'Excellent', es: 'Excelente', ja: '絶好調', zh: '极佳', fr: "Excellent", de: "Ausgezeichnet", ru: "Отлично", hi: "उत्तम"} },
    { min: 70, cls: 'good', label: { ko: '좋음', en: 'Good', es: 'Bueno', ja: '好調', zh: '不错', fr: "Bon", de: "Gut", ru: "Хорошо", hi: "अच्छा"} },
    { min: 55, cls: 'steady', label: { ko: '무난', en: 'Steady', es: 'Estable', ja: 'ふつう', zh: '平稳', fr: "Stable", de: "Stabil", ru: "Ровно", hi: "सधा हुआ"} },
    { min: 0, cls: 'careful', label: { ko: '차분히', en: 'Careful', es: 'Con calma', ja: '慎重に', zh: '从容', fr: "Prudence", de: "Achtsam", ru: "Осторожно", hi: "सावधानी"} }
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

  /** dateKey: 'YYYY-MM-DD' (local date) · salt(선택, v5): 생년월일 — 있으면 개인화 시드 */
  function compute(dateKey, kind, id, salt) {
    var seed = fnv1a(dateKey + '|' + kind + ':' + id + (salt ? '|' + salt : ''));
    var s = seed;
    function next() { s = lcg(s); return s / 4294967296; }
    next(); // warm-up
    var total = Math.floor(55 + next() * 42);       // 55..96
    var money = Math.floor(45 + next() * 55);       // 45..99
    var love = Math.floor(40 + next() * 60);        // 40..99
    var health = Math.floor(50 + next() * 50);      // 50..99
    var luckyNumber = 1 + Math.floor(next() * 45);  // 1..45
    var colorIdx = Math.floor(next() * COLORS.length);
    // v3: 콕 짚어 주는 한 마디 — 총운/금전운/애정운/건강운 각각 따로 뽑는다
    var lineTotalIdx = Math.floor(next() * LINES.total.length);
    var lineMoneyIdx = Math.floor(next() * LINES.money.length);
    var lineLoveIdx = Math.floor(next() * LINES.love.length);
    var lineHealthIdx = Math.floor(next() * LINES.health.length);
    var third = Math.floor(next() * 2) === 0 ? 'love' : 'health'; // 메인 카드 세 번째 줄
    var extraIdx = Math.floor(next() * 1000);
    return {
      date: dateKey, kind: kind, id: id, seed: seed,
      total: total, money: money, love: love, health: health,
      luckyNumber: luckyNumber,
      luckyColorIndex: colorIdx, luckyColor: COLORS[colorIdx],
      lines: {
        total: LINES.total[lineTotalIdx], money: LINES.money[lineMoneyIdx],
        love: LINES.love[lineLoveIdx], health: LINES.health[lineHealthIdx]
      },
      lineIndex: { total: lineTotalIdx, money: lineMoneyIdx, love: lineLoveIdx, health: lineHealthIdx },
      third: third,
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
    LINES: LINES, COLORS: COLORS, GRADES: GRADES,
    fnv1a: fnv1a, lcg: lcg, compute: compute, grade: grade, dateKeyOf: dateKeyOf
  };
});

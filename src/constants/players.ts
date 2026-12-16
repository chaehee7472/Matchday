/** TheSportsDB 팀 번호(PL 2026-27). 선수 사진 목록을 부를 때 써요. */
export const EPL_TEAM_IDS: Readonly<Record<string, string>> = {
  Arsenal: '133604',
  'Aston Villa': '133601',
  Bournemouth: '134301',
  Brentford: '134355',
  'Brighton and Hove Albion': '133619',
  Chelsea: '133610',
  'Coventry City': '133625',
  'Crystal Palace': '133632',
  Everton: '133615',
  Fulham: '133600',
  'Hull City': '133617',
  'Ipswich Town': '133622',
  'Leeds United': '133635',
  Liverpool: '133602',
  'Manchester City': '133613',
  'Manchester United': '133612',
  'Newcastle United': '134777',
  'Nottingham Forest': '133720',
  Sunderland: '133603',
  'Tottenham Hotspur': '133616',
}

/** 자주 보는 선수의 한글 이름. 여기에 없으면 영어 이름 그대로 보여 줘요. */
export const KOREAN_PLAYER_NAMES: Readonly<Record<string, string>> = {
  // 아스널
  'Bukayo Saka': '부카요 사카',
  'Martin Ødegaard': '마르틴 외데고르',
  'Martin Odegaard': '마르틴 외데고르',
  'Declan Rice': '데클런 라이스',
  'William Saliba': '윌리엄 살리바',
  'Gabriel Magalhães': '가브리엘 마갈량이스',
  'Gabriel Martinelli': '가브리엘 마르티넬리',
  'Kai Havertz': '카이 하베르츠',
  'David Raya': '다비드 라야',
  'Viktor Gyökeres': '빅토르 요케레스',
  'Viktor Gyokeres': '빅토르 요케레스',
  'Eberechi Eze': '에베레치 에제',
  'Leandro Trossard': '레안드로 트로사르',
  'Ben White': '벤 화이트',
  'Jurriën Timber': '위리언 팀버르',
  'Martín Zubimendi': '마르틴 수비멘디',
  'Riccardo Calafiori': '리카르도 칼라피오리',
  'Noni Madueke': '노니 마두에케',
  // 맨시티
  'Erling Haaland': '엘링 홀란',
  'Phil Foden': '필 포든',
  'Rodri': '로드리',
  'Bernardo Silva': '베르나르두 실바',
  'Rúben Dias': '후벵 디아스',
  'Josko Gvardiol': '요슈코 그바르디올',
  'Joško Gvardiol': '요슈코 그바르디올',
  'Jérémy Doku': '제레미 도쿠',
  'Omar Marmoush': '오마르 마르무시',
  'Rayan Cherki': '라얀 셰르키',
  'Tijjani Reijnders': '티자니 레인더르스',
  'Gianluigi Donnarumma': '잔루이지 돈나룸마',
  // 리버풀
  'Mohamed Salah': '모하메드 살라',
  'Virgil van Dijk': '버질 반 다이크',
  'Alisson': '알리송',
  'Alisson Becker': '알리송',
  'Alexis Mac Allister': '알렉시스 맥 알리스터',
  'Dominik Szoboszlai': '도미니크 소보슬러이',
  'Ryan Gravenberch': '라이언 흐라벤베르흐',
  'Cody Gakpo': '코디 각포',
  'Florian Wirtz': '플로리안 비르츠',
  'Alexander Isak': '알렉산데르 이사크',
  'Hugo Ekitiké': '위고 에키티케',
  'Hugo Ekitike': '위고 에키티케',
  'Andrew Robertson': '앤드루 로버트슨',
  'Ibrahima Konaté': '이브라히마 코나테',
  'Federico Chiesa': '페데리코 키에사',
  // 첼시
  'Cole Palmer': '콜 파머',
  'Enzo Fernández': '엔소 페르난데스',
  'Moisés Caicedo': '모이세스 카이세도',
  'Reece James': '리스 제임스',
  'Pedro Neto': '페드루 네투',
  'João Pedro': '주앙 페드루',
  'Levi Colwill': '리바이 콜윌',
  'Marc Cucurella': '마르크 쿠쿠레야',
  'Estêvão': '이스테방',
  'Liam Delap': '리엄 델랍',
  'Robert Sánchez': '로베르트 산체스',
  // 맨유
  'Bruno Fernandes': '브루누 페르난드스',
  'Bryan Mbeumo': '브라이언 음뵈모',
  'Matheus Cunha': '마테우스 쿠냐',
  'Benjamin Šeško': '벤야민 셰슈코',
  'Benjamin Sesko': '벤야민 셰슈코',
  'Amad Diallo': '아마드 디알로',
  'Kobbie Mainoo': '코비 마이누',
  'Lisandro Martínez': '리산드로 마르티네스',
  'Harry Maguire': '해리 매과이어',
  'Diogo Dalot': '디오구 달로',
  'Casemiro': '카세미루',
  'Mason Mount': '메이슨 마운트',
  // 토트넘
  'James Maddison': '제임스 매디슨',
  'Dominic Solanke': '도미닉 솔란케',
  'Dejan Kulusevski': '데얀 쿨루세브스키',
  'Cristian Romero': '크리스티안 로메로',
  'Micky van de Ven': '미키 판더펜',
  'Pedro Porro': '페드로 포로',
  'Guglielmo Vicario': '굴리엘모 비카리오',
  'Richarlison': '히샬리송',
  'Brennan Johnson': '브레넌 존슨',
  'Mohammed Kudus': '모하메드 쿠두스',
  'Xavi Simons': '사비 시몬스',
  'Rodrigo Bentancur': '로드리고 벤탄쿠르',
  'Pape Matar Sarr': '파페 마타르 사르',
  'Lucas Bergvall': '루카스 베리발',
  'Archie Gray': '아치 그레이',
  'Destiny Udogie': '데스티니 우도기',
  'Conor Gallagher': '코너 갤러거',
  'Ben Davies': '벤 데이비스',
  'Antonín Kinský': '안토닌 킨스키',
  'Brandon Austin': '브랜던 오스틴',
  'Djed Spence': '제드 스펜스',
  'Mathys Tel': '마티스 텔',
  'Wilson Odobert': '윌송 오도베르',
  'Randal Kolo Muani': '랑달 콜로 무아니',
  // 뉴캐슬
  'Bruno Guimarães': '브루누 기마랑이스',
  'Anthony Gordon': '앤서니 고든',
  'Sandro Tonali': '산드로 토날리',
  'Nick Pope': '닉 포프',
  'Nick Woltemade': '닉 볼테마데',
  'Harvey Barnes': '하비 반스',
  // 애스턴 빌라
  'Ollie Watkins': '올리 왓킨스',
  'Morgan Rogers': '모건 로저스',
  'Emiliano Martínez': '에밀리아노 마르티네스',
  'Youri Tielemans': '유리 틸레망스',
  'John McGinn': '존 맥긴',
  'Boubacar Kamara': '부바카르 카마라',
  // 그 밖의 팀
  'Bryan Gil': '브리안 힐',
  'Jarrod Bowen': '재러드 보언',
  'Antoine Semenyo': '앙투안 세메뇨',
  'Morgan Gibbs-White': '모건 깁스화이트',
  'Chris Wood': '크리스 우드',
  'Elliot Anderson': '엘리엇 앤더슨',
  'Murillo': '무릴루',
  'Kaoru Mitoma': '미토마 가오루',
  'Danny Welbeck': '대니 웰벡',
  'Carlos Baleba': '카를로스 발레바',
  'Jean-Philippe Mateta': '장필리프 마테타',
  'Adam Wharton': '애덤 워턴',
  'Dean Henderson': '딘 헨더슨',
  'Daniel Muñoz': '다니엘 무뇨스',
  'Ismaïla Sarr': '이스마일라 사르',
  'Jordan Pickford': '조던 픽퍼드',
  'Iliman Ndiaye': '일리만 은디아예',
  'Jack Grealish': '잭 그릴리시',
  'James Tarkowski': '제임스 타코우스키',
  'Raúl Jiménez': '라울 히메네스',
  'Alex Iwobi': '알렉스 이워비',
  'Emile Smith Rowe': '에밀 스미스 로우',
  'Kevin Schade': '케빈 샤데',
  'Mikkel Damsgaard': '미켈 담스고르',
  'Igor Thiago': '이고르 치아구',
  'Evanilson': '에바니우송',
  'Marcus Tavernier': '마커스 태버니어',
  'Justin Kluivert': '저스틴 클라위버르트',
  'Granit Xhaka': '그라니트 자카',
  'Enzo Le Fée': '엔조 르페',
  'Wilson Isidor': '윌송 이시도르',
  'Dominic Calvert-Lewin': '도미닉 칼버트르윈',
  'Noah Okafor': '노아 오카포르',
  'Joel Piroe': '조엘 피로',
  'Leif Davis': '레이프 데이비스',
}

const koreanByEnglish = new Map(
  Object.entries(KOREAN_PLAYER_NAMES).map(([english, korean]) => [
    normalizeName(english),
    korean,
  ]),
)

const englishByKorean = new Map(
  Object.entries(KOREAN_PLAYER_NAMES).map(([english, korean]) => [
    korean.replace(/\s/g, ''),
    english.trim(),
  ]),
)

/** 악센트·대소문자를 빼고 비교해요(Ødegaard = odegaard). */
export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/ø/gi, 'o')
    .trim()
    .toLowerCase()
}

export function toKoreanPlayerName(name: string): string {
  return koreanByEnglish.get(normalizeName(name)) ?? name.trim()
}

/** 한글로 적은 이름이면 사진 검색용 영어 이름을 찾아 줘요. */
export function toSearchablePlayerName(name: string): string {
  const trimmed = name.trim()
  return englishByKorean.get(trimmed.replace(/\s/g, '')) ?? trimmed
}

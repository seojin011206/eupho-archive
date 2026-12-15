/*
 * 과제곡 / 자유곡 정보 (챕터 읽기 페이지의 "과제곡과 자유곡" 칸)
 * - title: 원래 제목, sub: 영어 제목, composer: 작곡가
 * - yt: 유튜브 영상 주소의 v= 뒤 11글자 (없으면 영상 없이 링크만 표시)
 * - 곡이 없는 칸은 지우면 그 칸이 사라져요.
 */
window.MUSIC = (function () {
  var PROVENCE = { title: "マーチ「プロヴァンスの風」", sub: "March \"Wind of Provence\"", composer: "田坂直樹", q: "プロヴァンスの風 北宇治高校吹奏楽部" };
  var CRESCENT = { title: "三日月の舞", sub: "Crescent Moon Dance", composer: "松田彬人 (작중 작곡가: 堀川奈美恵)", q: "三日月の舞 北宇治高校吹奏楽部" };
  var LIZ = { title: "リズと青い鳥", sub: "Liz and the Blue Bird", composer: "松田彬人 (작중 작곡가: 卯田百合子)", q: "リズと青い鳥 北宇治高校吹奏楽部", yt: "CyCKPnc8lOo", ytLabel: "「リズと青い鳥」 フル演奏シーン【公式】" };
  var SKYBLUE = { title: "マーチ・スカイブルー・ドリーム", sub: "March Sky Blue Dream", composer: "矢藤学", q: "マーチ・スカイブルー・ドリーム 響け！ユーフォニアム" };
  var SCHERZANDO = { title: "スケルツァンド", sub: "Scherzando", composer: "江原大介", q: "スケルツァンド 北宇治高校吹奏楽部", yt: "mdXx6OqcxOs", ytLabel: "「スケルツァンド」 フル演奏シーン【公式】 · 2027년 3월 31일까지 공개" };
  var HITOTOSE = { title: "一年の詩 ～吹奏楽のための", sub: "Hitotose no Uta", composer: "松田彬人 (작중 작곡가: 戸川ヒデアキ)", q: "一年の詩 吹奏楽のための 北宇治高校吹奏楽部", yt: "EojdOX-qBwM", ytLabel: "「一年の詩 ～吹奏楽のための」 フル演奏シーン【公式】" };
  function v(base, extra) { var o = {}; for (var k in base) o[k] = base[k]; for (var k2 in extra) o[k2] = extra[k2]; return o; }
  return {
    "season-one": {
      set: v(PROVENCE, { yt: "0d6r6vmO_xg", ytLabel: "『響け！ユーフォニアム × JR東海』 公式 콜라보 연주" }),
      free: v(CRESCENT, { yt: "E-EWrxWyw90", ytLabel: "「三日月の舞」 フル演奏シーン【公式】" })
    },
    "season-two": {
      set: v(PROVENCE, { yt: "j3sQJBwbnU0", ytLabel: "プロヴァンスの風 (全国大会銅賞 Ver.) · 공식 음원" }),
      free: v(CRESCENT, { yt: "4ylcX9nBPCU", ytLabel: "三日月の舞 (全国大会銅賞 Ver.) · 공식 음원" })
    },
    "liz-bluebird": { free: LIZ },
    "finale-vow": { set: SKYBLUE, free: LIZ },
    "ensemble-contest": {},
    "season-three": { set: SCHERZANDO, free: HITOTOSE },
    "final-front": { set: SCHERZANDO, free: HITOTOSE },
    "final-back": { set: SCHERZANDO, free: HITOTOSE }
  };
})();

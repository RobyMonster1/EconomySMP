/*
  ECONOMYSMP — ICONIȚE PIXEL
  Desene originale, 12x12 pixeli. În config.js folosești în continuare emoji-ul
  la câmpul icon; dacă există un desen pentru el, apare desenul, altfel emoji-ul.
  Rândurile de 6 caractere sunt oglindite automat pe orizontală.
  Inimile și hrana din HUD sunt desene de 9x9.
*/
(() => {
  const PALETTE = {
    k: "#2a2230", w: "#f9efd8", s: "#b9c4c9", S: "#74838f",
    g: "#e9b23c", G: "#b2761f", y: "#ffe08a",
    t: "#3fa39a", T: "#24686b", a: "#a5e6d9",
    r: "#cf5b42", R: "#8f3532", b: "#9a6540", B: "#62402c",
    p: "#8d6bb8", P: "#54407c", q: "#cdb2ea", n: "#7faa4a",
    h: "#e23b32", H: "#a3211f", m: "#c9824c", M: "#8d5230"
  };
  const A = {
    shield: "kkkkkk ksssss kstttg kstttg kstggg kstttg kstttg kstttg .ksttg ..kstg ...ksg ....kk",
    crown: "...... k....k kk..kg kgk.kg kggkgy kggggy kgrggt kggggg kGGGGG kyyyyy kkkkkk ......",
    gem: "...... ..kkkk .kaaww kaaatt ktttta kTttta .kTtta ..kTta ...kTt ....kT .....k ......",
    bolt: "......kkkk.. .....kyygk.. ....kyygk... ...kyygk.... ..kyyggkkk.. ..kyggggGk.. ..kkkkggGk.. ....kggGk... ...kggGk.... ..kgGkk..... ..kGk....... ..kk........",
    trophy: "..kkkk kkkggy kgkggy kgkggy kkkggy ..kGgg ...kGg ....kg ....kg ...kGg ..kBBB ..kkkk",
    dragon: "k..... kwk... .kwkkk .kkttt .ktttT .ktytt .kttTt ..kttt ..ktkt ..kttt ..kwkw ...kkk",
    bag: "....kk ...kb. ..kkkk .kbbbb .kbBBB kkbbbg kbkbbg kbkkkk kbkbBB kbkbbb .kkbbb ..kkkk",
    pick: "...kkkkk.... ..ksssssk... ...kkkSssk.. ......kbssk. .....kbkkSsk ....kbk..ksk ...kbk...ksk ..kbk....ksk .kbk......k. kbk......... kbk......... .k..........",
    wheat: ".....k ....kg ..k.kg .kgkkg .kggkg ..kgGg .k.kkg kgk.kG kggkkn .kggkn ..kkkn ....kk",
    bricks: "kkkkkkkkkkkk krrrrkrrrrrk krrrRkrrrrRk kRRRRkRRRRRk kkkkkkkkkkkk krrkrrrrrkrk krRkrrrrRkrk kRRkRRRRRkRk kkkkkkkkkkkk krrrrkrrrrrk kRRRRkRRRRRk kkkkkkkkkkkk",
    swords: "kkk... kwsk.. kswsk. .kswsk ..kssw ...kss .k.kss kgkssk .kggk. .kbgk. kbkkgk .k..k.",
    crystal: ".....k ....kq ....kp .k..kp kqk.kp kpkkqp kpPkqp .kpkpP .kpPpP ..kSSS .kSsSS .kkkkk",
    hood: "..kkkk .kPPPP kPPPPP kPrrrr kPkkkk kPwwww kPwkww kPPPPP kPPPPP .kPPPP ..kPPP ...kkk",
    spark: ".....k ....kg ....kg ...kgy .kkgyw kggyww kggyww .kkgyw ...kgy ....kg ....kg .....k",
    pet: "...... .kk... kskk.. ksSkkk ksssss ksssss kskgss ksssww .kswwk ..kwwk ...kww ....kk",
    castle: ".....k .....r ....kk kkk.kS kSkkkS kSSSSS kssssS kskssS kssssk ksssBB kssBBB kkkkkk",
    pagoda: ".....k ....kg ..kkrr .krrrr kRRRRR .kkwww ..kwkw .krrrr kRRRRR .kwwkB .kwwkB .kkkkk",
    temple: ".....k ...kkw .kkwww kwwwgg kkkkkk .kwkkw .kskks .kskks .kwkkw kkkkkk kwwwww kkkkkk",
    banner: "kkkkkk kGGGGG .kpppp .kpppg .kppgg .kpgpg .kpppg .kppgg .kpppp .kppkk .kpk.. .kk...",
    key: "....kkkk.... ...kggggk... ..kgGkkggk.. ..kgk..kgk.. ..kggkkggk.. ...kggGGk... ....kgGk.... ....kgGkk... ....kggggk.. ....kgGkk... ....kggggk.. ....kkkkkk..",
    coin: "...kkk ..kyyy .kyggg kyggGG kygGyy kygGyy kggGyy kggGyy kgggGG .kGggg ..kGGG ...kkk",
    pouch: "..kkkk ..kbbb ...krr ..kbbb .kbbbb kbbbgg kbbggy kbbggy kbbbgg kBbbbb .kBBBB ..kkkk",
    stack: "............ .......kkkk. ......kyyggk ......kkkkkk ......kyyggk .kkkk.kkkkkk kyyggkkyyggk kkkkkkkkkkkk kyyggkkyyggk kkkkkkkkkkkk kyyggkkyyggk kkkkkkkkkkkk",
    gift: "..kk.. .kyyk. ..kyyk kkkkkk kttttg kTTTTg kkkkkk .ktttg .ktttg .ktttg .kTTTG .kkkkk",
    search: "..kkkk...... .kwwwwk..... kwaaaawk.... kwaaaawk.... kwaaaawk.... kwaaaawk.... .kwwwwkk.... ..kkkkbbk... .......kbbk. ........kbbk .........kbk ..........k.",
    cart: "kkk......... kssk........ .kskkkkkkkkk .kskgygygygk .ksgygygygyk ..kgGgGgGgk ..kGgGgGgk. ..kskkkkkk.. ..ksssssssk. ...kkkkkkk.. ..kSk..kSk.. ..kkk..kkk..",
    copy: "kkkkkkkk.... kwwwwwwk.... kwkkkkwk.... kwwwkkkkkkkk kwkkkwwwwwwk kwwwkwkkkkwk kwkkkwwwwwwk kwwwkwkkkkwk kkkkkwwwwwwk ....kwkkkwwk ....kwwwwwwk ....kkkkkkkk",
    heart: ".kkk.kkk. khhhkhhhk khwhhhhhk khhhhhhhk khhhhhhHk .khhhhHk. ..khhHk.. ...kHk... ....k....",
    food: "....kkkk. ...kmmmmk ..kmymmmk ..kmmmmMk ..kmmmmMk .kkMMMMk. kwkkkkk.. kwwk..... .kk......"
  };
  const recolor = (art, map) => art.replace(/[a-zA-Z]/g, c => map[c] || c);
  A.wyrm = recolor(A.dragon, { t: "r", T: "R" });
  A.keySilver = recolor(A.key, { g: "s", G: "S" });

  const EMOJI = {
    "🛡": "shield", "👑": "crown", "💎": "gem", "⚡": "bolt", "🐉": "dragon", "🏆": "trophy",
    "🎒": "bag", "⛏": "pick", "🌾": "wheat", "🧱": "bricks", "⚔": "swords", "🟣": "crystal",
    "🐲": "wyrm", "🥷": "hood", "✨": "spark", "🐺": "pet", "🏰": "castle", "🏯": "pagoda",
    "🏛": "temple", "⚜": "banner", "🗝": "key", "🔑": "keySilver", "🪙": "coin", "💰": "pouch",
    "💸": "stack", "🎁": "gift"
  };

  const draw = name => {
    if (!A[name]) return "";
    let rects = "", size = 12;
    A[name].split(" ").forEach((half, y) => {
      const row = half.length === 6 ? half + [...half].reverse().join("") : half;
      size = row.length;
      for (let x = 0; x < row.length;) {
        let end = x + 1;
        while (end < row.length && row[end] === row[x]) end++;
        if (row[x] !== ".") rects += `<rect x="${x}" y="${y}" width="${end - x}" height="1" fill="${PALETTE[row[x]]}"/>`;
        x = end;
      }
    });
    return `<svg class="px-icon" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
  };

  window.PIXEL_ICONS = {
    draw,
    names: Object.keys(A),
    fromEmoji: emoji => draw(EMOJI[String(emoji).replace(/\uFE0F/g, "")])
  };
  document.querySelectorAll("[data-repeat]").forEach(el => { el.innerHTML = draw(el.dataset.repeat).repeat(10); });
  document.querySelectorAll("[data-pixel]").forEach(el => { el.innerHTML = draw(el.dataset.pixel); });
})();

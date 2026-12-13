/* Orb Bloom (花风湾) — Sunlit Focus-Walk 3D Botanical Flower Field & Bouquet Data Model
 * - 5-row x 15.0u 60-key sunlit flower field (lush blooming plants lead, keyboard recedes)
 * - 5 color-coded flower-bed soils + cream stepping paths + garden pond
 * - 10 sculpted 3D botanical flowers x 2 dew grades + 12 signature bouquet recipes + free custom mixes
 * - 4 curated sunlit flower-field blueprints + free per-key painting + 5 functional garden buildings
 */
window.ORB_COVE_DATA = (function () {
  const KEYBOARD_LAYOUT = [
    // Row 0 (14 keys = 15.0u)
    { id: "GRAVE",  label: "`",   x: 0.00, r: 0, w: 1.00, vk: 50,  code: "Backquote" },
    { id: "1",      label: "1",   x: 1.00, r: 0, w: 1.00, vk: 18,  code: "Digit1" },
    { id: "2",      label: "2",   x: 2.00, r: 0, w: 1.00, vk: 19,  code: "Digit2" },
    { id: "3",      label: "3",   x: 3.00, r: 0, w: 1.00, vk: 20,  code: "Digit3" },
    { id: "4",      label: "4",   x: 4.00, r: 0, w: 1.00, vk: 21,  code: "Digit4" },
    { id: "5",      label: "5",   x: 5.00, r: 0, w: 1.00, vk: 23,  code: "Digit5" },
    { id: "6",      label: "6",   x: 6.00, r: 0, w: 1.00, vk: 22,  code: "Digit6" },
    { id: "7",      label: "7",   x: 7.00, r: 0, w: 1.00, vk: 26,  code: "Digit7" },
    { id: "8",      label: "8",   x: 8.00, r: 0, w: 1.00, vk: 28,  code: "Digit8" },
    { id: "9",      label: "9",   x: 9.00, r: 0, w: 1.00, vk: 25,  code: "Digit9" },
    { id: "0",      label: "0",   x: 10.0, r: 0, w: 1.00, vk: 29,  code: "Digit0" },
    { id: "MINUS",  label: "-",   x: 11.0, r: 0, w: 1.00, vk: 27,  code: "Minus" },
    { id: "EQUAL",  label: "=",   x: 12.0, r: 0, w: 1.00, vk: 24,  code: "Equal" },
    { id: "BKSP",   label: "⌫",   x: 13.0, r: 0, w: 2.00, vk: 51,  code: "Backspace" },

    // Row 1 (14 keys = 15.0u)
    { id: "TAB",    label: "Tab", x: 0.00, r: 1, w: 1.50, vk: 48,  code: "Tab" },
    { id: "Q",      label: "Q",   x: 1.50, r: 1, w: 1.00, vk: 12,  code: "KeyQ" },
    { id: "W",      label: "W",   x: 2.50, r: 1, w: 1.00, vk: 13,  code: "KeyW" },
    { id: "E",      label: "E",   x: 3.50, r: 1, w: 1.00, vk: 14,  code: "KeyE" },
    { id: "R",      label: "R",   x: 4.50, r: 1, w: 1.00, vk: 15,  code: "KeyR" },
    { id: "T",      label: "T",   x: 5.50, r: 1, w: 1.00, vk: 17,  code: "KeyT" },
    { id: "Y",      label: "Y",   x: 6.50, r: 1, w: 1.00, vk: 16,  code: "KeyY" },
    { id: "U",      label: "U",   x: 7.50, r: 1, w: 1.00, vk: 32,  code: "KeyU" },
    { id: "I",      label: "I",   x: 8.50, r: 1, w: 1.00, vk: 34,  code: "KeyI" },
    { id: "O",      label: "O",   x: 9.50, r: 1, w: 1.00, vk: 31,  code: "KeyO" },
    { id: "P",      label: "P",   x: 10.5, r: 1, w: 1.00, vk: 35,  code: "KeyP" },
    { id: "LBR",    label: "[",   x: 11.5, r: 1, w: 1.00, vk: 33,  code: "BracketLeft" },
    { id: "RBR",    label: "]",   x: 12.5, r: 1, w: 1.00, vk: 30,  code: "BracketRight" },
    { id: "BSL",    label: "\\",  x: 13.5, r: 1, w: 1.50, vk: 42,  code: "Backslash" },

    // Row 2 (13 keys = 15.0u)
    { id: "CAPS",   label: "Caps",x: 0.00, r: 2, w: 1.75, vk: 57,  code: "CapsLock" },
    { id: "A",      label: "A",   x: 1.75, r: 2, w: 1.00, vk: 0,   code: "KeyA" },
    { id: "S",      label: "S",   x: 2.75, r: 2, w: 1.00, vk: 1,   code: "KeyS" },
    { id: "D",      label: "D",   x: 3.75, r: 2, w: 1.00, vk: 2,   code: "KeyD" },
    { id: "F",      label: "F",   x: 4.75, r: 2, w: 1.00, vk: 3,   code: "KeyF" },
    { id: "G",      label: "G",   x: 5.75, r: 2, w: 1.00, vk: 5,   code: "KeyG" },
    { id: "H",      label: "H",   x: 6.75, r: 2, w: 1.00, vk: 4,   code: "KeyH" },
    { id: "J",      label: "J",   x: 7.75, r: 2, w: 1.00, vk: 38,  code: "KeyJ" },
    { id: "K",      label: "K",   x: 8.75, r: 2, w: 1.00, vk: 40,  code: "KeyK" },
    { id: "L",      label: "L",   x: 9.75, r: 2, w: 1.00, vk: 37,  code: "KeyL" },
    { id: "SEMI",   label: ";",   x: 10.75,r: 2, w: 1.00, vk: 41,  code: "Semicolon" },
    { id: "QUOT",   label: "'",   x: 11.75,r: 2, w: 1.00, vk: 39,  code: "Quote" },
    { id: "ENTER",  label: "↵",   x: 12.75,r: 2, w: 2.25, vk: 36,  code: "Enter" },

    // Row 3 (12 keys = 15.0u)
    { id: "SHIFT_L",label: "Shift",x: 0.00, r: 3, w: 2.25, vk: 56, code: "ShiftLeft" },
    { id: "Z",      label: "Z",    x: 2.25, r: 3, w: 1.00, vk: 6,  code: "KeyZ" },
    { id: "X",      label: "X",    x: 3.25, r: 3, w: 1.00, vk: 7,  code: "KeyX" },
    { id: "C",      label: "C",    x: 4.25, r: 3, w: 1.00, vk: 8,  code: "KeyC" },
    { id: "V",      label: "V",    x: 5.25, r: 3, w: 1.00, vk: 9,  code: "KeyV" },
    { id: "B",      label: "B",    x: 6.25, r: 3, w: 1.00, vk: 11, code: "KeyB" },
    { id: "N",      label: "N",    x: 7.25, r: 3, w: 1.00, vk: 45, code: "KeyN" },
    { id: "M",      label: "M",    x: 8.25, r: 3, w: 1.00, vk: 46, code: "KeyM" },
    { id: "COMMA",  label: ",",    x: 9.25, r: 3, w: 1.00, vk: 43, code: "Comma" },
    { id: "DOT",    label: ".",    x: 10.25,r: 3, w: 1.00, vk: 47, code: "Period" },
    { id: "SLASH",  label: "/",    x: 11.25,r: 3, w: 1.00, vk: 44, code: "Slash" },
    { id: "SHIFT_R",label: "Shift",x: 12.25,r: 3, w: 2.75, vk: 60, code: "ShiftRight" },

    // Row 4 (7 keys = 15.0u)
    { id: "CTRL_L", label: "Ctrl", x: 0.00, r: 4, w: 1.50, vk: 59, code: "ControlLeft" },
    { id: "OPT_L",  label: "Opt",  x: 1.50, r: 4, w: 1.25, vk: 58, code: "AltLeft" },
    { id: "CMD_L",  label: "Cmd",  x: 2.75, r: 4, w: 1.25, vk: 55, code: "MetaLeft" },
    { id: "SPACE",  label: "Space",x: 4.00, r: 4, w: 7.00, vk: 49, code: "Space" },
    { id: "CMD_R",  label: "Cmd",  x: 11.00,r: 4, w: 1.25, vk: 54, code: "MetaRight" },
    { id: "OPT_R",  label: "Opt",  x: 12.25,r: 4, w: 1.25, vk: 61, code: "AltRight" },
    { id: "CTRL_R", label: "Ctrl", x: 13.50,r: 4, w: 1.50, vk: 62, code: "ControlRight" },
  ];

  // Only map genuine key aliases (ForwardDelete -> BKSP, NumpadEnter -> ENTER); never pollute modifiers with arrow/Esc keys!
  const EXTRA_VK_TO_KEY = {
    117: "BKSP",
    76: "ENTER",
  };
  const EXTRA_CODE_TO_KEY = {
    Delete: "BKSP",
    NumpadEnter: "ENTER",
  };

  const KEY_BY_ID = {};
  const KEY_BY_VK = {};
  const KEY_BY_CODE = {};
  KEYBOARD_LAYOUT.forEach(function (k) {
    k.cx = k.x + k.w * 0.5;
    k.cy = k.r + 0.5;
    KEY_BY_ID[k.id] = k;
    KEY_BY_VK[k.vk] = k;
    KEY_BY_CODE[k.code] = k;
  });

  const NEIGHBORS = {};
  const ROW_KEYS = [[], [], [], [], []];
  KEYBOARD_LAYOUT.forEach(function (a) {
    ROW_KEYS[a.r].push(a.id);
    NEIGHBORS[a.id] = [];
    KEYBOARD_LAYOUT.forEach(function (b) {
      if (a.id === b.id) return;
      const dr = Math.abs(a.r - b.r);
      if (dr > 1) return;
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
      if (overlapX > -0.35) NEIGHBORS[a.id].push(b.id);
    });
  });

  // ── 7 Sunlit Color-Coded Garden Soils (Each Color Grows Its Own Flower Family!) ──
  const SOILS = {
    rose: {
      id: "rose", name: "粉花土", shortName: "粉花土", family: "粉红暖花", colorGroup: "pink",
      swatch: "#e59285", budColor: 0xed8f88,
      morningColor: 0xe2b2a0, goldenColor: 0xe8b094,
      plantable: true, free: true, price: 0,
      desc: "盛开郁金香、芍药与山茶",
    },
    honey: {
      id: "honey", name: "黄花土", shortName: "黄花土", family: "明黄暖橙", colorGroup: "gold",
      swatch: "#efc862", budColor: 0xf5c852,
      morningColor: 0xebdcae, goldenColor: 0xf2d69b,
      plantable: true, free: true, price: 0,
      desc: "盛开洋甘菊、万寿菊与向日葵",
    },
    indigo: {
      id: "indigo", name: "蓝花土", shortName: "蓝花土", family: "蓝紫冷花", colorGroup: "blue",
      swatch: "#8ab3e5", budColor: 0x8bb6ed,
      morningColor: 0xb4cde2, goldenColor: 0xbacbe0,
      plantable: true, free: true, price: 0,
      desc: "盛开无尽夏绣球与薰衣草",
    },
    ivory: {
      id: "ivory", name: "白花土", shortName: "白花土", family: "素白清雅", colorGroup: "white",
      swatch: "#a1c482", budColor: 0xf8f5eb,
      morningColor: 0xa6c586, goldenColor: 0xb4c982,
      plantable: true, free: true, price: 0,
      desc: "盛开白露铃兰与清雅草叶",
    },
    star: {
      id: "star", name: "晨露星花土", shortName: "星花土", family: "晶莹星花", colorGroup: "star",
      swatch: "#7ccde6", budColor: 0xbde8ff,
      morningColor: 0xa2d0de, goldenColor: 0xaecfd8,
      plantable: true, free: false, price: 240, unlockHarvests: 12,
      desc: "滋养晶莹珍稀的晴露星花",
    },
    path: {
      id: "path", name: "石板小路", shortName: "石板路", family: "庭院造景", colorGroup: "none",
      swatch: "#96b47a", budColor: 0x96b47a,
      morningColor: 0x93b66f, goldenColor: 0xa0ba6e,
      plantable: false, free: true, price: 0,
      desc: "青草与奶油石板小路，可自由装饰庭院",
    },
    pond: {
      id: "pond", name: "花园小水池", shortName: "小水池", family: "水景滋养", colorGroup: "none",
      swatch: "#6cb2ce", budColor: 0x94d4f2,
      morningColor: 0x72b4ce, goldenColor: 0x7ab4c6,
      plantable: false, water: true, free: false, price: 160,
      desc: "清澈浮莲小水池，让相邻花田生长加速",
    },
  };

  // ── 10 Sculpted 3D Hero Flowers (Tagged with Real Floristry Roles: line / focal / filler) ──
  const FLOWERS = [
    { id: "tulip",      name: "珊瑚郁金香", soil: "rose",   colorGroup: "pink",  role: "line",   rarity: 1, price: 14, hits: 4, model: "flower_tulip.glb",      sprite: "assets/garden_ui/fl_tulip.png",      hex: "#e68478", note: "暖粉杯状花瓣，阳光下最温柔" },
    { id: "peony",      name: "绯霞芍药",   soil: "rose",   colorGroup: "pink",  role: "focal",  rarity: 2, price: 22, hits: 5, model: "flower_peony.glb",      sprite: "assets/garden_ui/fl_peony.png",      hex: "#ee9fac", note: "层层叠叠的蓬松花瓣，花束主角" },
    { id: "camellia",   name: "京都红山茶", soil: "rose",   colorGroup: "pink",  role: "focal",  rarity: 3, price: 32, hits: 6, model: "flower_camellia.glb",   sprite: "assets/garden_ui/fl_camellia.png",   hex: "#d45b5c", note: "深绿油润叶丛里绽放的一抹朱红" },

    { id: "chamomile",  name: "小洋甘菊",   soil: "honey",  colorGroup: "gold",  role: "filler", rarity: 1, price: 14, hits: 4, model: "flower_chamomile.glb",  sprite: "assets/garden_ui/fl_chamomile.png",  hex: "#f4d16c", note: "细碎白瓣与暖金花心，最百搭的配花" },
    { id: "marigold",   name: "杏金万寿菊", soil: "honey",  colorGroup: "gold",  role: "filler", rarity: 2, price: 20, hits: 5, model: "flower_marigold.glb",   sprite: "assets/garden_ui/fl_marigold.png",   hex: "#f2a73b", note: "毛茸茸的暖橘花球，把太阳收进花田" },
    { id: "sunflower",  name: "晴空向日葵", soil: "honey",  colorGroup: "gold",  role: "focal",  rarity: 3, price: 30, hits: 6, model: "flower_sunflower.glb",  sprite: "assets/garden_ui/fl_sunflower.png",  hex: "#e8b93a", note: "挺拔耀眼的明黄花盘，朝你敲键的方向偏头" },

    { id: "hydrangea",  name: "无尽夏绣球", soil: "indigo", colorGroup: "blue",  role: "focal",  rarity: 2, price: 24, hits: 5, model: "flower_hydrangea.glb",  sprite: "assets/garden_ui/fl_hydrangea.png",  hex: "#7fb4e8", note: "莫奈花田的灵魂，晴空下泛着天青雾蓝" },
    { id: "lavender",   name: "微风薰衣草", soil: "indigo", colorGroup: "blue",  role: "line",   rarity: 1, price: 16, hits: 4, model: "flower_lavender.glb",   sprite: "assets/garden_ui/fl_lavender.png",   hex: "#9380d1", note: "随风轻晃的紫穗，自带田园松弛感" },

    { id: "lily",       name: "白露铃兰",   soil: "ivory",  colorGroup: "white", role: "line",   rarity: 2, price: 22, hits: 5, model: "flower_lily.glb",       sprite: "assets/garden_ui/fl_lily.png",       hex: "#f2efe6", note: "垂挂着一串珍珠小白铃，清雅耐看" },

    { id: "moonflower", name: "晴露星花",   soil: "star",   colorGroup: "star",  role: "filler", rarity: 4, price: 46, hits: 6, model: "flower_moonflower.glb", sprite: "assets/garden_ui/fl_moonflower.png", hex: "#9cd8ff", note: "晨露花土里绽放的晶莹星芒花，自带清透珠光" },
  ];

  const FLOWER_BY_ID = {};
  const FLOWERS_BY_SOIL = {};
  FLOWERS.forEach(function (f) {
    FLOWER_BY_ID[f.id] = f;
    if (!FLOWERS_BY_SOIL[f.soil]) FLOWERS_BY_SOIL[f.soil] = [];
    FLOWERS_BY_SOIL[f.soil].push(f);
  });

  // ── 4 Bouquet Wrapping Styles (Layered Back + Flowers + Front Collar!) ──
  const WRAPS = [
    { id: "kraft", name: "温润牛皮纸", shortName: "牛皮纸", price: 0,   bonus: 1.00, swatch: "#cfa87c", back: "assets/garden_ui/wrap_kraft_back.png", front: "assets/garden_ui/wrap_kraft_front.png", desc: "复古手扎感，百搭日常花束" },
    { id: "linen", name: "雾蓝亚麻布", shortName: "蓝亚麻", price: 140, bonus: 1.15, swatch: "#8aa4be", back: "assets/garden_ui/wrap_linen_back.png", front: "assets/garden_ui/wrap_linen_front.png", desc: "配蓝紫与素白花系，花束 +15% 售价" },
    { id: "silk",  name: "樱粉绸缎纸", shortName: "樱绸纸", price: 240, bonus: 1.25, swatch: "#e7b9be", back: "assets/garden_ui/wrap_silk_back.png",  front: "assets/garden_ui/wrap_silk_front.png",  desc: "温柔暖粉绸带，花束 +25% 售价" },
    { id: "vase",  name: "清透玻璃瓶", shortName: "玻璃瓶", price: 420, bonus: 1.40, swatch: "#a8d2e6", back: "assets/garden_ui/wrap_vase_back.png",  front: "assets/garden_ui/wrap_vase_front.png",  desc: "桌面插花器皿，花束 +40% 售价" },
  ];
  const WRAP_BY_ID = {};
  WRAPS.forEach(function (w) { WRAP_BY_ID[w.id] = w; });

  // ── 12 Signature Bouquet Recipes (+ Any 3-5 flowers forms a valid Custom Bouquet!) ──
  const BOUQUET_RECIPES = [
    {
      id: "sky_breeze", name: "晴空蓝雾", mult: 2.3,
      hint: "绣球 + 薰衣草 + 铃兰",
      needs: ["hydrangea", "lavender", "lily"],
      match: function (ids) { return ids.includes("hydrangea") && ids.includes("lavender") && ids.includes("lily"); },
    },
    {
      id: "morning_market", name: "晨光花市", mult: 2.2,
      hint: "郁金香 + 洋甘菊 + 向日葵",
      needs: ["tulip", "chamomile", "sunflower"],
      match: function (ids) { return ids.includes("tulip") && ids.includes("chamomile") && ids.includes("sunflower"); },
    },
    {
      id: "hokkaido_rainbow", name: "北海道花海", mult: 2.5,
      hint: "粉 + 黄 + 蓝 + 白 四色系",
      match: function (ids) {
        const gs = new Set(ids.map(function (id) { return FLOWER_BY_ID[id] ? FLOWER_BY_ID[id].colorGroup : ""; }));
        return gs.has("pink") && gs.has("gold") && gs.has("blue") && gs.has("white");
      },
    },
    {
      id: "dew_starlight", name: "晨露星光", mult: 2.7,
      hint: "星花 + 薰衣草 + 绣球",
      needs: ["moonflower", "lavender", "hydrangea"],
      match: function (ids) { return ids.includes("moonflower") && ids.includes("lavender") && ids.includes("hydrangea"); },
    },
    {
      id: "monet_meadow", name: "莫奈花田", mult: 2.25,
      hint: "绣球 + 芍药 + 铃兰",
      needs: ["hydrangea", "peony", "lily"],
      match: function (ids) { return ids.includes("hydrangea") && ids.includes("peony") && ids.includes("lily"); },
    },
    {
      id: "french_rose", name: "法式绯霞", mult: 2.15,
      hint: "郁金香 + 芍药 + 红山茶",
      needs: ["tulip", "peony", "camellia"],
      match: function (ids) { return ids.includes("tulip") && ids.includes("peony") && ids.includes("camellia"); },
    },
    {
      id: "sunny_noon", name: "向阳午后", mult: 2.1,
      hint: "向日葵 + 万寿菊 + 洋甘菊",
      needs: ["sunflower", "marigold", "chamomile"],
      match: function (ids) { return ids.includes("sunflower") && ids.includes("marigold") && ids.includes("chamomile"); },
    },
    {
      id: "kyoto_rain", name: "京都雨后", mult: 2.05,
      hint: "铃兰 + 红山茶 + 洋甘菊",
      needs: ["lily", "camellia", "chamomile"],
      match: function (ids) { return ids.includes("lily") && ids.includes("camellia") && ids.includes("chamomile"); },
    },
    {
      id: "full_garden", name: "满园春信", mult: 2.4,
      hint: "任意 5 种不同鲜花",
      match: function (ids) { return new Set(ids).size >= 5; },
    },
    {
      id: "provence_breeze", name: "普罗旺斯微风", mult: 1.95,
      hint: "3 枝以上薰衣草",
      needs: ["lavender", "lavender", "lavender"],
      match: function (ids) { return ids.filter(function (x) { return x === "lavender"; }).length >= 3; },
    },
    {
      id: "pure_poem", name: "素白诗笺", mult: 2.0,
      hint: "全由铃兰与洋甘菊组成",
      needs: ["lily", "chamomile", "lily"],
      match: function (ids) { return ids.length >= 3 && ids.every(function (x) { return x === "lily" || x === "chamomile"; }); },
    },
    {
      id: "peach_tea", name: "初夏蜜桃茶", mult: 2.0,
      hint: "芍药 + 万寿菊 + 洋甘菊",
      needs: ["peony", "marigold", "chamomile"],
      match: function (ids) { return ids.includes("peony") && ids.includes("marigold") && ids.includes("chamomile"); },
    },
  ];

  function evaluateBouquet(stems, wrapId) {
    if (!stems || stems.length < 3) return null;
    const ids = stems.map(function (s) { return s.flowerId; });
    const wrap = WRAP_BY_ID[wrapId] || WRAPS[0];
    let recipe = null;
    for (let i = 0; i < BOUQUET_RECIPES.length; i++) {
      if (BOUQUET_RECIPES[i].match(ids)) { recipe = BOUQUET_RECIPES[i]; break; }
    }
    const baseSum = stems.reduce(function (acc, s) {
      const fl = FLOWER_BY_ID[s.flowerId];
      if (!fl) return acc;
      return acc + fl.price * (s.dew ? 2.1 : 1.0);
    }, 0);
    const mult = recipe ? recipe.mult : (1.42 + Math.min(0.28, (new Set(ids).size - 1) * 0.08));
    const total = Math.round(baseSum * mult * wrap.bonus);
    let title = recipe ? recipe.name : null;
    if (!title) {
      const gs = Array.from(new Set(ids.map(function (id) { return FLOWER_BY_ID[id] ? FLOWER_BY_ID[id].colorGroup : ""; })));
      if (gs.length === 1) {
        const solo = { pink: "暖粉单色花束", gold: "晴金单色花束", blue: "雾蓝单色花束", white: "素白单色花束", star: "晨露星花束" };
        title = solo[gs[0]] || "田园手扎花束";
      } else if (gs.includes("blue") && gs.includes("pink")) {
        title = "蓝粉莫奈花束";
      } else if (gs.includes("gold") && gs.includes("pink")) {
        title = "暖阳甜桃花束";
      } else if (gs.includes("blue") && gs.includes("white")) {
        title = "晴雾清雅花束";
      } else {
        title = "随心拼色花束";
      }
    }
    return {
      recipeId: recipe ? recipe.id : null,
      isRecipe: !!recipe,
      name: title,
      mult: mult,
      wrapId: wrap.id,
      price: total,
      hasDew: stems.some(function (s) { return s.dew; }),
    };
  }

  // ── 5 Functional 3D Garden Buildings (Placed on Any Stone-Path Tile!) ──
  const BUILDINGS = [
    { id: "lantern",    name: "庭院石灯笼", price: 160, max: 4, model: "prop_stone_lantern.glb", sprite: "assets/garden_ui/bldg_lantern.png",    desc: "照料周边 8 格花田，生长速度 +30%" },
    { id: "sprinkler",  name: "铜制洒水器", price: 240, max: 3, model: "prop_sprinkler.glb",     sprite: "assets/garden_ui/bldg_sprinkler.png",  desc: "每 4 秒自动给周边冷门键位浇水催花" },
    { id: "beehive",    name: "杉木蜂蜜箱", price: 280, max: 3, model: "prop_beehive.glb",       sprite: "assets/garden_ui/bldg_beehive.png",    desc: "周边花田收获时 35% 概率额外多采 1 枝" },
    { id: "greenhouse", name: "迷你玻璃花房", price: 340, max: 2, model: "prop_greenhouse.glb",    sprite: "assets/garden_ui/bldg_greenhouse.png", desc: "周边 8 格开出晨露稀有花概率翻倍" },
    { id: "arch",       name: "爬藤花架拱门", price: 380, max: 2, model: "prop_flower_arch.glb",   sprite: "assets/garden_ui/bldg_arch.png",       desc: "整座花田售出花束价格 +15%" },
  ];
  const BLDG_BY_ID = {};
  BUILDINGS.forEach(function (b) { BLDG_BY_ID[b.id] = b; });

  // ── 4 Curated Sunlit Flower-Field Blueprints (Wall-to-Wall Lush Blooms, Zero Rigid Keyboard Frame!) ──
  function buildPreset(fn) {
    const map = {};
    KEYBOARD_LAYOUT.forEach(function (k) {
      if (k.id === "SPACE") { map[k.id] = "path"; return; }
      map[k.id] = fn(k);
    });
    return map;
  }

  const GARDEN_PRESETS = [
    {
      id: "monet",
      name: "莫奈花田",
      desc: "左片珊瑚郁金香与芍药、中片明黄洋甘菊与向日葵、右片蓝紫绣球与薰衣草",
      soils: buildPreset(function (k) {
        if (k.id === "GRAVE" || k.id === "BKSP") return "path";
        // Flowing painterly diagonal color waves across the whole field!
        const wave = k.cx + k.r * 0.72;
        if (k.r === 4) return k.cx < 4.0 ? "rose" : "indigo";
        if (wave < 5.6) return "rose";
        if (wave < 9.4) return "honey";
        if (wave < 13.4) return "indigo";
        return "ivory";
      }),
    },
    {
      id: "hokkaido",
      name: "北海道花海",
      desc: "像富良野花丘一样，四条色彩明快的彩虹花带横贯整片草坡",
      soils: buildPreset(function (k) {
        if (k.r === 0) return "ivory";
        if (k.r === 1) return "rose";
        if (k.r === 2) return "honey";
        if (k.r === 3) return "indigo";
        return k.cx < 4.0 ? "honey" : "rose";
      }),
    },
    {
      id: "sunrise",
      name: "向阳花田",
      desc: "满眼晴空向日葵、万寿菊与暖粉郁金香的南法阳光花坡",
      soils: buildPreset(function (k) {
        if (k.id === "GRAVE") return "path";
        if (k.cx < 4.8) return "rose";
        if (k.cx < 11.2) return "honey";
        return k.r <= 1 ? "ivory" : "indigo";
      }),
    },
    {
      id: "kyoto",
      name: "清雅白花园",
      desc: "大片素白铃兰与奶油石板小径，斜斜点缀几丛红山茶与无尽夏绣球",
      soils: buildPreset(function (k) {
        if (["GRAVE","BKSP","T","G","B","O","L","DOT"].includes(k.id)) return "path";
        if (["Q","W","E","R","A","S","D","F"].includes(k.id)) return "rose";
        if (["I","P","J","K","N","M","COMMA"].includes(k.id)) return "indigo";
        if (["4","5","6","7"].includes(k.id)) return "honey";
        return "ivory";
      }),
    },
  ];

  function hashKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function pickFlowerForKey(keyId, soilId, salt) {
    const list = FLOWERS_BY_SOIL[soilId];
    if (!list || !list.length) return null;
    const idx = hashKey(keyId + ":" + soilId + ":" + (salt || 0)) % list.length;
    return list[idx];
  }

  const STARTER_SOILS = GARDEN_PRESETS[0].soils;

  function shortFlowerName(fl) {
    if (!fl) return "";
    return fl.name.replace(/^(珊瑚|绯霞|京都|小|杏金|晴空|无尽夏|微风|白露|晴露)/, "");
  }

  const ORB_HATS = [
    { id: "none",   name: "原版 ORB", price: 0,   desc: "经典无帽极简造型" },
    { id: "fisher", name: "园艺草帽", price: 90,  desc: "阳光花田标配遮阳草帽" },
    { id: "crown",  name: "花神金冠", price: 320, desc: "花艺大师专属小金冠" },
  ];

  return {
    KEYBOARD_LAYOUT: KEYBOARD_LAYOUT,
    EXTRA_VK_TO_KEY: EXTRA_VK_TO_KEY,
    EXTRA_CODE_TO_KEY: EXTRA_CODE_TO_KEY,
    KEY_BY_ID: KEY_BY_ID,
    KEY_BY_VK: KEY_BY_VK,
    KEY_BY_CODE: KEY_BY_CODE,
    NEIGHBORS: NEIGHBORS,
    ROW_KEYS: ROW_KEYS,
    SOILS: SOILS,
    SOIL_ORDER: ["rose", "honey", "indigo", "ivory", "star", "path", "pond"],
    FLOWERS: FLOWERS,
    FLOWER_BY_ID: FLOWER_BY_ID,
    FLOWERS_BY_SOIL: FLOWERS_BY_SOIL,
    WRAPS: WRAPS,
    WRAP_BY_ID: WRAP_BY_ID,
    BOUQUET_RECIPES: BOUQUET_RECIPES,
    evaluateBouquet: evaluateBouquet,
    shortFlowerName: shortFlowerName,
    BUILDINGS: BUILDINGS,
    BLDG_BY_ID: BLDG_BY_ID,
    GARDEN_PRESETS: GARDEN_PRESETS,
    STARTER_SOILS: STARTER_SOILS,
    pickFlowerForKey: pickFlowerForKey,
    ORB_HATS: ORB_HATS,
  };
})();

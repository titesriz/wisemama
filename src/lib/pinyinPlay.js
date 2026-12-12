/**
 * « Pinyin musical » (Jeux): the Hanyu Pinyin chart as tiles. Each tile
 * sounds (a note, then its voice); an initial + a final combine into a
 * syllable (y + i = yi), which opens its flash card. Pure data and
 * functions, tested with `node --test`; the screen is PinyinPlayPage.jsx.
 *
 * A tile's voice is a character read with its sound (b is read « bo »,
 * as taught to children). A syllable's card is a common character with
 * that sound and its meaning.
 */

// The chart's initials and finals, in the chart's order (Anna's poster,
// 2026-12-12; its « whole syllables » are left out, at her request).
export const INITIALS = [
  ['b', '玻'], ['p', '坡'], ['m', '摸'], ['f', '佛'], ['d', '得'], ['t', '特'], ['n', '讷'], ['l', '勒'], ['g', '哥'],
  ['k', '科'], ['h', '喝'], ['j', '鸡'], ['q', '七'], ['x', '西'], ['zh', '知'], ['ch', '吃'], ['sh', '诗'], ['r', '日'],
  ['z', '资'], ['c', '刺'], ['s', '思'], ['y', '衣'], ['w', '乌'],
].map(([text, voice]) => ({ text, voice }));

export const FINALS = [
  ['a', '啊'], ['o', '喔'], ['e', '鹅'], ['i', '衣'], ['u', '乌'], ['ü', '鱼'],
  ['ai', '爱'], ['ei', '诶'], ['ui', '威'], ['ao', '熬'], ['ou', '欧'], ['iu', '优'], ['ie', '耶'], ['üe', '约'], ['er', '儿'],
  ['an', '安'], ['en', '恩'], ['in', '音'], ['un', '温'], ['ün', '云'],
  ['ang', '昂'], ['eng', '鞥'], ['ing', '英'], ['ong', '翁'],
].map(([text, voice]) => ({ text, voice }));

// syllable -> [character, meaning]: one common character per syllable.
const CARDS_SOURCE = `
ba 八 huit|bo 波 vague|bi 笔 stylo|bu 不 non|bai 白 blanc|bei 北 nord|bao 包 sac|ban 半 moitié|ben 本 cahier|bin 宾 invité|bang 帮 aider|beng 蹦 sauter|bing 冰 glace|bie 别 ne pas
pa 怕 avoir peur|po 婆 grand-mère|pi 皮 peau|pu 扑 se jeter|pai 拍 taper|pei 陪 accompagner|pao 跑 courir|pan 盘 assiette|pen 盆 bassine|pin 拼 assembler|pang 胖 gros|peng 朋 ami|ping 平 plat|pie 撇 trait vers la gauche
ma 妈 maman|mo 摸 toucher|me 么 (petit mot)|mi 米 riz|mu 木 bois|mai 买 acheter|mei 美 beau|mao 猫 chat|mou 某 un certain|miu 谬 erreur|mie 灭 éteindre|man 慢 lent|men 门 porte|min 民 peuple|mang 忙 occupé|meng 梦 rêve|ming 明 clair
fa 发 envoyer|fo 佛 Bouddha|fu 父 père|fei 飞 voler|fou 否 non|fan 饭 repas|fen 分 minute|fang 方 carré|feng 风 vent
da 大 grand|de 的 (petit mot)|di 弟 petit frère|du 读 lire|dai 带 apporter|dei 得 devoir|dui 对 juste|dao 刀 couteau|dou 豆 haricot|diu 丢 perdre|die 爹 papa|dan 蛋 œuf|dang 当 être|deng 灯 lampe|ding 顶 sommet|dong 东 est
ta 他 il|te 特 spécial|ti 体 corps|tu 土 terre|tai 太 trop|tui 腿 jambe|tao 桃 pêche|tou 头 tête|tie 铁 fer|tan 谈 parler|tang 糖 sucre|teng 疼 avoir mal|ting 听 écouter|tong 同 pareil
na 拿 prendre|ne 呢 (petit mot)|ni 你 tu|nu 努 faire effort|nü 女 fille|nai 奶 lait|nei 内 dedans|nao 脑 cerveau|niu 牛 vache|nie 捏 pincer|nan 男 garçon|nen 嫩 tendre|nin 您 vous|neng 能 pouvoir|ning 宁 calme|nong 农 paysan
la 拉 tirer|le 乐 joyeux|li 里 dedans|lu 路 route|lü 绿 vert|lai 来 venir|lei 累 fatigué|lao 老 vieux|lou 楼 étage|liu 六 six|lie 列 rangée|lüe 略 un peu|lan 蓝 bleu|lin 林 forêt|lang 狼 loup|leng 冷 froid|ling 零 zéro|long 龙 dragon
ga 嘎 coin-coin|ge 哥 grand frère|gu 古 ancien|gai 该 devoir|gei 给 donner|gui 贵 cher|gao 高 haut|gou 狗 chien|gan 干 sec|gen 跟 avec|gang 刚 à l'instant|geng 更 plus|gong 工 travail
ka 卡 carte|ke 课 leçon|ku 哭 pleurer|kai 开 ouvrir|kui 亏 perdre|kao 考 examen|kou 口 bouche|kan 看 regarder|ken 肯 accepter|kang 康 santé|keng 坑 trou|kong 空 vide
ha 哈 rire|he 喝 boire|hu 虎 tigre|hai 海 mer|hei 黑 noir|hui 会 savoir|hao 好 bien|hou 后 après|han 汉 chinois|hen 很 très|hang 航 naviguer|heng 横 trait horizontal|hong 红 rouge
ji 鸡 poule|ju 句 phrase|jiu 九 neuf|jie 姐 grande sœur|jue 觉 sentir|jin 金 or|jun 军 armée|jing 京 capitale
qi 七 sept|qu 去 aller|qiu 球 balle|qie 切 couper|que 缺 manquer|qin 亲 proche|qun 裙 jupe|qing 请 s'il te plaît
xi 西 ouest|xu 需 avoir besoin|xiu 休 repos|xie 谢 merci|xue 学 étudier|xin 心 cœur|xun 寻 chercher|xing 星 étoile
zha 炸 frire|zhe 这 ceci|zhi 知 savoir|zhu 猪 cochon|zhai 摘 cueillir|zhui 追 poursuivre|zhao 找 chercher|zhou 粥 bouillie|zhan 站 être debout|zhen 真 vrai|zhang 长 grandir|zheng 正 droit|zhong 中 milieu
cha 茶 thé|che 车 voiture|chi 吃 manger|chu 出 sortir|chai 柴 bois à brûler|chui 吹 souffler|chao 吵 bruyant|chou 臭 puer|chan 蝉 cigale|chen 晨 matin|chang 唱 chanter|cheng 城 ville|chong 虫 insecte
sha 沙 sable|she 蛇 serpent|shi 十 dix|shu 书 livre|shai 晒 sécher au soleil|shei 谁 qui|shui 水 eau|shao 少 peu|shou 手 main|shan 山 montagne|shen 身 corps|shang 上 dessus|sheng 生 naître
re 热 chaud|ri 日 soleil|ru 入 entrer|rui 瑞 heureux présage|rao 绕 tourner autour|rou 肉 viande|ran 然 ainsi|ren 人 personne|rang 让 laisser|reng 扔 jeter|rong 容 contenir
za 杂 mélangé|ze 责 devoir|zi 字 caractère|zu 足 pied|zai 在 être à|zei 贼 voleur|zui 嘴 bouche|zao 早 tôt|zou 走 marcher|zan 咱 nous|zen 怎 comment|zang 脏 sale|zeng 增 augmenter|zong 总 toujours
ca 擦 essuyer|ce 册 cahier|ci 次 fois|cu 粗 épais|cai 菜 légume|cui 脆 croustillant|cao 草 herbe|can 餐 repas|cang 藏 cacher|ceng 层 étage|cong 从 depuis
sa 撒 répandre|se 色 couleur|si 四 quatre|su 素 simple|sai 赛 course|sui 岁 an (âge)|sao 扫 balayer|sou 搜 chercher|san 三 trois|sen 森 forêt|sang 桑 mûrier|seng 僧 moine|song 送 offrir
ya 鸭 canard|yo 哟 oh|ye 叶 feuille|yi 一 un|yu 鱼 poisson|yao 要 vouloir|you 有 avoir|yue 月 lune|yan 眼 œil|yin 音 son|yun 云 nuage|yang 羊 mouton|ying 鹰 aigle|yong 用 utiliser
wa 蛙 grenouille|wo 我 je|wu 五 cinq|wai 外 dehors|wei 喂 allô|wan 晚 soir|wen 问 demander|wang 王 roi|weng 翁 vieil homme
`;

export const CARDS = Object.fromEntries(
  CARDS_SOURCE.trim().split(/[|\n]/).map((entry) => {
    const [syllable, hanzi, ...meaning] = entry.trim().split(' ');
    return [syllable, { syllable, hanzi, meaning: meaning.join(' ') }];
  }),
);

/**
 * initial + final -> the syllable as written, or null when the two do not
 * make a syllable. After j, q, x and y the ü loses its dots (j + ü = ju);
 * a final starting with u does not go after them (j + u is not ju).
 */
export function combine(initial, final, more = null) {
  if (!initial || !final) return null;
  const dotsDrop = ['j', 'q', 'x', 'y'].includes(initial);
  if (dotsDrop && final.startsWith('u')) return null;
  if (initial === 'y' && (final === 'ie' || final === 'iu')) return null;
  const written = initial + (dotsDrop ? final.replace('ü', 'u') : final);
  return CARDS[written] || more?.has(written) ? written : null;
}

// A dictionary pinyin as the chart writes it, without tones: "nu:3" -> "nü".
export function soundOf(pinyin) {
  return String(pinyin || '').toLowerCase().replace(/u:/g, 'ü').replace(/[0-9\s]/g, '');
}

const HAN = /^\p{Script=Han}$/u;
// Senses that teach nothing to a child: variants, archaic forms, Suzhou digits.
const NOT_A_MEANING = /^(variante|\(arch|forme ancienne|ancienne forme|ancien nom)|numération Suzhou/i;

function meaningOf(senses) {
  const useful = senses.filter((sense) => !NOT_A_MEANING.test(sense));
  if (!useful.length) return null;
  const first = useful[0].replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || useful[0];
  return first.length > 40 ? `${first.slice(0, 39)}…` : first;
}

/**
 * The whole dictionary as cards by sound (Anna, 2026-12-12): syllable ->
 * [{ hanzi, pinyin (numbered, with its tone), meaning }], one per
 * character, the commonest first (rank, from dictionary.js's toEntries).
 * Only single characters with a meaning; names are left out.
 */
export function soundCards(entries = []) {
  const bySound = new Map();
  [...entries]
    .filter((entry) => HAN.test(entry.simplified || '') && !entry.proper)
    .sort((a, b) => (b.rank || 0) - (a.rank || 0))
    .forEach((entry) => {
      const meaning = meaningOf(entry.senses || []);
      if (!meaning) return;
      const sound = soundOf(entry.pinyin);
      if (!bySound.has(sound)) bySound.set(sound, []);
      const list = bySound.get(sound);
      if (!list.some((card) => card.hanzi === entry.simplified)) {
        list.push({ hanzi: entry.simplified, pinyin: entry.pinyin, meaning });
      }
    });
  return bySound;
}

/**
 * The cards of one syllable: the chart's own card first (a word a child
 * knows), then the dictionary's, without repeating it.
 */
export function cardsFor(syllable, bySound = new Map()) {
  const own = CARDS[syllable];
  const all = bySound.get(syllable) || [];
  const ownPinyin = all.find((card) => card.hanzi === own?.hanzi)?.pinyin || null;
  const more = all.filter((card) => card.hanzi !== own?.hanzi);
  return [...(own ? [{ hanzi: own.hanzi, pinyin: ownPinyin, meaning: own.meaning }] : []), ...more];
}

// Tile notes: a pentatonic scale climbing along each group (do ré mi sol la).
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0];
export function noteFor(index) {
  const octave = Math.floor(index / PENTATONIC.length);
  return PENTATONIC[index % PENTATONIC.length] * 2 ** Math.min(octave, 2);
}

/**
 * The hunt's tokens and medals as 16×16 pixel art (the pocket shows them; hunts name theirs by key in
 * src/content/hunts.ts). One grid per token, '.' is clear, each letter a colour from its palette
 * (`k` is the ink outline on all of them). tokens.test.ts checks every grid is 16×16 with known colours.
 */
import { gridToCanvas } from '../city';

const INK = '#2b2350';

export type TokenArt = { grid: string[]; colors: Record<string, string> };

export const TOKENS = {
  /** a 45: black vinyl, pink label */
  /** a 45, out of its sleeve */
  record: {
    colors: { k: INK, s: '#2ec4b6', l: '#9be3de', d: '#1d1a2a', g: '#5a5478', r: '#ff5d5d', w: '#ffffff' },
    grid: [
      '................',
      'kkkkkkkk........',
      'kllllllkkkkkk...',
      'klssskkddddddkk.',
      'klssskdggddgwdk.',
      'klsskdgddddddwdk',
      'klsskdgdrrrrdgwk',
      'klsskdddrkkrdddk',
      'klsskdddrkkrdddk',
      'klsskdgdrrrrdgdk',
      'klllkdgddddddgdk',
      'kkkkkkdggddggdk.',
      '.....kkddddddkk.',
      '.......kkkkkk...',
      '................',
      '................',
    ],
  },
  /** a brass streetcar token */
  /** a streetcar, pole up to the wire */
  streetcar: {
    colors: { k: INK, r: '#e3434f', c: '#fff0c8', w: '#9be3de', s: '#8a8aa0', y: '#ffe066' },
    grid: [
      'ssssssssssssssss',
      '.........k......',
      '........k.......',
      '.......k........',
      '..kkkkkkkkkkkk..',
      '.krrrrrrrrrrrrk.',
      'kcccccccccccccck',
      'kcwwkwwkwwkwwcck',
      'kcwwkwwkwwkwwcck',
      'kcccccccccccccck',
      'krrrrrrrrrrrrrrk',
      'krryrrrrrrrrryrk',
      'kkkkkkkkkkkkkkkk',
      '..kssk....kssk..',
      '...kk......kk...',
      'ssssssssssssssss',
    ],
  },
  /** a chocolate-dipped Husky cone */
  /** a scoop on a waffle cone, a cherry on top */
  cone: {
    colors: { k: INK, p: '#ff9ec8', h: '#ffd0e4', d: '#e06a9e', r: '#e3434f', n: '#f2c27a', m: '#c98a3c', t: '#3fa34d' },
    grid: [
      '.......kt.......',
      '......krk.......',
      '.....kkrkk......',
      '....kphhppk.....',
      '...kphhpppdk....',
      '..kphppppppdk...',
      '..kpppppppddk...',
      '..kdpdppdpddk...',
      '...kkkkkkkkk....',
      '...knmnmnmnk....',
      '....kmnmnmk.....',
      '....knmnmnk.....',
      '.....kmnmk......',
      '.....knmnk......',
      '......kmk.......',
      '.......k........',
    ],
  },
  /** a paint roller, dripping every colour */
  roller: {
    colors: { k: INK, r: '#ff5d5d', o: '#ff8c42', y: '#ffe066', g: '#3fa34d', t: '#2ec4b6', p: '#8a5cf6', s: '#b8b8c8', w: '#a0522d' },
    grid: [
      '................',
      '.kkkkkkkkkkkk...',
      'krrooyyggttppk..',
      'krrooyyggttppks.',
      '.kkkkkkkkkkkk.s.',
      '..r..y...t....s.',
      '..r..y...t....s.',
      '.....y..sssssss.',
      '........s.......',
      '.......kwk......',
      '.......kwk......',
      '.......kwk......',
      '.......kwk......',
      '.......kwk......',
      '.......kkk......',
      '................',
    ],
  },
  /** a butterfly */
  butterfly: {
    colors: { k: INK, p: '#ff7eb6', o: '#ff8c42', t: '#2ec4b6', y: '#ffe066' },
    grid: [
      '................',
      '..kkk......kkk..',
      '.kppok.kk.kopPk.',
      'kpppoyk..kyoppPk',
      'kpppoyykkyyoPppk',
      'kppooyk..kyooppk',
      '.kpoyk.kk.kyopk.',
      '..kkk..kk..kkk..',
      '..kttk.kk.kttk..',
      '.kttyk.kk.kyttk.',
      '.kttyk.kk.kyttk.',
      '..kttk.kk.kttk..',
      '...kk..kk..kk...',
      '.......kk.......',
      '................',
      '................',
    ].map((r) => r.replace(/P/g, 'p')),
  },
  /** a tiny land-use sign, painted inside the frame */
  /** a baseball, lost in the playfield grass */
  baseball: {
    colors: { k: INK, w: '#ffffff', c: '#e8e2d4', r: '#e3434f', g: '#3fa34d', l: '#7cc46a' },
    grid: [
      '................',
      '.....kkkkkk.....',
      '...kkwwwwwckk...',
      '..kwrwwwwwwrck..',
      '.kwwrwwwwwwrwck.',
      '.kwwwrwwwwrwwck.',
      'kwwwwrwwwwrwwwck',
      'kwwwwrwwwwrwwwck',
      'kwwwwrwwwwrwwcck',
      'kwwwwrwwwwrwwcck',
      '.kwwwrwwwwrwcck.',
      '.kwwrwwwwwwrcck.',
      '..kcrwwwwwwrck..',
      '.lgkkcccccckkgl.',
      'lgglgkkkkkkglggl',
      'gglgglggglgglggg',
    ],
  },
  /** option: West Seattle High's wildcat */
  wildcat: {
    colors: { k: INK, n: '#2b3a6b', l: '#4a5f9e', w: '#ffffff', y: '#ffe066', p: '#ff9ec8' },
    grid: [
      '.kk..........kk.',
      '.knk........knk.',
      '.knnk......knnk.',
      '.knpnkkkkkknpnk.',
      '.knpnnnlnnnnpnk.',
      'knnnnnlwlnnnnnnk',
      'knlnnnnwnnnnnlnk',
      'knnwwknnnnkwwnnk',
      'knnwykwnnwkywnnk',
      'kllnnnnwwnnnnllk',
      'knnlnnwppwnnlnnk',
      '.knnnwwkkwwnnnk.',
      '.knlnwkwwkwnlnk.',
      '..knnwwwwwwnnk..',
      '...kknnnnnnkk...',
      '.....kkkkkk.....',
    ],
  },
  /** option: an acorn from the Heritage red oak at Hiawatha */
  acorn: {
    colors: { k: INK, c: '#8a5a2b', d: '#5e3a1a', l: '#b07a40', n: '#e0a050', y: '#f6c97a', o: '#b8742a', g: '#3fa34d' },
    grid: [
      '........k.......',
      '.......kdk.gg...',
      '.......kdkgggk..',
      '....kkkkkkkkk...',
      '..kkclclclclckk.',
      '.kclclclclclclck',
      '.kdcdcdcdcdcdcdk',
      '.kkkkkkkkkkkkkkk',
      '..knyynnnnnnok..',
      '..kynnnnnnnnok..',
      '..kynnnnnnnook..',
      '...kynnnnnnok...',
      '...knnnnnnook...',
      '....knnnnook....',
      '.....kkook......',
      '.......kk.......',
    ],
  },
  /** option: a red oak leaf (pointed lobes), from the Heritage tree */
  oakleaf: {
    colors: { k: INK, r: '#d9482b', o: '#f08a3a', d: '#a8321e', y: '#ffd166', b: '#7a5230' },
    grid: [
      '.......k........',
      '......krk.......',
      '..k...kok...k...',
      '..kk.krrrk.kk...',
      '...krkroyrkrk...',
      '.k.krrryrrrk.k..',
      '.kkrrorryrorrkk.',
      '..krrrrryrrrrk..',
      'kkrrorryyrrorrkk',
      '.krrrrryrrrrrrk.',
      '..kkrrryrrrdkk..',
      '...krrdyrddk....',
      '....kkdydkk.....',
      '......kbk.......',
      '......kbk.......',
      '.......k........',
    ],
  },
  /** a school pennant (option for the high school / playfield spot) */
  pennant: {
    colors: { k: INK, r: '#e3434f', d: '#a82c38', w: '#ffffff', b: '#7a5230', y: '#ffe066' },
    grid: [
      '.ky.............',
      '.kbkkk..........',
      '.kbrrrkkk.......',
      '.kbrwrrrrkkk....',
      '.kbrwrrwrrrrkk..',
      '.kbrwwrwrrrrddkk',
      '.kbrwwwwrrrdk...',
      '.kbrrwrwrrdk....',
      '.kbrrrrrddk.....',
      '.kbrrrddkk......',
      '.kbrddk.........',
      '.kbkkk..........',
      '.kbk............',
      '.kbk............',
      '.kbk............',
      '.kkk............',
    ],
  },
  /** a brass school bell (option for the high school spot) */
  bell: {
    colors: { k: INK, b: '#e0b040', y: '#fff0a0', o: '#a8741c', w: '#7a5230', d: '#4a3020' },
    grid: [
      '.......kk.......',
      '......kwwk......',
      '......kwwk......',
      '......kwwk......',
      '......kddk......',
      '.....kkkkkk.....',
      '....kybbbbok....',
      '....kybbbbok....',
      '...kybbbbbbok...',
      '...kybbbbbbok...',
      '..kybbbbbbbbok..',
      '..kybbbbbbbbok..',
      '.kkbbbbbbbbbbokk',
      '.kooooooooooook.',
      '..kkkkkkkkkkkk..',
      '.......kok......',
    ],
  },
  /** the key to the City of West Seattle */
  key: {
    colors: { k: INK, b: '#e0b040', y: '#fff0a0', o: '#a8741c', r: '#e3434f' },
    grid: [
      '................',
      '....kkkkk.......',
      '...kyybbok......',
      '..kyokkkbok.....',
      '..kbk...kbk.....',
      '..kbk...kbk.....',
      '..kbok.kobk.....',
      '...kbbbbbk......',
      '....kkbkk.......',
      '.....kbk........',
      '.....kbkkk......',
      '.....kbbbbk.....',
      '.....kbkkk......',
      '.....kbkk.......',
      '.....kbbbk......',
      '.....kkkk.......',
    ],
  },
  /** a brass porthole */
  porthole: {
    colors: { k: INK, b: '#e0b040', o: '#a8741c', u: '#3d7fd9', l: '#9be3de', w: '#ffffff' },
    grid: [
      '................',
      '.....kkkkkk.....',
      '...kkbbbbbbkk...',
      '..kbbkkkkkkbbk..',
      '.kbbkuuuuuukbbk.',
      '.kbkuwwluuuukbk.',
      'kbbkuwluuuuukbbk',
      'kbkuulluuuuuukbk',
      'kbkuuluuuuuuukbk',
      'kbbkuuuuuuuukbbk',
      '.kbkuuuuuuuukok.',
      '.kbbkuuuuuukook.',
      '..kbbkkkkkkook..',
      '...kkooooookk...',
      '.....kkkkkk.....',
      '................',
    ],
  },
  /** a Luna Park ticket with a crescent moon */
  /** a carousel, like Luna Park's */
  carousel: {
    colors: { k: INK, r: '#e3434f', w: '#ffffff', y: '#ffe066', b: '#e0b040', p: '#ff9ec8', t: '#2ec4b6' },
    grid: [
      '.......kk.......',
      '.......ky.......',
      '.......k........',
      '......kkkk......',
      '....kkrwrwkk....',
      '..kkrrwwrrwwkk..',
      '.krrwwrrwwrrwwk.',
      'kkkkkkkkkkkkkkkk',
      '.kykykykykykykk.',
      '..b....b....b...',
      '..b..kkbk...b...',
      '..b.kwwbwk..b...',
      '..bkwwwbwwk.b...',
      '..b.k.kbk.k.b...',
      '.kkkkkkkkkkkkkk.',
      '.kttttttttttttk.',
    ],
  },
  /** the medal for finishing a hunt */
  medal: {
    colors: { k: INK, p: '#ff7eb6', t: '#2ec4b6', g: '#ffc93c', y: '#fff0a0', o: '#c98a14', w: '#ffffff' },
    grid: [
      '..kkkk....kkkk..',
      '..kppk....kttk..',
      '...kppk..kttk...',
      '....kppkkttk....',
      '.....kkkkkk.....',
      '....kyyggggk....',
      '...kyggwggggk...',
      '..kygggwwgggok..',
      '..kgwwwwwwwgok..',
      '..kggwwwwwggok..',
      '..kgggwwwgggok..',
      '..kggwwgwwggok..',
      '...kgwgggwgok...',
      '....kooooook....',
      '.....kkkkkk.....',
      '................',
    ],
  },
} satisfies Record<string, TokenArt>;

export type TokenKey = keyof typeof TOKENS;

const cache = new Map<string, string>();
/** a token as a data URL (drawn once), for an <img> in the pocket */
export function tokenUrl(key: TokenKey): string {
  let url = cache.get(key);
  if (!url) {
    const t = TOKENS[key];
    url = gridToCanvas(t.grid, t.colors).toDataURL();
    cache.set(key, url);
  }
  return url;
}

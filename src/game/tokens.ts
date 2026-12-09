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
  record: {
    colors: { k: INK, d: '#1d1a2a', g: '#4a4466', p: '#ff7eb6', w: '#ffffff' },
    grid: [
      '................',
      '.....kkkkkk.....',
      '...kkddddddkk...',
      '..kddggggggddk..',
      '.kdggddddddggdk.',
      '.kdgddppppddgdk.',
      'kddgdpwppppdgddk',
      'kddgdppkkppdgddk',
      'kddgdppkkppdgddk',
      'kddgdppppppdgddk',
      '.kdgddppppddgdk.',
      '.kdggddddddggdk.',
      '..kddggggggddk..',
      '...kkddddddkk...',
      '.....kkkkkk.....',
      '................',
    ],
  },
  /** a brass streetcar token */
  streetcar: {
    colors: { k: INK, b: '#e0b040', y: '#fff0a0', o: '#a8741c', w: '#9be3de' },
    grid: [
      '................',
      '.....kkkkkk.....',
      '...kkyybbbbkk...',
      '..kyybbbbbkbbk..',
      '.kybbbbbbkbbbbk.',
      '.kbbkkkkkkkkbbk.',
      'kbbkwwkwwkwwkbbk',
      'kbbkwwkwwkwwkbbk',
      'kbbkkkkkkkkkkbbk',
      'kbbbkkbbbbkkbbok',
      '.kbbbbbbbbbbbok.',
      '.kbbbbbbbbbbbok.',
      '..kbbbbbbbbook..',
      '...kkoooooookk..',
      '.....kkkkkk.....',
      '................',
    ],
  },
  /** a chocolate-dipped Husky cone */
  cone: {
    colors: { k: INK, c: '#5a3221', h: '#8a5a3a', n: '#e8a85a', m: '#b87a34' },
    grid: [
      '................',
      '......kkkk......',
      '....kkcchckk....',
      '...kcccchhcck...',
      '..kccccccchcck..',
      '..kccccccccccck.',
      '..kcccccccccck..',
      '..kkckknnnkckk..',
      '...knmnnmnnmk...',
      '...kmnnmnnmnk...',
      '....knnmnnmk....',
      '....kmnnmnnk....',
      '.....knmnnk.....',
      '.....kmnnmk.....',
      '......knnk......',
      '.......kk.......',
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
  sign: {
    colors: { k: INK, w: '#fffaf0', r: '#e3664f', t: '#2ec4b6', y: '#ffe066', g: '#3fa34d', b: '#7a5230' },
    grid: [
      '................',
      'kkkkkkkkkkkkkkkk',
      'kwwwwwwwwwwwwwwk',
      'kwrrwwttttwwyywk',
      'kwrrrwttttwyyywk',
      'kwwrrggggggyywwk',
      'kwwwggttttggwwwk',
      'kwyywggggggwrrwk',
      'kwyyywwwwwwrrrwk',
      'kwwwwwwwwwwwwwwk',
      'kkkkkkkkkkkkkkkk',
      '..kbk......kbk..',
      '..kbk......kbk..',
      '..kbk......kbk..',
      '..kbk......kbk..',
      '..kkk......kkk..',
    ],
  },
  /** a ROAD CLOSED barricade */
  barricade: {
    colors: { k: INK, o: '#ff8c42', w: '#ffffff', y: '#ffe066', s: '#8a8aa0' },
    grid: [
      '.......kk.......',
      '......kyyk......',
      '......kyyk......',
      '.......kk.......',
      'kkkkkkkkkkkkkkkk',
      'koowwoowwoowwook',
      'kowwoowwoowwoowk',
      'kwwoowwoowwoowwk',
      'kkkkkkkkkkkkkkkk',
      '..ks........sk..',
      '..ks........sk..',
      '.kss........ssk.',
      '.ks..........sk.',
      'kks..........skk',
      'kkk..........kkk',
      '................',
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
  moon: {
    colors: { k: INK, r: '#e3434f', d: '#a82c38', y: '#ffe066', w: '#fff6d6' },
    grid: [
      '................',
      '................',
      'kkkkkkkkkkkkkkkk',
      'krrrrrrrrrrrrrrk',
      'krwrrrrryyrrrrdk',
      '.krrrrryyrrrrdk.',
      '.krrrryyrrrrrdk.',
      'krrrrryyrrrrrrdk',
      'krrrrryyrrrrrrdk',
      '.krrrryyrrrrrdk.',
      '.krrrrryyrrrrdk.',
      'krrrrrrryyrrrrdk',
      'krrrrrrrrrrrrrdk',
      'kkkkkkkkkkkkkkkk',
      '................',
      '................',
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

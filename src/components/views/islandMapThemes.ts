import { AgeBand } from '../../types/piano';

export type MapArtStyle = 'ghibli' | 'symphony';

export interface StationThematicCoord {
  x: number;
  y: number;
  name: string;
  solfege: string;
  landmark: string;
  labelPosition: 'top' | 'bottom' | 'left' | 'right';
  animalGuide: 'kai' | 'eli_lion' | 'rex_dino' | 'pico_dolphin' | 'kabuto_beetle' | 'none';
  perchOffset: { x: number; y: number; facing: 'left' | 'right'; bubbleDir: 'top' | 'bottom' | 'left' | 'right' };
}

export interface IslandMapThemeConfig {
  id: string;
  ageBand: AgeBand;
  artStyle: MapArtStyle;
  islandName: string;
  themeTitle: string;
  description: string;
  skyGradient: { from: string; mid: string; to: string };
  islandTerrain: {
    outer: string;
    inner: string;
    roadSurface: string;
    roadBorder: string;
    shoreSand: string;
  };
  landmassOuterPath: string;
  landmassInnerPath: string;
  atmosphereBadge: string;
  sceneryType: 'sunny_beach' | 'emerald_forest' | 'deep_ocean' | 'cliff_apex';
  animalAnchors: {
    rex: { x: number; y: number };
    pico: { x: number; y: number };
    eli: { x: number; y: number };
    kabuto: { x: number; y: number };
  };
  stations: StationThematicCoord[];
}

// =========================================================================
// 4 GENUINELY DISTINCT, PROGRESSIVELY COMPLEX 12-STATION LAYOUTS
// viewBox = 0 0 1000 620
// - Age 4 (Ghibli): Wide sunlit single-sweep beach & meadow arc
// - Age 5 (Ghibli): Winding S-curve enchanted forest crossing sparkling creek
// - Age 6 (Symphony Park): 3 glowing tidal islands linked by twin rainbow bridges
// - Age 7 (Symphony Park): Spiraling aurora mountain climbing to Royal Palace
// =========================================================================

// -------------------------------------------------------------
// AGE 4 (Ghibli): 萌芽啟蒙島 · 陽光金沙海灘
// -------------------------------------------------------------
const AGE_4_STATIONS: StationThematicCoord[] = [
  { x: 110, y: 468, name: '陽光金沙起點', solfege: 'Do', landmark: '🏖️', labelPosition: 'bottom', animalGuide: 'kai', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 255, y: 505, name: '麵包香香磨坊', solfege: 'Re', landmark: '🥐', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 420, y: 518, name: '恐龍音階草地', solfege: 'Mi', landmark: '🦖', labelPosition: 'bottom', animalGuide: 'rex_dino', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 585, y: 505, name: '蜜蜂花海山谷', solfege: 'Fa', landmark: '🐝', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'left', bubbleDir: 'top' } },
  { x: 745, y: 472, name: '海豚跳水清泉', solfege: 'Sol', landmark: '🐬', labelPosition: 'bottom', animalGuide: 'pico_dolphin', perchOffset: { x: 0, y: -66, facing: 'left', bubbleDir: 'top' } },
  { x: 872, y: 392, name: '獅子拱門岩壁', solfege: 'La', landmark: '🦁', labelPosition: 'bottom', animalGuide: 'eli_lion', perchOffset: { x: -64, y: -20, facing: 'left', bubbleDir: 'left' } },
  { x: 878, y: 255, name: '甲蟲節奏巨塔', solfege: 'Ti', landmark: '🪲', labelPosition: 'top', animalGuide: 'kabuto_beetle', perchOffset: { x: -64, y: 10, facing: 'left', bubbleDir: 'left' } },
  { x: 765, y: 165, name: '晚安星辰海灣', solfege: 'Do高', landmark: '🌙', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 64, facing: 'left', bubbleDir: 'bottom' } },
  { x: 610, y: 145, name: '音樂小火車', solfege: 'Re高', landmark: '🚂', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 64, facing: 'left', bubbleDir: 'bottom' } },
  { x: 450, y: 150, name: '彩虹琴鍵橋', solfege: 'Mi高', landmark: '🌉', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 64, facing: 'left', bubbleDir: 'bottom' } },
  { x: 290, y: 172, name: '星光天文台', solfege: 'Fa高', landmark: '⭐', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 64, facing: 'right', bubbleDir: 'bottom' } },
  { x: 145, y: 235, name: '黃金榮譽堡', solfege: 'Sol高', landmark: '👑', labelPosition: 'top', animalGuide: 'kai', perchOffset: { x: 62, y: 12, facing: 'right', bubbleDir: 'right' } },
];

// -------------------------------------------------------------
// AGE 5 (Ghibli): 躍升節奏島 · 翡翠巨石魔法森林 (S-Curve Trail)
// -------------------------------------------------------------
const AGE_5_STATIONS: StationThematicCoord[] = [
  { x: 110, y: 510, name: '森林探險營', solfege: 'Do', landmark: '🏕️', labelPosition: 'bottom', animalGuide: 'kai', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 265, y: 492, name: '夜光魔菇林', solfege: 'Re', landmark: '🍄', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 425, y: 468, name: '遠古巨石陣', solfege: 'Mi', landmark: '🗿', labelPosition: 'bottom', animalGuide: 'rex_dino', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 590, y: 495, name: '清溪琴鍵橋', solfege: 'Fa', landmark: '🪵', labelPosition: 'bottom', animalGuide: 'pico_dolphin', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 758, y: 482, name: '古樹藤蔓居', solfege: 'Sol', landmark: '🌲', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'left', bubbleDir: 'top' } },
  { x: 878, y: 382, name: '貓頭鷹鐘塔', solfege: 'La', landmark: '🦉', labelPosition: 'bottom', animalGuide: 'eli_lion', perchOffset: { x: -64, y: -12, facing: 'left', bubbleDir: 'left' } },
  { x: 745, y: 300, name: '迴音堆石陣', solfege: 'Ti', landmark: '🪨', labelPosition: 'top', animalGuide: 'kabuto_beetle', perchOffset: { x: 0, y: 62, facing: 'left', bubbleDir: 'bottom' } },
  { x: 565, y: 302, name: '螢光蝴蝶谷', solfege: 'Do高', landmark: '🦋', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 62, facing: 'left', bubbleDir: 'bottom' } },
  { x: 385, y: 298, name: '青藤靈泉池', solfege: 'Re高', landmark: '🌿', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 62, facing: 'left', bubbleDir: 'bottom' } },
  { x: 210, y: 272, name: '精靈石拱門', solfege: 'Mi高', landmark: '🗝️', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 168, y: 152, name: '星宿羅盤岩', solfege: 'Fa高', landmark: '🧭', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 64, y: 12, facing: 'right', bubbleDir: 'right' } },
  { x: 365, y: 130, name: '翡翠神殿堡', solfege: 'Sol高', landmark: '🏰', labelPosition: 'top', animalGuide: 'kai', perchOffset: { x: 64, y: 12, facing: 'right', bubbleDir: 'right' } },
];

// -------------------------------------------------------------
// AGE 6 (Symphony Park): 飛翔旋律島 · 星海潮汐群島 (3 Islands + 2 Rainbow Bridges)
// -------------------------------------------------------------
const AGE_6_STATIONS: StationThematicCoord[] = [
  // West Island (1-4)
  { x: 105, y: 492, name: '星海出發灣', solfege: 'Do', landmark: '🤿', labelPosition: 'bottom', animalGuide: 'kai', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 240, y: 462, name: '七彩珊瑚礁', solfege: 'Re', landmark: '🪸', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 138, y: 342, name: '珍珠貝殼琴', solfege: 'Mi', landmark: '🐚', labelPosition: 'top', animalGuide: 'rex_dino', perchOffset: { x: 64, y: 0, facing: 'right', bubbleDir: 'right' } },
  { x: 272, y: 288, name: '彩虹起飛橋', solfege: 'Fa', landmark: '🌈', labelPosition: 'top', animalGuide: 'pico_dolphin', perchOffset: { x: 0, y: 64, facing: 'right', bubbleDir: 'bottom' } },
  // Center Elevated Island (5-8)
  { x: 422, y: 222, name: '音浪瀑布島', solfege: 'Sol', landmark: '🌊', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 64, facing: 'right', bubbleDir: 'bottom' } },
  { x: 562, y: 215, name: '夜光水母窟', solfege: 'La', landmark: '🪼', labelPosition: 'top', animalGuide: 'eli_lion', perchOffset: { x: 0, y: 64, facing: 'left', bubbleDir: 'bottom' } },
  { x: 572, y: 358, name: '海豚逐浪台', solfege: 'Ti', landmark: '🐬', labelPosition: 'bottom', animalGuide: 'kabuto_beetle', perchOffset: { x: -64, y: 0, facing: 'left', bubbleDir: 'left' } },
  { x: 432, y: 382, name: '星雲藏寶錨', solfege: 'Do高', landmark: '⚓', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -64, facing: 'right', bubbleDir: 'top' } },
  // East Crown Island (9-12)
  { x: 722, y: 332, name: '極光彩虹橋', solfege: 'Re高', landmark: '🌉', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -64, facing: 'right', bubbleDir: 'top' } },
  { x: 868, y: 358, name: '藍鯨深海灣', solfege: 'Mi高', landmark: '🐋', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: -64, y: -15, facing: 'left', bubbleDir: 'left' } },
  { x: 878, y: 212, name: '星光海燈塔', solfege: 'Fa高', landmark: '🗼', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: -64, y: 12, facing: 'left', bubbleDir: 'left' } },
  { x: 735, y: 152, name: '水晶水殿堡', solfege: 'Sol高', landmark: '👑', labelPosition: 'top', animalGuide: 'kai', perchOffset: { x: -64, y: 14, facing: 'left', bubbleDir: 'left' } },
];

// -------------------------------------------------------------
// AGE 7 (Symphony Park): 大師星空島 · 蒼穹極光雪峰 (Spiraling Mountain Summit)
// -------------------------------------------------------------
const AGE_7_STATIONS: StationThematicCoord[] = [
  // Tier 1: Cloud Sea Base (1-4)
  { x: 130, y: 512, name: '雲海集結營', solfege: 'Do', landmark: '🧗', labelPosition: 'bottom', animalGuide: 'kai', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 345, y: 522, name: '雷霆大裂谷', solfege: 'Re', landmark: '⚡', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 575, y: 518, name: '金雕突岩崖', solfege: 'Mi', landmark: '🦅', labelPosition: 'bottom', animalGuide: 'rex_dino', perchOffset: { x: 0, y: -66, facing: 'right', bubbleDir: 'top' } },
  { x: 805, y: 492, name: '深淵鐵索橋', solfege: 'Fa', landmark: '🌉', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -66, facing: 'left', bubbleDir: 'top' } },
  // Tier 2: Glacier Switchback (5-8)
  { x: 858, y: 372, name: '冰川回音窟', solfege: 'Sol', landmark: '🏔️', labelPosition: 'bottom', animalGuide: 'pico_dolphin', perchOffset: { x: -64, y: -12, facing: 'left', bubbleDir: 'left' } },
  { x: 665, y: 362, name: '暴雪音符口', solfege: 'La', landmark: '❄️', labelPosition: 'bottom', animalGuide: 'eli_lion', perchOffset: { x: 0, y: -64, facing: 'left', bubbleDir: 'top' } },
  { x: 445, y: 365, name: '峭壁星辰壁', solfege: 'Ti', landmark: '💎', labelPosition: 'bottom', animalGuide: 'kabuto_beetle', perchOffset: { x: 0, y: -64, facing: 'left', bubbleDir: 'top' } },
  { x: 225, y: 350, name: '熔岩灼熱道', solfege: 'Do高', landmark: '🌋', labelPosition: 'bottom', animalGuide: 'none', perchOffset: { x: 0, y: -64, facing: 'right', bubbleDir: 'top' } },
  // Tier 3: Aurora Ridge (9-11)
  { x: 215, y: 222, name: '極光觀星台', solfege: 'Re高', landmark: '🌠', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 64, y: 12, facing: 'right', bubbleDir: 'right' } },
  { x: 365, y: 198, name: '閃電水晶塔', solfege: 'Mi高', landmark: '⚡', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: 0, y: 64, facing: 'right', bubbleDir: 'bottom' } },
  { x: 685, y: 215, name: '王者試煉台', solfege: 'Fa高', landmark: '⚔️', labelPosition: 'top', animalGuide: 'none', perchOffset: { x: -64, y: 14, facing: 'left', bubbleDir: 'left' } },
  // Tier 4: Summit Palace (12)
  { x: 500, y: 112, name: '皇家交響殿', solfege: 'Sol高', landmark: '👑', labelPosition: 'bottom', animalGuide: 'kai', perchOffset: { x: 68, y: 8, facing: 'right', bubbleDir: 'right' } },
];

export const ISLAND_MAP_THEMES: Record<AgeBand, IslandMapThemeConfig> = {
  4: {
    id: 'theme-age-4-sunny-beach',
    ageBand: 4,
    artStyle: 'ghibli',
    islandName: '萌芽啟蒙島 · 陽光金沙海灘',
    themeTitle: '吉卜力水彩海島 · 柔和單彎大視野',
    description: '最適合 4 歲啟蒙！明亮護眼的陽光沙灘、貝殼鋼琴、向日葵小屋與寬闊圓潤起步路徑。',
    skyGradient: { from: '#7DD3FC', mid: '#BAE6FD', to: '#38BDF8' },
    islandTerrain: {
      outer: '#FEF08A',
      inner: '#86EFAC',
      roadSurface: '#FEF3C7',
      roadBorder: '#B45309',
      shoreSand: '#D97706',
    },
    landmassOuterPath:
      'M 55,470 C 42,350 75,215 170,152 C 285,88 450,76 620,84 C 785,92 908,145 942,245 C 972,340 948,465 865,522 C 745,582 545,595 360,590 C 195,585 72,548 55,470 Z',
    landmassInnerPath:
      'M 95,445 C 86,348 118,236 202,182 C 306,125 452,115 605,122 C 748,130 858,175 888,262 C 915,342 895,442 822,490 C 718,542 542,554 375,548 C 228,544 115,512 95,445 Z',
    atmosphereBadge: '🏖️ 4歲 吉卜力陽光海島',
    sceneryType: 'sunny_beach',
    animalAnchors: {
      rex: { x: 255, y: 318 },
      pico: { x: 645, y: 318 },
      eli: { x: 455, y: 325 },
      kabuto: { x: 755, y: 280 },
    },
    stations: AGE_4_STATIONS,
  },
  5: {
    id: 'theme-age-5-emerald-forest',
    ageBand: 5,
    artStyle: 'ghibli',
    islandName: '躍升節奏島 · 翡翠巨石魔法森林',
    themeTitle: '吉卜力水彩森野 · S 型曲折探險路',
    description: '專為 5 歲節奏探索打造！S 型森林步道穿越清澈溪流木橋、遠古巨石音符門與發光魔菇林。',
    skyGradient: { from: '#A7F3D0', mid: '#D1FAE5', to: '#34D399' },
    islandTerrain: {
      outer: '#A8A29E',
      inner: '#4ADE80',
      roadSurface: '#FDE68A',
      roadBorder: '#78350F',
      shoreSand: '#78716C',
    },
    landmassOuterPath:
      'M 52,515 C 32,390 62,210 135,128 C 225,68 415,58 610,72 C 785,84 915,155 948,268 C 978,378 945,505 842,555 C 710,598 485,602 275,592 C 135,585 66,568 52,515 Z',
    landmassInnerPath:
      'M 82,495 C 66,385 95,228 162,152 C 242,96 418,86 595,98 C 755,110 878,172 908,276 C 935,375 905,485 812,530 C 692,568 485,572 292,564 C 162,558 96,542 82,495 Z',
    atmosphereBadge: '🌲 5歲 吉卜力魔法森林',
    sceneryType: 'emerald_forest',
    animalAnchors: {
      rex: { x: 255, y: 365 },
      pico: { x: 645, y: 378 },
      eli: { x: 765, y: 152 },
      kabuto: { x: 525, y: 152 },
    },
    stations: AGE_5_STATIONS,
  },
  6: {
    id: 'theme-age-6-deep-ocean',
    ageBand: 6,
    artStyle: 'symphony',
    islandName: '飛翔旋律島 · 星海潮汐群島',
    themeTitle: '星光魔法交響遊樂園 · 雙彩虹橋跨島',
    description: '專為 6 歲低音與跨手打造！三座發光星海群島由七彩五線譜拱橋串聯，音浪瀑布與極光燈塔閃耀！',
    skyGradient: { from: '#0B102E', mid: '#1D2B6E', to: '#121840' },
    islandTerrain: {
      outer: '#38BDF8',
      inner: '#4F46E5',
      roadSurface: '#F472B6',
      roadBorder: '#38BDF8',
      shoreSand: '#312E81',
    },
    // Multi-island rendered in IslandThematicScenery for Age 6; outer path kept empty so 3 distinct islands shine!
    landmassOuterPath: '',
    landmassInnerPath: '',
    atmosphereBadge: '🌈 6歲 星海彩虹群島',
    sceneryType: 'deep_ocean',
    animalAnchors: {
      rex: { x: 172, y: 382 },
      pico: { x: 315, y: 472 },
      eli: { x: 485, y: 272 },
      kabuto: { x: 785, y: 245 },
    },
    stations: AGE_6_STATIONS,
  },
  7: {
    id: 'theme-age-7-cliff-apex',
    ageBand: 7,
    artStyle: 'symphony',
    islandName: '大師星空島 · 蒼穹極光雪峰',
    themeTitle: '星光魔法交響遊樂園 · 雲海登頂殿堂',
    description: '專為 7 歲雙手大譜表大師設計！沿星光極光山脈盤旋登頂，穿越雷霆裂谷直達皇家交響音樂殿堂！',
    skyGradient: { from: '#070416', mid: '#241054', to: '#140B33' },
    islandTerrain: {
      outer: '#A855F7',
      inner: '#312E81',
      roadSurface: '#FDE047',
      roadBorder: '#EC4899',
      shoreSand: '#4C1D95',
    },
    // Mountain silhouette rendered in IslandThematicScenery for Age 7!
    landmassOuterPath: '',
    landmassInnerPath: '',
    atmosphereBadge: '👑 7歲 極光星空殿堂',
    sceneryType: 'cliff_apex',
    animalAnchors: {
      rex: { x: 265, y: 420 },
      pico: { x: 715, y: 418 },
      eli: { x: 545, y: 252 },
      kabuto: { x: 300, y: 270 },
    },
    stations: AGE_7_STATIONS,
  },
};

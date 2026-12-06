import React from 'react';
import { IslandMapThemeConfig } from './islandMapThemes';

interface IslandThematicSceneryProps {
  theme: IslandMapThemeConfig;
}

export const IslandThematicScenery: React.FC<IslandThematicSceneryProps> = ({ theme }) => {
  const { sceneryType } = theme;

  return (
    <g id="thematic-scenery" className="select-none pointer-events-none">
      {/* ============================================================== */}
      {/* 1. AGE 4 (GHIBLI): SUNNY BEACH & STORYBOOK MEADOW              */}
      {/* ============================================================== */}
      {sceneryType === 'sunny_beach' && (
        <g id="scenery-sunny-beach-ghibli">
          {/* Soft painterly sun glow */}
          <circle cx="90" cy="65" r="78" fill="#FEF08A" opacity="0.35" />
          <circle cx="90" cy="65" r="36" fill="#FDE047" stroke="#F59E0B" strokeWidth="3" />
          <circle cx="90" cy="65" r="24" fill="#FEF9C3" opacity="0.7" />

          {/* Fluffy Ghibli cumulus clouds */}
          <g transform="translate(175, 22)" opacity="0.92">
            <ellipse cx="52" cy="26" rx="54" ry="22" fill="#FFFFFF" filter="url(#softShadow)" />
            <circle cx="28" cy="18" r="22" fill="#FFFFFF" />
            <circle cx="68" cy="15" r="24" fill="#FFFFFF" />
          </g>
          <g transform="translate(745, 24)" opacity="0.9">
            <ellipse cx="48" cy="24" rx="50" ry="20" fill="#FFFFFF" filter="url(#softShadow)" />
            <circle cx="26" cy="16" r="20" fill="#FFFFFF" />
            <circle cx="66" cy="14" r="22" fill="#FFFFFF" />
          </g>

          {/* Soft sea ripples */}
          <path d="M 35,585 Q 115,570 195,585 T 355,585" fill="none" stroke="#E0F2FE" strokeWidth="3.5" opacity="0.7" strokeLinecap="round" />
          <path d="M 615,590 Q 700,575 785,590 T 945,590" fill="none" stroke="#E0F2FE" strokeWidth="3.5" opacity="0.7" strokeLinecap="round" />

          {/* Gentle watercolor hill shading inside meadow */}
          <ellipse cx="500" cy="340" rx="280" ry="110" fill="#A7F3D0" opacity="0.45" />

          {/* Giant Shell Piano Landmark (Center-West Clearing) */}
          <g transform="translate(365, 255)" filter="url(#softShadow)">
            <ellipse cx="0" cy="14" rx="46" ry="28" fill="#FEF08A" stroke="#D97706" strokeWidth="2.5" />
            <rect x="-30" y="6" width="60" height="22" rx="5" fill="#FFFDF7" stroke="#78350F" strokeWidth="2" />
            <rect x="-20" y="6" width="8" height="12" rx="1.5" fill="#1E293B" />
            <rect x="-6" y="6" width="8" height="12" rx="1.5" fill="#1E293B" />
            <rect x="10" y="6" width="8" height="12" rx="1.5" fill="#1E293B" />
            <text x="0" y="-14" textAnchor="middle" fontSize="20">🐚</text>
          </g>

          {/* Warm Sunflower Cottage Landmark (Center-East Clearing) */}
          <g transform="translate(560, 248)" filter="url(#softShadow)">
            <polygon points="-32,4 0,-26 32,4" fill="#EF4444" stroke="#991B1B" strokeWidth="2" />
            <rect x="-24" y="4" width="48" height="32" rx="4" fill="#FFFDF7" stroke="#92400E" strokeWidth="2" />
            <rect x="-8" y="14" width="16" height="22" rx="8" fill="#B45309" />
            <circle cx="15" cy="16" r="5" fill="#BAE6FD" stroke="#92400E" strokeWidth="1.5" />
            <text x="36" y="24" fontSize="22">🌻</text>
          </g>

          {/* Soft wildflowers */}
          <text x="200" y="385" fontSize="18">🌼</text>
          <text x="720" y="385" fontSize="18">🌺</text>
          <text x="495" y="425" fontSize="18">🎵</text>
        </g>
      )}

      {/* ============================================================== */}
      {/* 2. AGE 5 (GHIBLI): EMERALD FOREST, CREEK, BRIDGE & MEGALITH    */}
      {/* ============================================================== */}
      {sceneryType === 'emerald_forest' && (
        <g id="scenery-emerald-forest-ghibli">
          {/* Soft sunlit clouds */}
          <g transform="translate(55, 22)" opacity="0.88">
            <ellipse cx="44" cy="20" rx="46" ry="18" fill="#FFFFFF" />
            <circle cx="24" cy="14" r="16" fill="#FFFFFF" />
            <circle cx="62" cy="12" r="18" fill="#FFFFFF" />
          </g>
          <g transform="translate(795, 26)" opacity="0.88">
            <ellipse cx="44" cy="20" rx="46" ry="18" fill="#FFFFFF" />
            <circle cx="26" cy="14" r="16" fill="#FFFFFF" />
          </g>

          {/* Upper mossy terrace knoll */}
          <path
            d="M 110,205 C 180,100 440,92 675,118 C 815,134 890,210 855,275 C 780,320 550,245 340,240 C 210,236 100,250 110,205 Z"
            fill="#A3E635"
            opacity="0.32"
          />

          {/* Sparkling Forest Creek winding north to south */}
          <path
            d="M 510,88 C 460,185 555,285 495,410 C 470,468 515,525 505,585"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="28"
            strokeLinecap="round"
            opacity="0.85"
          />
          <path
            d="M 510,88 C 460,185 555,285 495,410 C 470,468 515,525 505,585"
            fill="none"
            stroke="#E0F2FE"
            strokeWidth="6"
            strokeDasharray="12 12"
            strokeLinecap="round"
            opacity="0.85"
          />

          {/* Wooden Piano Bridges spanning the creek */}
          <g transform="translate(502, 478) rotate(8)" filter="url(#softShadow)">
            <rect x="-38" y="-14" width="76" height="28" rx="7" fill="#92400E" stroke="#FDE68A" strokeWidth="2.2" />
            <line x1="-22" y1="-12" x2="-22" y2="12" stroke="#FDE68A" strokeWidth="1.5" opacity="0.65" />
            <line x1="0" y1="-12" x2="0" y2="12" stroke="#FDE68A" strokeWidth="1.5" opacity="0.65" />
            <line x1="22" y1="-12" x2="22" y2="12" stroke="#FDE68A" strokeWidth="1.5" opacity="0.65" />
          </g>
          <g transform="translate(510, 302)" filter="url(#softShadow)">
            <rect x="-36" y="-13" width="72" height="26" rx="7" fill="#92400E" stroke="#FDE68A" strokeWidth="2.2" />
            <line x1="-18" y1="-11" x2="-18" y2="11" stroke="#FDE68A" strokeWidth="1.5" opacity="0.65" />
            <line x1="0" y1="-11" x2="0" y2="11" stroke="#FDE68A" strokeWidth="1.5" opacity="0.65" />
            <line x1="18" y1="-11" x2="18" y2="11" stroke="#FDE68A" strokeWidth="1.5" opacity="0.65" />
          </g>

          {/* Ancient Megalith Musical Arch (North-East Clearing) */}
          <g transform="translate(650, 162)" filter="url(#softShadow)">
            <rect x="-30" y="-10" width="14" height="44" rx="4" fill="#94A3B8" stroke="#475569" strokeWidth="2" />
            <rect x="16" y="-10" width="14" height="44" rx="4" fill="#94A3B8" stroke="#475569" strokeWidth="2" />
            <rect x="-38" y="-22" width="76" height="15" rx="5" fill="#CBD5E1" stroke="#475569" strokeWidth="2" />
            <text x="0" y="18" textAnchor="middle" fontSize="20" fill="#D97706" fontWeight="900">♫</text>
          </g>

          {/* Pine trees & fairy mushrooms */}
          <text x="112" y="388" fontSize="30">🌲</text>
          <text x="155" y="368" fontSize="24">🌲</text>
          <text x="822" y="218" fontSize="28">🌲</text>
          <text x="330" y="405" fontSize="22">🍄</text>
          <text x="720" y="408" fontSize="22">🍄</text>
          <circle cx="445" cy="215" r="4" fill="#FEF08A" className="animate-ping" opacity="0.85" />
          <circle cx="620" cy="235" r="4" fill="#FEF08A" className="animate-ping" opacity="0.85" />
        </g>
      )}

      {/* ============================================================== */}
      {/* 3. AGE 6 (SYMPHONY PARK): 3 LUMINOUS ISLANDS + TWIN BRIDGES    */}
      {/* ============================================================== */}
      {sceneryType === 'deep_ocean' && (
        <g id="scenery-symphony-archipelago">
          {/* Starlit Aurora Ribbon */}
          <path d="M 0,95 Q 250,25 500,85 T 1000,55 L 1000,0 L 0,0 Z" fill="url(#auroraGrad)" opacity="0.45" />

          {/* Twinkling Starfield */}
          {[
            [60, 42, 2], [140, 75, 1.5], [260, 35, 2.2], [380, 62, 1.8], [520, 38, 2.5],
            [640, 68, 1.6], [760, 32, 2.2], [890, 58, 2], [950, 95, 1.5], [45, 140, 1.6],
          ].map(([cx, cy, r], i) => (
            <circle key={`s6-${i}`} cx={cx} cy={cy} r={r} fill="#FEF08A" opacity="0.85" />
          ))}

          {/* Luminous Ocean Horizon & Shimmering Waves */}
          <rect x="0" y="160" width="1000" height="460" fill="#0B1338" opacity="0.52" />
          <path d="M 40,565 Q 160,548 280,565 T 540,565 T 820,565 T 965,565" fill="none" stroke="#38BDF8" strokeWidth="2.5" opacity="0.38" />

          {/* ISLAND 1: West Luminous Coral Island */}
          <ellipse cx="190" cy="408" rx="145" ry="128" fill="#1E1B4B" opacity="0.65" />
          <ellipse cx="190" cy="402" rx="138" ry="122" fill="#312E81" stroke="#38BDF8" strokeWidth="3.5" filter="url(#strongShadow)" />
          <ellipse cx="190" cy="390" rx="116" ry="98" fill="#4338CA" opacity="0.92" />

          {/* ISLAND 2: Center Elevated Waterfall Island */}
          <ellipse cx="495" cy="308" rx="145" ry="118" fill="#1E1B4B" opacity="0.65" />
          <ellipse cx="495" cy="300" rx="138" ry="112" fill="#3730A3" stroke="#A855F7" strokeWidth="3.5" filter="url(#strongShadow)" />
          <ellipse cx="495" cy="290" rx="116" ry="92" fill="#4F46E5" opacity="0.92" />

          {/* Glowing Soundwave Waterfall cascading from Center Island */}
          <g opacity="0.9">
            <path d="M 476,408 L 468,495" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" />
            <path d="M 495,410 L 495,505" stroke="#BAE6FD" strokeWidth="10" strokeLinecap="round" />
            <path d="M 514,408 L 522,495" stroke="#38BDF8" strokeWidth="8" strokeLinecap="round" />
            <ellipse cx="495" cy="508" rx="42" ry="11" fill="#38BDF8" opacity="0.45" />
          </g>

          {/* ISLAND 3: East Crown Lighthouse Island */}
          <ellipse cx="805" cy="268" rx="145" ry="126" fill="#1E1B4B" opacity="0.65" />
          <ellipse cx="805" cy="260" rx="138" ry="120" fill="#312E81" stroke="#F472B6" strokeWidth="3.5" filter="url(#strongShadow)" />
          <ellipse cx="805" cy="250" rx="116" ry="96" fill="#4338CA" opacity="0.92" />

          {/* TWIN LUMINOUS RAINBOW MUSICAL ARCH BRIDGES */}
          <g filter="url(#softShadow)">
            {/* Bridge 1: West -> Center */}
            <path d="M 272,288 Q 345,175 422,222" fill="none" stroke="#F472B6" strokeWidth="18" strokeLinecap="round" opacity="0.85" />
            <path d="M 272,288 Q 345,183 422,222" fill="none" stroke="#FDE047" strokeWidth="9" strokeLinecap="round" />
            <path d="M 272,288 Q 345,188 422,222" fill="none" stroke="#38BDF8" strokeWidth="4" strokeLinecap="round" />

            {/* Bridge 2: Center -> East */}
            <path d="M 572,358 Q 648,255 722,332" fill="none" stroke="#38BDF8" strokeWidth="18" strokeLinecap="round" opacity="0.85" />
            <path d="M 572,358 Q 648,263 722,332" fill="none" stroke="#FDE047" strokeWidth="9" strokeLinecap="round" />
            <path d="M 572,358 Q 648,268 722,332" fill="none" stroke="#F472B6" strokeWidth="4" strokeLinecap="round" />
          </g>

          {/* Glowing Lighthouse Beam on East Island */}
          <g transform="translate(808, 128)" filter="url(#softShadow)">
            <polygon points="-10,36 -6,-14 6,-14 10,36" fill="#F8FAFC" stroke="#EC4899" strokeWidth="2" />
            <rect x="-8" y="0" width="16" height="9" fill="#EC4899" />
            <rect x="-7" y="-24" width="14" height="11" fill="#FDE047" />
            <polygon points="-11,-24 0,-36 11,-24" fill="#EC4899" />
            <polygon points="9,-19 72,-40 72,0" fill="#FEF08A" opacity="0.28" />
          </g>

          {/* Floating Musical Motifs */}
          <text x="342" y="180" fontSize="22" fill="#FDE047">♪</text>
          <text x="646" y="275" fontSize="22" fill="#7DD3FC">♫</text>
          <text x="655" y="488" fontSize="28">🐬</text>
        </g>
      )}

      {/* ============================================================== */}
      {/* 4. AGE 7 (SYMPHONY PARK): AURORA MOUNTAIN & ROYAL PALACE       */}
      {/* ============================================================== */}
      {sceneryType === 'cliff_apex' && (
        <g id="scenery-symphony-mountain">
          {/* Cosmic Aurora Waves in Starry Sky */}
          <path d="M 0,110 Q 260,15 520,85 T 1000,45 L 1000,0 L 0,0 Z" fill="url(#auroraGrad)" opacity="0.52" />

          {/* Twinkling Constellations */}
          {[
            [75, 45, 2], [185, 88, 1.8], [295, 42, 2.5], [410, 65, 1.5], [605, 48, 2.2],
            [725, 78, 1.8], [845, 38, 2.4], [930, 82, 1.6], [115, 165, 1.8], [895, 155, 2],
          ].map(([cx, cy, r], i) => (
            <circle key={`s7-${i}`} cx={cx} cy={cy} r={r} fill="#FEF08A" opacity="0.88" />
          ))}

          {/* Summit Golden Spotlight Beams */}
          <polygon points="500,100 390,0 610,0" fill="#FDE047" opacity="0.16" />

          {/* Majestic Layered Aurora Mountain */}
          <polygon points="35,585 260,210 500,72 745,215 965,585" fill="#2E1065" stroke="#A855F7" strokeWidth="3" filter="url(#strongShadow)" />
          <polygon points="105,585 310,245 500,98 690,245 895,585" fill="#4C1D95" opacity="0.88" />
          <polygon points="210,585 370,295 500,130 630,295 790,585" fill="#6D28D9" opacity="0.65" />

          {/* Crystalline Snow / Starlight Peak Cap */}
          <polygon points="500,72 418,175 462,158 500,185 538,158 582,175" fill="#E9D5FF" opacity="0.92" />

          {/* Luminous Royal Symphony Palace at Summit (x=500, y=58) */}
          <g transform="translate(500, 62)" filter="url(#strongShadow)">
            <rect x="-42" y="0" width="84" height="28" rx="4" fill="#FDE68A" stroke="#D97706" strokeWidth="2" />
            <polygon points="-48,0 0,-30 48,0" fill="#F59E0B" stroke="#FEF08A" strokeWidth="2" />
            <rect x="-54" y="-12" width="14" height="40" rx="2" fill="#FFFBF2" stroke="#D97706" strokeWidth="1.5" />
            <rect x="40" y="-12" width="14" height="40" rx="2" fill="#FFFBF2" stroke="#D97706" strokeWidth="1.5" />
            <polygon points="-56,-12 -47,-26 -38,-12" fill="#F59E0B" />
            <polygon points="38,-12 47,-26 56,-12" fill="#F59E0B" />
            <text x="0" y="20" textAnchor="middle" fontSize="15" fontWeight="900" fill="#0E132B">🎼</text>
          </g>

          {/* Sea of Clouds at Mountain Base */}
          <g opacity="0.9">
            <ellipse cx="115" cy="575" rx="135" ry="38" fill="#F8FAFC" />
            <ellipse cx="345" cy="585" rx="155" ry="40" fill="#F8FAFC" />
            <ellipse cx="625" cy="582" rx="165" ry="40" fill="#F8FAFC" />
            <ellipse cx="885" cy="572" rx="145" ry="38" fill="#F8FAFC" />
          </g>

          {/* Lightning Crystal Spires & Cosmic Details */}
          <text x="152" y="290" fontSize="26">⚡</text>
          <text x="810" y="268" fontSize="26">🌠</text>
          <text x="588" y="292" fontSize="24">🦅</text>
        </g>
      )}
    </g>
  );
};

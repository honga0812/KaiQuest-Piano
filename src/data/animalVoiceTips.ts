export type MapVoiceCharacter =
  | 'rex_dino'
  | 'pico_dolphin'
  | 'eli_lion'
  | 'kabuto_beetle'
  | 'kai';

export type VoiceAgeBand = 4 | 5 | 6 | 7;

export interface AnimalVoiceTip {
  text: string;
  audioPath: string; // e.g. 'audio/voices/age4_rex_dino.mp3'
}

const ANIMAL_VOICE_TIPS: Record<VoiceAgeBand, Record<MapVoiceCharacter, AnimalVoiceTip>> = {
  4: {
    rex_dino: {
      text: '把小手彎成圓圓的小山洞，就像輕輕握著一顆小蘋果喔！',
      audioPath: 'audio/voices/age4_rex_dino.mp3',
    },
    pico_dolphin: {
      text: '指尖像小海豚點水一樣，輕輕站好按下去，不要壓扁喔！',
      audioPath: 'audio/voices/age4_pico_dolphin.mp3',
    },
    eli_lion: {
      text: '小背坐直直、小腳踩穩穩，肩膀放輕鬆就能彈出好聽的聲音！',
      audioPath: 'audio/voices/age4_eli_lion.mp3',
    },
    kabuto_beetle: {
      text: '跟著節拍一起點點頭，一拍一個音，穩穩的就會超厲害！',
      audioPath: 'audio/voices/age4_kabuto_beetle.mp3',
    },
    kai: {
      text: '先看清楚鍵盤上的中央 Do，我們一起慢慢彈出第一個小音符吧！',
      audioPath: 'audio/voices/age4_kai.mp3',
    },
  },
  5: {
    rex_dino: {
      text: '五根手指一人住一間小房子，輪流站起來，不要黏在一起喔！',
      audioPath: 'audio/voices/age5_rex_dino.mp3',
    },
    pico_dolphin: {
      text: '彈跳音的時候像小水滴輕輕彈起來，手腕保持軟軟的才不累！',
      audioPath: 'audio/voices/age5_pico_dolphin.mp3',
    },
    eli_lion: {
      text: '彈連音要像溜滑梯一樣，一個音滑到下一個音，中間不要斷掉喔！',
      audioPath: 'audio/voices/age5_eli_lion.mp3',
    },
    kabuto_beetle: {
      text: '手腕像小海浪一樣輕輕呼吸，彈完每個小節別忘了放鬆一下！',
      audioPath: 'audio/voices/age5_kabuto_beetle.mp3',
    },
    kai: {
      text: '每根手指都要獨立抬起再落下，讓每個音符都乾淨又清楚喔！',
      audioPath: 'audio/voices/age5_kai.mp3',
    },
  },
  6: {
    rex_dino: {
      text: '大拇指要悄悄從下面穿過去，手腕記得平平的不要翹高喔！',
      audioPath: 'audio/voices/age6_rex_dino.mp3',
    },
    pico_dolphin: {
      text: '弱音要像羽毛輕輕飄落，強音要靠指尖穩穩送出力量喔！',
      audioPath: 'audio/voices/age6_pico_dolphin.mp3',
    },
    eli_lion: {
      text: '左手和弦要彈得柔柔的托住旋律，讓右手的主角歌聲更閃亮！',
      audioPath: 'audio/voices/age6_eli_lion.mp3',
    },
    kabuto_beetle: {
      text: '眼睛要偷偷往前多看下一小節，手指就能提早準備不慌張！',
      audioPath: 'audio/voices/age6_kabuto_beetle.mp3',
    },
    kai: {
      text: '雙手合奏時先把慢速度對齊，拍子穩了再慢慢加速會更流暢！',
      audioPath: 'audio/voices/age6_kai.mp3',
    },
  },
  7: {
    rex_dino: {
      text: '彈琶音時用手腕畫出柔順的小圓弧，把力量自然帶到高音去！',
      audioPath: 'audio/voices/age7_rex_dino.mp3',
    },
    pico_dolphin: {
      text: '樂句要像唱歌一樣有呼吸，句尾記得輕輕收淡才更有感情！',
      audioPath: 'audio/voices/age7_pico_dolphin.mp3',
    },
    eli_lion: {
      text: '讓右手像主唱一樣清亮歌唱，左手伴奏輕柔鋪底，層次就會超美！',
      audioPath: 'audio/voices/age7_eli_lion.mp3',
    },
    kabuto_beetle: {
      text: '穩住心裡的節奏脈動，就算遇到快音符也能從容不迫地完成！',
      audioPath: 'audio/voices/age7_kabuto_beetle.mp3',
    },
    kai: {
      text: '彈完最後一個音別急著抽手，聽完共鳴餘韻再優雅抬手，像小小鋼琴家！',
      audioPath: 'audio/voices/age7_kai.mp3',
    },
  },
};

let activeCharacterAudio: HTMLAudioElement | null = null;
const cachedAudios: Map<string, HTMLAudioElement> = new Map();

export function getAnimalVoiceTip(
  age: VoiceAgeBand,
  character: MapVoiceCharacter
): AnimalVoiceTip {
  const safeAge: VoiceAgeBand = age === 4 || age === 5 || age === 6 || age === 7 ? age : 5;
  return ANIMAL_VOICE_TIPS[safeAge][character] || ANIMAL_VOICE_TIPS[safeAge].kai;
}

export function stopAnimalVoiceTip(): void {
  if (activeCharacterAudio) {
    try {
      activeCharacterAudio.pause();
      activeCharacterAudio.currentTime = 0;
    } catch {
      // Ignore audio pause errors
    }
    activeCharacterAudio = null;
  }
}

export function playAnimalVoiceTip(
  age: VoiceAgeBand,
  character: MapVoiceCharacter
): AnimalVoiceTip {
  const tip = getAnimalVoiceTip(age, character);

  if (typeof window === 'undefined') {
    return tip;
  }

  stopAnimalVoiceTip();

  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const fullUrl = `${normalizedBase}${tip.audioPath.replace(/^\/+/, '')}`;

  let audio = cachedAudios.get(fullUrl);
  if (!audio) {
    audio = new Audio(fullUrl);
    audio.preload = 'auto';
    cachedAudios.set(fullUrl, audio);
  }

  activeCharacterAudio = audio;
  try {
    audio.currentTime = 0;
    audio.volume = 0.95;
    audio.play().catch(() => {
      // Autoplay or playback blocked before user gesture
    });
  } catch {
    // Ignore playback errors
  }

  return tip;
}

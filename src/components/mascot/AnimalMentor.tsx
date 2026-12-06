import React from 'react';

export type AnimalType = 'eli_lion' | 'sanjuro' | 'gaga_duck' | 'guanguan_bunny' | 'kai';

interface AnimalMentorProps {
  type: AnimalType;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const MENTOR_ASSETS: Record<AnimalType, { src: string; title: string; ring: string }> = {
  eli_lion: {
    src: 'images/friends/eli_lion.png',
    title: '艾力獅 (Eli Lion)',
    ring: 'border-amber-400 shadow-amber-500/30',
  },
  sanjuro: {
    src: 'images/friends/sanjuro_owl.png',
    title: '三十郎大師 (Master Sanjuro)',
    ring: 'border-indigo-400 shadow-indigo-500/30',
  },
  gaga_duck: {
    src: 'images/friends/gaga_duck.png',
    title: '嘎嘎嘎水鴨 (Ga-Ga Duck)',
    ring: 'border-sky-400 shadow-sky-500/30',
  },
  guanguan_bunny: {
    src: 'images/friends/guanguan_bunny.png',
    title: '冠冠小兔 (Guanguan Bunny)',
    ring: 'border-rose-300 shadow-rose-400/30',
  },
  kai: {
    src: 'images/kai/kai_welcome.png',
    title: 'Kai 小鋼琴家',
    ring: 'border-[#e6c27a] shadow-amber-500/35',
  },
};

export const AnimalMentor: React.FC<AnimalMentorProps> = ({ type, size = 'md', className = '' }) => {
  const sizeMap = {
    sm: 'w-12 h-12',
    md: 'w-16 h-16',
    lg: 'w-24 h-24',
  };

  const asset = MENTOR_ASSETS[type] || MENTOR_ASSETS.kai;

  return (
    <div
      className={`${sizeMap[size]} ${asset.ring} ${className} relative shrink-0 rounded-full overflow-hidden border-[2.5px] bg-[#0e132b] shadow-lg select-none transition-transform duration-200 hover:scale-105`}
      title={asset.title}
    >
      <img
        src={`${import.meta.env.BASE_URL}${asset.src}`}
        alt={asset.title}
        className="w-full h-full object-cover object-top"
        draggable={false}
      />
    </div>
  );
};

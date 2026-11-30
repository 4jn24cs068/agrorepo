import { useState } from 'react';

interface CropVisualProps {
  imageUrl?: string | null;
  title: string;
  category?: string;
  className?: string;
}

interface MotifStyle {
  bg: string;
  stroke: string;
  fillSoft: string;
  fillAccent: string;
  kind: 'maize' | 'chilli' | 'wheat' | 'cotton' | 'sugarcane' | 'potato' | 'spice' | 'sprayer' | 'seeds' | 'fertilizer' | 'tools' | 'sprout';
}

function getMotif(title: string, category: string): MotifStyle {
  const key = `${title} ${category}`.toLowerCase();
  if (key.includes('maize') || key.includes('corn')) {
    return { bg: 'from-amber-50 via-yellow-50/70 to-emerald-50', stroke: '#B45309', fillSoft: '#FEF3C7', fillAccent: '#D97706', kind: 'maize' };
  }
  if (key.includes('chilli')) {
    return { bg: 'from-red-50 via-orange-50/70 to-amber-50', stroke: '#B91C1C', fillSoft: '#FEE2E2', fillAccent: '#DC2626', kind: 'chilli' };
  }
  if (key.includes('wheat')) {
    return { bg: 'from-amber-50 via-stone-50 to-yellow-50', stroke: '#92400E', fillSoft: '#FDE68A', fillAccent: '#B45309', kind: 'wheat' };
  }
  if (key.includes('cotton')) {
    return { bg: 'from-slate-50 via-stone-50 to-emerald-50/60', stroke: '#334155', fillSoft: '#F1F5F9', fillAccent: '#15803D', kind: 'cotton' };
  }
  if (key.includes('sugarcane')) {
    return { bg: 'from-lime-50 via-emerald-50/70 to-stone-50', stroke: '#15803D', fillSoft: '#DCFCE7', fillAccent: '#166534', kind: 'sugarcane' };
  }
  if (key.includes('potato')) {
    return { bg: 'from-stone-100 via-amber-50/60 to-orange-50/50', stroke: '#78350F', fillSoft: '#FDE68A', fillAccent: '#92400E', kind: 'potato' };
  }
  if (key.includes('turmeric') || key.includes('spice')) {
    return { bg: 'from-orange-50 via-amber-50 to-yellow-50', stroke: '#C2410C', fillSoft: '#FFEDD5', fillAccent: '#EA580C', kind: 'spice' };
  }
  if (key.includes('sprayer')) {
    return { bg: 'from-teal-50 via-emerald-50/60 to-slate-50', stroke: '#0F766E', fillSoft: '#CCFBF1', fillAccent: '#0D9488', kind: 'sprayer' };
  }
  if (key.includes('seed')) {
    return { bg: 'from-lime-50 via-emerald-50 to-stone-50', stroke: '#3F6212', fillSoft: '#ECFCCB', fillAccent: '#65A30D', kind: 'seeds' };
  }
  if (key.includes('fertilizer') || key.includes('urea')) {
    return { bg: 'from-emerald-50 via-teal-50/70 to-slate-50', stroke: '#047857', fillSoft: '#D1FAE5', fillAccent: '#059669', kind: 'fertilizer' };
  }
  if (key.includes('tool') || key.includes('weeder') || key.includes('hoe')) {
    return { bg: 'from-slate-100 via-stone-50 to-emerald-50/50', stroke: '#334155', fillSoft: '#E2E8F0', fillAccent: '#15803D', kind: 'tools' };
  }
  return { bg: 'from-emerald-50 via-lime-50/60 to-stone-50', stroke: '#15803D', fillSoft: '#DCFCE7', fillAccent: '#16A34A', kind: 'sprout' };
}

function BotanicalIllustration({ motif }: { motif: MotifStyle }) {
  const { stroke, fillSoft, fillAccent, kind } = motif;

  if (kind === 'maize') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <path d="M60 14C48 24 44 48 52 74C56 80 64 80 68 74C76 48 72 24 60 14Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
        <path d="M51 32H69M49 44H71M50 56H70M58 18V76M63 20V75" stroke={fillAccent} strokeWidth="1.4" strokeLinecap="round" />
        <path d="M52 74C38 66 32 48 36 32C44 44 48 58 54 74" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M68 74C82 66 88 48 84 32C76 44 72 58 66 74" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (kind === 'chilli' || kind === 'spice') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <path d="M44 26C56 26 70 40 70 62C70 72 62 80 56 80C50 80 54 66 50 52C46 38 38 30 44 26Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
        <path d="M72 24C84 26 92 42 84 64C80 74 72 78 68 74C66 70 72 58 72 46C72 34 66 24 72 24Z" fill={fillAccent} fillOpacity="0.22" stroke={stroke} strokeWidth="2" />
        <path d="M45 26C45 18 52 14 58 18M72 24C72 16 66 13 62 17" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'wheat') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <path d="M60 84V20" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        {[26, 38, 50, 62].map((y) => (
          <g key={y}>
            <ellipse cx="51" cy={y} rx="7" ry="4" transform={`rotate(-30 51 ${y})`} fill={fillSoft} stroke={stroke} strokeWidth="1.6" />
            <ellipse cx="69" cy={y} rx="7" ry="4" transform={`rotate(30 69 ${y})`} fill={fillSoft} stroke={stroke} strokeWidth="1.6" />
          </g>
        ))}
        <path d="M60 20L54 10M60 20L66 10M60 18V8" stroke={fillAccent} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'cotton') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <path d="M60 82V58" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="48" cy="44" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
        <circle cx="72" cy="44" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
        <circle cx="60" cy="30" r="15" fill="#FFFFFF" stroke={stroke} strokeWidth="1.8" />
        <path d="M44 58L60 48L76 58L68 68H52L44 58Z" fill="#DCFCE7" stroke="#15803D" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (kind === 'sugarcane') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <rect x="44" y="20" width="10" height="62" rx="3" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
        <rect x="64" y="26" width="10" height="56" rx="3" fill={fillSoft} stroke={stroke} strokeWidth="1.8" />
        <path d="M44 36H54M44 52H54M44 68H54M64 42H74M64 58H74M64 72H74" stroke={stroke} strokeWidth="1.6" />
        <path d="M49 20C38 12 28 16 24 24M54 22C64 10 78 12 86 20" stroke={fillAccent} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === 'potato') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <ellipse cx="48" cy="54" rx="22" ry="16" transform="rotate(-12 48 54)" fill={fillSoft} stroke={stroke} strokeWidth="2" />
        <ellipse cx="74" cy="46" rx="18" ry="13" transform="rotate(18 74 46)" fill="#FDE68A" stroke={stroke} strokeWidth="2" />
        <circle cx="42" cy="50" r="1.5" fill={stroke} />
        <circle cx="54" cy="58" r="1.5" fill={stroke} />
        <circle cx="76" cy="43" r="1.5" fill={stroke} />
      </svg>
    );
  }

  if (kind === 'sprayer' || kind === 'fertilizer' || kind === 'seeds' || kind === 'tools') {
    return (
      <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
        <rect x="38" y="24" width="44" height="52" rx="8" fill={fillSoft} stroke={stroke} strokeWidth="2" />
        <path d="M50 24V18C50 15.8 51.8 14 54 14H66C68.2 14 70 15.8 70 18V24" stroke={stroke} strokeWidth="2" />
        <circle cx="60" cy="48" r="10" fill="#FFFFFF" stroke={fillAccent} strokeWidth="1.8" />
        <path d="M60 42V54M55 48H65" stroke={fillAccent} strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 96" className="w-28 h-22" fill="none">
      <path d="M60 76V36" stroke={stroke} strokeWidth="2.4" strokeLinecap="round" />
      <path d="M60 52C44 52 36 40 38 28C50 28 60 36 60 52Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
      <path d="M60 44C76 44 84 32 82 20C70 20 60 28 60 44Z" fill={fillSoft} stroke={stroke} strokeWidth="2" />
    </svg>
  );
}

export function CropVisual({ imageUrl, title, category = 'Vegetables', className = 'h-44 w-full' }: CropVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-100 ${className}`}>
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  const motif = getMotif(title, category);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${motif.bg} agri-grid-pattern flex flex-col items-center justify-center p-4 text-center border-b border-slate-200/80 ${className}`}
    >
      <BotanicalIllustration motif={motif} />
      <span className="mt-1 text-xs font-semibold text-slate-800 line-clamp-1 max-w-[90%]">{title}</span>
      <span className="text-[11px] text-slate-500">{category}</span>
    </div>
  );
}

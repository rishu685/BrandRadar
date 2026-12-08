import Link from 'next/link';
import { cn } from '@/lib/utils';

type LogoProps = {
  className?: string;
  href?: string;
  inverted?: boolean;
};

export function BrandRadarMark({
  className,
  rounded = 'square',
}: {
  className?: string;
  rounded?: 'square' | 'full';
}) {
  return (
    <svg
      viewBox='0 0 40 40'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={cn(
        rounded === 'full' ? 'rounded-full' : 'rounded-[9px]',
        className,
      )}
    >
      <defs>
        <linearGradient
          id='br-mark-bg'
          x1='0'
          y1='0'
          x2='40'
          y2='40'
          gradientUnits='userSpaceOnUse'
        >
          <stop offset='0%' stopColor='#10b981' />
          <stop offset='100%' stopColor='#047857' />
        </linearGradient>
        <linearGradient
          id='br-mark-sweep'
          x1='20'
          y1='20'
          x2='31'
          y2='9'
          gradientUnits='userSpaceOnUse'
        >
          <stop offset='0%' stopColor='#ffffff' stopOpacity='0.45' />
          <stop offset='100%' stopColor='#ffffff' stopOpacity='0.05' />
        </linearGradient>
      </defs>

      <rect
        width='40'
        height='40'
        rx={rounded === 'full' ? 20 : 10}
        fill='url(#br-mark-bg)'
      />

      {/* Subtle top inner rim for depth */}
      <rect
        x='0.75'
        y='0.75'
        width='38.5'
        height='38.5'
        rx={rounded === 'full' ? 19.25 : 9.25}
        stroke='#ffffff'
        strokeOpacity='0.22'
        strokeWidth='1.5'
      />

      {/* Radar sweep sector */}
      <path
        d='M20 20 L29.2 10.8 A13 13 0 0 1 33 20 Z'
        fill='url(#br-mark-sweep)'
      />

      {/* Outer & inner crisp radar rings */}
      <circle
        cx='20'
        cy='20'
        r='12.5'
        stroke='#ffffff'
        strokeOpacity='0.42'
        strokeWidth='2'
      />
      <circle
        cx='20'
        cy='20'
        r='6.8'
        stroke='#ffffff'
        strokeOpacity='0.82'
        strokeWidth='2'
      />

      {/* Sweep beam */}
      <line
        x1='20'
        y1='20'
        x2='29.2'
        y2='10.8'
        stroke='#ffffff'
        strokeWidth='2.2'
        strokeLinecap='round'
      />

      {/* Center node & detected brand blip */}
      <circle cx='20' cy='20' r='2.6' fill='#ffffff' />
      <circle cx='28.5' cy='11.5' r='2.2' fill='#ecfdf5' />
    </svg>
  );
}

export function Logo({ className, href = '/', inverted = false }: LogoProps) {
  return (
    <Link
      href={href}
      aria-label='BrandRadar home'
      className={cn(
        'inline-flex items-center gap-2.5 text-lg font-bold tracking-tight group',
        inverted ? 'text-primary-foreground' : 'text-foreground',
        className,
      )}
    >
      <span className='relative flex size-7.5 shrink-0 items-center justify-center rounded-[9px] shadow-sm transition-transform duration-200 group-hover:scale-105'>
        <BrandRadarMark className='size-full' />
      </span>
      <span>
        Brand
        <span className={inverted ? 'text-primary-foreground' : 'text-primary'}>
          Radar
        </span>
      </span>
    </Link>
  );
}

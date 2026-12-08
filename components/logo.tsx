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
      viewBox='0 0 36 36'
      fill='none'
      xmlns='http://www.w3.org/2000/svg'
      aria-hidden='true'
      className={cn(
        rounded === 'full' ? 'rounded-full' : 'rounded-[8px]',
        className,
      )}
    >
      <defs>
        <linearGradient id='br-bg' x1='0' y1='0' x2='36' y2='36' gradientUnits='userSpaceOnUse'>
          <stop offset='0%' stopColor='#059669' />
          <stop offset='100%' stopColor='#022c22' />
        </linearGradient>
        <linearGradient id='br-sweep' x1='18' y1='18' x2='30' y2='8' gradientUnits='userSpaceOnUse'>
          <stop offset='0%' stopColor='#34d399' stopOpacity='0.85' />
          <stop offset='100%' stopColor='#6ee7b7' stopOpacity='0.05' />
        </linearGradient>
      </defs>
      <rect width='36' height='36' rx={rounded === 'full' ? 18 : 8} fill='url(#br-bg)' />
      <circle cx='18' cy='18' r='12.5' stroke='#6ee7b7' strokeOpacity='0.4' strokeWidth='1.2' />
      <circle cx='18' cy='18' r='8.2' stroke='#6ee7b7' strokeOpacity='0.5' strokeWidth='1.1' />
      <circle cx='18' cy='18' r='4' stroke='#6ee7b7' strokeOpacity='0.65' strokeWidth='1' />
      <path d='M18 18 L27.2 9.4 A12.5 12.5 0 0 1 30.5 18 Z' fill='url(#br-sweep)' />
      <line x1='18' y1='18' x2='27.2' y2='9.4' stroke='#a7f3d0' strokeWidth='1.3' strokeLinecap='round' />
      <circle cx='18' cy='18' r='2.1' fill='#ecfdf5' />
      <circle cx='12.5' cy='11.5' r='1.3' fill='#a7f3d0' />
      <circle cx='24.5' cy='23' r='1.3' fill='#6ee7b7' />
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
      <span className='relative flex size-7 shrink-0 items-center justify-center rounded-[8px] shadow-xs ring-1 ring-emerald-500/30 transition-transform duration-200 group-hover:scale-105'>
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

import {
  ChevronDownIcon,
  GlobeIcon,
  SearchIcon,
  SparklesIcon,
  TrendingUpIcon,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { cn } from '@/lib/utils';

function PromptsIllustration() {
  return (
    <div className='relative z-10 flex w-full max-w-md flex-col gap-3 px-2'>
      <div className='grid grid-cols-2 gap-2.5'>
        <div className='rounded-xl border bg-card p-3 shadow-sm'>
          <div className='mb-2 flex items-center justify-between text-[11px] font-semibold text-muted-foreground'>
            <span>Brands Mentioned</span>
            <SparklesIcon className='size-3 text-primary' />
          </div>
          <div className='space-y-1.5 text-xs'>
            <div className='flex items-center justify-between font-medium'>
              <span>1. BrandRadar</span>
              <span className='rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400'>
                94%
              </span>
            </div>
            <div className='flex items-center justify-between text-muted-foreground'>
              <span>2. Semrush</span>
              <span className='text-[10px]'>78%</span>
            </div>
            <div className='flex items-center justify-between text-muted-foreground'>
              <span>3. Ahrefs</span>
              <span className='text-[10px]'>71%</span>
            </div>
          </div>
        </div>

        <div className='rounded-xl border bg-card p-3 shadow-sm'>
          <div className='mb-2 text-[11px] font-semibold text-muted-foreground'>
            Top Cited Sources
          </div>
          <div className='space-y-2'>
            {[
              { domain: 'docs.brandradar.dev', width: 'w-4/5', color: 'bg-primary' },
              { domain: 'github.com/rishu685', width: 'w-3/5', color: 'bg-emerald-500' },
              { domain: 'g2.com/products', width: 'w-2/5', color: 'bg-sky-500' },
            ].map((item) => (
              <div key={item.domain} className='space-y-1'>
                <div className='truncate text-[10px] font-medium text-foreground/80'>
                  {item.domain}
                </div>
                <div className='h-1.5 w-full overflow-hidden rounded-full bg-muted'>
                  <div className={cn('h-full rounded-full', item.width, item.color)} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className='flex items-center justify-between rounded-xl border bg-card px-3.5 py-2.5 shadow-sm'>
        <span className='text-[11px] font-semibold text-muted-foreground'>
          Prompt Intent Mix
        </span>
        <div className='flex items-center gap-2 text-[10px] font-semibold'>
          <span className='rounded-md bg-primary/12 px-2 py-0.5 text-primary'>
            Informational 58%
          </span>
          <span className='rounded-md bg-amber-500/15 px-2 py-0.5 text-amber-600 dark:text-amber-400'>
            Commercial 29%
          </span>
          <span className='rounded-md bg-sky-500/15 px-2 py-0.5 text-sky-600 dark:text-sky-400'>
            Transactional 13%
          </span>
        </div>
      </div>
    </div>
  );
}

function SeoGemsIllustration() {
  return (
    <div className='relative z-10 grid w-full max-w-md grid-cols-12 gap-2.5 px-2'>
      <div className='col-span-7 flex flex-col justify-between rounded-xl border bg-card p-3.5 shadow-sm'>
        <div className='flex items-center justify-between'>
          <span className='text-[11px] font-semibold text-muted-foreground'>
            Search Volume
          </span>
          <span className='inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400'>
            <TrendingUpIcon className='size-2.5' />
            HIGH
          </span>
        </div>
        <div className='my-2 text-2xl font-bold tracking-tight'>9.9M</div>
        <svg viewBox='0 0 180 42' className='h-10 w-full' fill='none'>
          <defs>
            <linearGradient id='spark-fill' x1='0' y1='0' x2='0' y2='42' gradientUnits='userSpaceOnUse'>
              <stop offset='0%' stopColor='#10b981' stopOpacity='0.28' />
              <stop offset='100%' stopColor='#10b981' stopOpacity='0' />
            </linearGradient>
          </defs>
          <path
            d='M2 30 L28 22 L54 27 L82 15 L110 24 L140 18 L178 4 L178 40 L2 40 Z'
            fill='url(#spark-fill)'
          />
          <path
            d='M2 30 L28 22 L54 27 L82 15 L110 24 L140 18 L178 4'
            stroke='#10b981'
            strokeWidth='2.2'
            strokeLinecap='round'
            strokeLinejoin='round'
          />
          <circle cx='178' cy='4' r='3' fill='#10b981' />
        </svg>
        <div className='flex justify-between text-[10px] text-muted-foreground'>
          <span>Jan</span>
          <span>Mar</span>
          <span>May</span>
          <span>Jul</span>
          <span>Sep</span>
        </div>
      </div>

      <div className='col-span-5 flex flex-col gap-2.5'>
        <div className='flex flex-1 flex-col justify-center rounded-xl border bg-card p-3 text-center shadow-sm'>
          <span className='text-[10px] font-semibold text-muted-foreground'>
            SEO Difficulty
          </span>
          <span className='mt-0.5 text-xl font-bold'>88</span>
          <span className='mx-auto mt-1 rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400'>
            MEDIUM
          </span>
        </div>
        <div className='flex flex-1 flex-col justify-center rounded-xl border bg-card p-3 text-center shadow-sm'>
          <span className='text-[10px] font-semibold text-muted-foreground'>
            Top Page Backlinks
          </span>
          <span className='mt-0.5 text-xl font-bold'>50.5K</span>
          <span className='mx-auto mt-1 rounded bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-600 dark:text-rose-400'>
            HIGH
          </span>
        </div>
      </div>
    </div>
  );
}

function SearchIntentIllustration() {
  const tiers = [
    { label: 'Informational', pct: '58%', width: 'w-full', bg: 'bg-primary text-primary-foreground' },
    { label: 'Commercial', pct: '24%', width: 'w-[82%]', bg: 'bg-primary/80 text-primary-foreground' },
    { label: 'Transactional', pct: '12%', width: 'w-[64%]', bg: 'bg-primary/55 text-primary-foreground' },
    { label: 'Navigational', pct: '6%', width: 'w-[48%]', bg: 'bg-muted text-foreground' },
  ];

  return (
    <div className='relative z-10 w-full max-w-sm rounded-xl border bg-card p-4 shadow-sm'>
      <div className='mb-1 text-[11px] font-bold tracking-wider text-muted-foreground uppercase'>
        Search Intent Funnel
      </div>
      <p className='mb-3 text-xs text-muted-foreground'>
        Discovery queries driving top AI citations and organic traffic.
      </p>
      <div className='flex flex-col items-center gap-1.5'>
        {tiers.map((tier) => (
          <div
            key={tier.label}
            className={cn(
              'flex items-center justify-between rounded-md px-3 py-1.5 text-xs font-semibold shadow-2xs',
              tier.width,
              tier.bg,
            )}
          >
            <span>{tier.label}</span>
            <span className='opacity-90'>{tier.pct}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function LocalSearchIllustration() {
  const locations = [
    { flag: '🇺🇸', label: 'United States — Austin, TX', active: true },
    { flag: '🇬🇧', label: 'United Kingdom — London', active: false },
    { flag: '🇨🇦', label: 'Canada — Toronto, ON', active: false },
  ];

  return (
    <div className='relative z-10 w-full max-w-sm space-y-2 px-2'>
      <div className='flex items-center justify-between rounded-xl border bg-card px-3.5 py-2.5 shadow-sm'>
        <div className='flex items-center gap-2 text-xs font-medium'>
          <GlobeIcon className='size-3.5 text-primary' />
          <span>Target Location:</span>
          <span className='font-semibold text-foreground'>United States</span>
        </div>
        <ChevronDownIcon className='size-4 text-muted-foreground' />
      </div>

      <div className='rounded-xl border bg-card p-1.5 shadow-sm'>
        <div className='mb-1 flex items-center gap-2 border-b px-2.5 pb-1.5 text-[11px] text-muted-foreground'>
          <SearchIcon className='size-3' />
          <span>Filter by country or region...</span>
        </div>
        {locations.map((loc) => (
          <div
            key={loc.label}
            className={cn(
              'flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium',
              loc.active ? 'bg-primary/10 text-primary font-semibold' : 'text-foreground/85',
            )}
          >
            <span className='text-sm leading-none'>{loc.flag}</span>
            <span>{loc.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const keywordBenefits = [
  {
    title: 'Research AI prompts and responses',
    description:
      'AI searches are growing fast. Stay relevant by seeing what your audience is asking.',
    illustration: <PromptsIllustration />,
    background: 'bg-primary/8',
  },
  {
    title: 'Find secret SEO gems',
    description:
      'Discover related searches, audience questions, ranking pages, and content gaps from live search results.',
    illustration: <SeoGemsIllustration />,
    background: 'bg-emerald-500/8',
  },
  {
    title: 'Optimize for search intent',
    description:
      'Focus on useful topics that match informational, commercial, transactional, and navigational intent.',
    illustration: <SearchIntentIllustration />,
    background: 'bg-primary/8',
  },
  {
    title: 'Master local search',
    description:
      'Research location-based searches to reach the right audience and attract more customers.',
    illustration: <LocalSearchIllustration />,
    background: 'bg-sky-500/8',
  },
];

export function KeywordLandingState() {
  return (
    <section className='space-y-4 pb-10'>
      <h1 className='text-2xl font-semibold tracking-tight'>
        AI-powered keyword research
      </h1>

      <div className='grid gap-5 lg:grid-cols-2'>
        {keywordBenefits.map((benefit) => (
          <Card
            key={benefit.title}
            className='min-h-100 gap-3 border py-7 shadow-none ring-0 [--card-spacing:--spacing(6)]'
          >
            <CardHeader>
              <CardTitle className='text-2xl font-semibold tracking-tight normal-case'>
                {benefit.title}
              </CardTitle>
              <CardDescription className='max-w-xl text-base'>
                {benefit.description}
              </CardDescription>
            </CardHeader>

            <CardContent className='flex flex-1'>
              <div className='relative flex min-h-64 w-full items-center justify-center overflow-hidden'>
                <div
                  className={cn(
                    'absolute size-64 rounded-full sm:size-72',
                    benefit.background,
                  )}
                  aria-hidden='true'
                />
                {benefit.illustration}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

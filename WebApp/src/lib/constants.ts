import type { Platform, ReputationTag } from '@/types';

export const REPUTATION_TAG_META: Record<
  ReputationTag,
  { label: string; short: string; color: string; bg: string }
> = {
  ACCURATE_RANK: {
    label: 'Đúng trình độ',
    short: 'Đúng trình',
    color: 'text-sky-300',
    bg: 'bg-sky-500/15 border-sky-500/30',
  },
  GOOD_COMMUNICATION: {
    label: 'Giao tiếp tốt',
    short: 'Giao tiếp',
    color: 'text-violet-300',
    bg: 'bg-violet-500/15 border-violet-500/30',
  },
  PUNCTUAL: {
    label: 'Đúng giờ',
    short: 'Đúng giờ',
    color: 'text-emerald-300',
    bg: 'bg-emerald-500/15 border-emerald-500/30',
  },
  FRIENDLY: {
    label: 'Thân thiện',
    short: 'Thân thiện',
    color: 'text-amber-300',
    bg: 'bg-amber-500/15 border-amber-500/30',
  },
  CARRY: {
    label: 'Gánh đội',
    short: 'Gánh đội',
    color: 'text-rose-300',
    bg: 'bg-rose-500/15 border-rose-500/30',
  },
};

export const REPUTATION_TAGS: ReputationTag[] = [
  'ACCURATE_RANK',
  'GOOD_COMMUNICATION',
  'PUNCTUAL',
  'FRIENDLY',
  'CARRY',
];

export const PLATFORM_LABELS: Record<Platform | 'ALL', string> = {
  ALL: 'Tất cả',
  PC: 'PC',
  CONSOLE: 'Console',
  MOBILE: 'Mobile',
};

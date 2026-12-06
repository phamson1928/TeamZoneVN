import { usePresenceStore } from '@/store/usePresenceStore';

interface UserAvatarProps {
  userId?: string;
  username: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  isOnlineOverride?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
};

const DOT_CLASSES: Record<NonNullable<UserAvatarProps['size']>, string> = {
  xs: 'w-2 h-2 border',
  sm: 'w-2.5 h-2.5 border-[1.5px]',
  md: 'w-3 h-3 border-2',
  lg: 'w-3.5 h-3.5 border-2',
  xl: 'w-4 h-4 border-2',
};

export function UserAvatar({
  userId,
  username,
  avatarUrl,
  size = 'md',
  showStatus = false,
  isOnlineOverride,
  className = '',
}: UserAvatarProps) {
  const presenceOnline = usePresenceStore((s) =>
    userId ? Boolean(s.onlineMap[userId]) : false,
  );
  const isOnline = isOnlineOverride ?? presenceOnline;

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_CLASSES[size]} rounded-full bg-gradient-to-br from-blue-600/30 to-violet-600/30 border border-tz-border-strong flex items-center justify-center font-semibold text-blue-200 overflow-hidden`}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={username}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{username.slice(0, 2).toUpperCase()}</span>
        )}
      </div>
      {showStatus && (
        <span
          title={isOnline ? 'Đang trực tuyến' : 'Ngoại tuyến'}
          className={`absolute -bottom-0.5 -right-0.5 rounded-full border-tz-card ${
            DOT_CLASSES[size]
          } ${isOnline ? 'bg-emerald-500' : 'bg-slate-500'}`}
        />
      )}
    </div>
  );
}

import React from 'react';
import type { PresenceStatus, UserProfile } from '../../types';

interface AvatarProps {
  user?: UserProfile | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  showStatus?: boolean;
  speaking?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-sm',
  md: 'w-9 h-9 text-base',
  lg: 'w-12 h-12 text-xl',
  xl: 'w-16 h-16 text-3xl',
};

const DOT_COLOR: Record<PresenceStatus, string> = {
  online: 'bg-emerald-500',
  idle: 'bg-amber-400',
  dnd: 'bg-red-500',
  offline: 'bg-slate-500',
};

export const Avatar: React.FC<AvatarProps> = ({
  user,
  size = 'md',
  showStatus = false,
  speaking = false,
  className = '',
}) => {
  const isImage =
    user?.avatarUrl &&
    (user.avatarUrl.startsWith('http') ||
      user.avatarUrl.startsWith('data:') ||
      user.avatarUrl.startsWith('/'));

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} rounded-full flex items-center justify-center bg-hearth-elevated border border-hearth-border overflow-hidden select-none font-semibold transition-all ${
          speaking
            ? 'shadow-speaking ring-2 ring-emerald-400 scale-[1.03]'
            : user?.avatarAnimated
            ? 'hearth-animated-avatar'
            : ''
        }`}
      >
        {isImage ? (
          <img
            src={user!.avatarUrl}
            alt={user?.displayName || 'Avatar'}
            className="w-full h-full object-cover"
          />
        ) : (
          <span>{user?.avatarUrl || user?.displayName?.[0]?.toUpperCase() || '?'}</span>
        )}
      </div>

      {showStatus && user && (
        <span
          title={user.status.toUpperCase()}
          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-hearth-sidebar ${
            DOT_COLOR[user.status]
          }`}
        />
      )}
    </div>
  );
};

import { useState } from 'react';
import { User } from 'lucide-react';

interface UserAvatarProps {
  photoURL?: string | null;
  displayName?: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export function UserAvatar({ photoURL, displayName, size = 'md' }: UserAvatarProps) {
  const [failed, setFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-12 w-12 text-base'
        : 'h-9 w-9 text-sm';

  const initials = (displayName || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  if (photoURL && !failed) {
    return (
      <img
        src={photoURL}
        alt={displayName || 'Profil étudiant'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-full object-cover border border-white/20 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dims} rounded-full bg-white/12 border border-white/20 flex items-center justify-center font-medium text-white shrink-0`}
    >
      {initials || <User className="h-4 w-4 text-slate-300" />}
    </div>
  );
}

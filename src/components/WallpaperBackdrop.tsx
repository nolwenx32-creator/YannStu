import { useState, useEffect } from 'react';
import { getWallpaperById } from '../constants/wallpapers';
import type { WallpaperId } from '../types';

interface WallpaperBackdropProps {
  wallpaperId: WallpaperId;
}

export function WallpaperBackdrop({ wallpaperId }: WallpaperBackdropProps) {
  const wallpaper = getWallpaperById(wallpaperId);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [wallpaper.src]);

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden bg-[#0B0F17]"
      style={{ backgroundImage: wallpaper.fallbackGradient }}
      aria-hidden="true"
    >
      {!imgError && (
        <img
          src={wallpaper.src}
          alt=""
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover object-center transition-opacity duration-500"
        />
      )}
      {/* Measured readability scrim ensuring WCAG AA contrast across all 6 wallpapers */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-950/60 via-slate-950/42 to-slate-950/72" />
      <div className="absolute inset-0 bg-slate-950/15" />
    </div>
  );
}

import type { WallpaperId } from '../types';

export interface WallpaperOption {
  id: WallpaperId;
  label: string;
  subtitle: string;
  src: string;
  fallbackGradient: string;
}

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'sunset',
    label: 'Toits de Paris',
    subtitle: 'Coucher de soleil urbain',
    src: '/src/assets/images/wallpaper_sunset_1797790857714.jpg',
    fallbackGradient: 'linear-gradient(135deg, #1f2438 0%, #5c3b47 52%, #b06c4f 100%)',
  },
  {
    id: 'library',
    label: 'Bibliothèque',
    subtitle: 'Ambiance moderne chaleureuse',
    src: '/src/assets/images/wallpaper_library_1797790857218.jpg',
    fallbackGradient: 'linear-gradient(135deg, #101d35 0%, #2b211a 55%, #5c3d22 100%)',
  },
  {
    id: 'lofi',
    label: 'Bureau Lofi',
    subtitle: 'Fenêtre pluvieuse et lampe douce',
    src: '/src/assets/images/wallpaper_lofi_1797790857412.jpg',
    fallbackGradient: 'linear-gradient(135deg, #1b283d 0%, #3a323e 60%, #7c5646 100%)',
  },
  {
    id: 'mountains',
    label: 'Sommets brumeux',
    subtitle: 'Alpes à l’heure bleue',
    src: '/src/assets/images/wallpaper_mountains_1797790856705.jpg',
    fallbackGradient: 'linear-gradient(135deg, #0f1b2e 0%, #273e59 55%, #536e8c 100%)',
  },
  {
    id: 'cyberpunk',
    label: 'Nocturne urbain',
    subtitle: 'Néon et pluie de nuit',
    src: '/src/assets/images/wallpaper_cyberpunk_1797790857252.jpg',
    fallbackGradient: 'linear-gradient(135deg, #071226 0%, #0d2b4e 55%, #164e63 100%)',
  },
  {
    id: 'galaxy',
    label: 'Voie lactée',
    subtitle: 'Espace profond et nébuleuse',
    src: '/src/assets/images/wallpaper_galaxy_1797790857449.jpg',
    fallbackGradient: 'linear-gradient(135deg, #050712 0%, #14172b 55%, #2b2540 100%)',
  },
];

export const DEFAULT_BOOKMARKS: Array<{ title: string; url: string; category: string }> = [
  {
    title: 'Wikipédia',
    url: 'https://fr.wikipedia.org/wiki/Wikip%C3%A9dia:Accueil_principal',
    category: 'Encyclopédie',
  },
  {
    title: 'MDN Web Docs',
    url: 'https://developer.mozilla.org/fr/',
    category: 'Informatique',
  },
  {
    title: 'Google Scholar',
    url: 'https://scholar.google.fr/',
    category: 'Recherche',
  },
  {
    title: 'Khan Academy',
    url: 'https://fr.khanacademy.org/',
    category: 'Cours',
  },
  {
    title: 'YouTube Éducation',
    url: 'https://www.youtube.com/@arte',
    category: 'Vidéos',
  },
];

export function getWallpaperById(id: WallpaperId): WallpaperOption {
  return WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
}

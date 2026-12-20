export interface MusicStation {
  id: string;
  title: string;
  artist: string;
  category: string;
  url: string;
  accentGradient: string;
}

export const CURATED_STATIONS: MusicStation[] = [
  {
    id: 'lofi-girl',
    title: 'Lofi Hip Hop Radio',
    artist: 'Beats pour réviser',
    category: 'Lofi',
    url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk',
    accentGradient: 'linear-gradient(135deg, #1e293b 0%, #3b3054 55%, #7c5263 100%)',
  },
  {
    id: 'synthwave-study',
    title: 'Synthwave Focus',
    artist: 'Ambiance nocturne calme',
    category: 'Électro',
    url: 'https://www.youtube.com/watch?v=4xDzrJKXOOY',
    accentGradient: 'linear-gradient(135deg, #0f172a 0%, #1e3a5f 55%, #4338ca 100%)',
  },
  {
    id: 'classical-study',
    title: 'Piano & Classique',
    artist: 'Concentration profonde',
    category: 'Classique',
    url: 'https://www.youtube.com/watch?v=4Tr0otuiQuU',
    accentGradient: 'linear-gradient(135deg, #1c1917 0%, #3f2f21 55%, #78553a 100%)',
  },
  {
    id: 'ambient-piano',
    title: 'Ambient & Pluie douce',
    artist: 'Fond sonore apaisant',
    category: 'Ambient',
    url: 'https://www.youtube.com/watch?v=lTRiuFIWV54',
    accentGradient: 'linear-gradient(135deg, #0c1f2e 0%, #1a3b4c 55%, #2f6069 100%)',
  },
  {
    id: 'jazz-cafe',
    title: 'Jazz Café Paris',
    artist: 'Atmosphère studieuse',
    category: 'Jazz',
    url: 'https://www.youtube.com/watch?v=Dx5qFachd3A',
    accentGradient: 'linear-gradient(135deg, #1e1b18 0%, #443123 55%, #8c5a32 100%)',
  },
  {
    id: 'deep-focus',
    title: 'Sons Alpha / Focus',
    artist: 'Travail long et examens',
    category: 'Focus',
    url: 'https://www.youtube.com/watch?v=WPni755-Krg',
    accentGradient: 'linear-gradient(135deg, #090d1a 0%, #172554 55%, #1d4ed8 100%)',
  },
];

export interface ParsedYouTubeEmbed {
  embedUrl: string;
  watchUrl: string;
  kind: 'video' | 'playlist';
  id: string;
}

export function parseYouTubeUrl(raw: string): ParsedYouTubeEmbed | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isYtHost =
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be';

  if (!isYtHost) return null;

  const listId = parsed.searchParams.get('list');
  const videoParam = parsed.searchParams.get('v');

  let videoId: string | null = null;
  if (host === 'youtu.be') {
    videoId = parsed.pathname.split('/').filter(Boolean)[0] ?? null;
  } else if (videoParam) {
    videoId = videoParam;
  } else if (parsed.pathname.startsWith('/embed/')) {
    videoId = parsed.pathname.replace('/embed/', '').split('/')[0] || null;
  } else if (parsed.pathname.startsWith('/live/')) {
    videoId = parsed.pathname.replace('/live/', '').split('/')[0] || null;
  }

  const safeIdRe = /^[a-zA-Z0-9_\-]+$/;

  if (videoId && safeIdRe.test(videoId)) {
    const params = new URLSearchParams({
      autoplay: '1',
      enablejsapi: '1',
      rel: '0',
      modestbranding: '1',
    });
    if (listId && safeIdRe.test(listId)) {
      params.set('list', listId);
    }
    return {
      kind: 'video',
      id: videoId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?${params.toString()}`,
      watchUrl: `https://music.youtube.com/watch?v=${videoId}`,
    };
  }

  if (listId && safeIdRe.test(listId)) {
    const params = new URLSearchParams({
      list: listId,
      autoplay: '1',
      enablejsapi: '1',
      rel: '0',
    });
    return {
      kind: 'playlist',
      id: listId,
      embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?${params.toString()}`,
      watchUrl: `https://music.youtube.com/playlist?list=${listId}`,
    };
  }

  return null;
}

export const DAILY_TIPS_FR: string[] = [
  '25 minutes de concentration sans téléphone valent mieux que 2 heures interrompues.',
  'Essaie de reformuler ton cours avec tes propres mots : c’est la meilleure vérification de compréhension.',
  'En révision, alterne deux matières différentes pour renforcer la mémoire à long terme.',
  'Une bonne pause de 5 minutes loin de l’écran redonne immédiatement de la clarté.',
  'Révise tes fiches le soir et relis-les brièvement le lendemain matin pour fixer l’essentiel.',
  'Divise un gros devoir en petites étapes de 15 minutes et coche chacune au fur et à mesure.',
];

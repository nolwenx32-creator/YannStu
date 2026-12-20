import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from './firebase';

export interface YouTubePlaylist {
  id: string;
  title: string;
  description: string;
  itemCount: number;
  thumbnailUrl: string;
  channelTitle: string;
}

// Strict in-memory token cache (never persisted in localStorage/sessionStorage)
let cachedYouTubeToken: string | null = null;

export function clearYouTubeToken(): void {
  cachedYouTubeToken = null;
}

export function hasYouTubeToken(): boolean {
  return Boolean(cachedYouTubeToken);
}

export async function connectYouTubeAccount(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/youtube.readonly');
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error("Impossible d'obtenir l'autorisation YouTube.");
  }
  cachedYouTubeToken = credential.accessToken;
  return cachedYouTubeToken;
}

export async function fetchMyYouTubePlaylists(
  accessToken?: string
): Promise<YouTubePlaylist[]> {
  const token = accessToken ?? cachedYouTubeToken;
  if (!token) {
    throw new Error('AUTH_REQUIRED');
  }

  const url =
    'https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=25';

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (res.status === 401) {
    cachedYouTubeToken = null;
    throw new Error('AUTH_EXPIRED');
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    const msg = body?.error?.message || `Erreur YouTube API (${res.status})`;
    if (res.status === 403) {
      throw new Error(
        `API_DISABLED: L'API YouTube Data v3 n'est pas encore activée ou l'accès a été refusé (${msg}).`
      );
    }
    throw new Error(msg);
  }

  const data = (await res.json()) as {
    items?: Array<{
      id: string;
      snippet?: {
        title?: string;
        description?: string;
        channelTitle?: string;
        thumbnails?: {
          medium?: { url?: string };
          high?: { url?: string };
          default?: { url?: string };
        };
      };
      contentDetails?: { itemCount?: number };
    }>;
  };

  return (data.items ?? []).map((item) => ({
    id: item.id,
    title: item.snippet?.title || 'Playlist sans titre',
    description: item.snippet?.description || '',
    channelTitle: item.snippet?.channelTitle || 'YouTube',
    itemCount: item.contentDetails?.itemCount ?? 0,
    thumbnailUrl:
      item.snippet?.thumbnails?.medium?.url ||
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.default?.url ||
      '',
  }));
}

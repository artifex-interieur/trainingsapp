/* Koppeling oefen-ID → GIF-animatie, gelezen uit public/exercise-gifs/manifest.json.
   Een oefening met `gif: null` gebruikt het bewegende vectorfiguur (de reden staat in het manifest). */
import manifest from '../../public/exercise-gifs/manifest.json';

interface GifEntry { id: string; gif: string | null; reason?: string }

const GIFS: Record<string, string> = Object.fromEntries(
  (manifest.exercises as GifEntry[])
    .filter((entry): entry is GifEntry & { gif: string } => typeof entry.gif === 'string')
    .map((entry) => [entry.id, entry.gif.replace(/^\/+/, '')]),
);

/** Lokale URL van de GIF voor deze oefening, of undefined als er geen (goede) GIF is. */
export function gifFor(id: string): string | undefined {
  const path = GIFS[id];
  return path ? `${import.meta.env.BASE_URL}${path}` : undefined;
}

/** Alle GIF-paden, relatief aan de app (voor controle en offline-cache). */
export const GIF_PATHS = Object.values(GIFS);

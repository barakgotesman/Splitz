import { z } from 'zod';

const manifestSchema = z.object({
  sounds: z.array(z.object({ id: z.string(), file: z.string() })),
});

/**
 * Reads the sound manifest into an id to file name map. A malformed manifest gives an empty map,
 * and the player then falls back to `<id>.wav`, so a bad manifest never silences the game.
 * @param json - The parsed JSON of `manifest.json`.
 * @returns The map from sound id to file name.
 */
export function parseManifest(json: unknown): ReadonlyMap<string, string> {
  const parsed = manifestSchema.safeParse(json);
  const map = new Map<string, string>();
  if (!parsed.success) return map;
  for (const entry of parsed.data.sounds) map.set(entry.id, entry.file);
  return map;
}

/**
 * Finds the file of a sound.
 * @param manifest - The map from {@link parseManifest}.
 * @param id - The sound id.
 * @returns The file name (`<id>.wav` when the manifest does not list the id).
 */
export function fileFor(manifest: ReadonlyMap<string, string>, id: string): string {
  return manifest.get(id) ?? `${id}.wav`;
}

/**
 * The home page's photos section draws at most three photos in its big-and-two layout (board SaasHome2);
 * admin can pick up to twelve, so the rest go in full rows below instead of overlapping.
 */
export function splitPhotos<T>(photos: readonly T[]): { featured: T[]; more: T[] } {
  return { featured: photos.slice(0, 3), more: photos.slice(3) }
}

/**
 * The film of each design's opening (scripts/design-films.mjs): the closed invitation, a tap, the opening, the names
 * and a look down the page. Every phone and card on the website that shows a design plays it (ui/films). The list
 * says which version was filmed; a test fails when a design changes and its film does not.
 */
import films from './design-films.json'

export interface DesignFilm {
  version: string
  seconds: number
}

export function designFilm(id: string): DesignFilm | undefined {
  return (films as Record<string, DesignFilm>)[id]
}

/** What a holder's `data-film` says: "celeste@1.3.2"; undefined for a design with no film yet (its pictures stay). */
export function filmTag(id: string): string | undefined {
  const film = designFilm(id)
  return film && `${id}@${film.version}`
}

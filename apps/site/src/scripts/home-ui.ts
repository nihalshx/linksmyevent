import { liveCovers } from './live-covers'

/**
 * Small, library-free behaviour for the home page. Everything already works without it: tabs and prices are
 * radio inputs and the FAQ is <details>. Here: covers animate only while on screen.
 */
export function init(): void {
  liveCovers()
}

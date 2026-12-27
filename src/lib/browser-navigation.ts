/** Full-page navigation to an absolute or same-origin URL; isolated so tests can mock it. */
export function assignLocation(url: string): void {
  window.location.assign(url);
}

const paths = {
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  drone:
    '<path d="m6 6 12 12M18 6 6 18M8 4a4 4 0 1 0-4 4m12-4a4 4 0 1 1 4 4M4 16a4 4 0 1 0 4 4m8 0a4 4 0 1 0 4-4"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  speaker: '<path d="M11 4 5.9 9H2v6h3.9l5.1 5ZM15.5 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M11 4 5.9 9H2v6h3.9l5.1 5ZM16 9l6 6m0-6-6 6"/>',
  compare: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M12 2v20M9 9l-3 3 3 3m6-6 3 3-3 3"/>',
  split: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4"/>',
  photo:
    '<path d="M4 6h3l2-3h6l2 3h3q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 2-2Z"/><circle cx="12" cy="13" r="4"/>',
  settings:
    '<circle cx="12" cy="12" r="3.15"/><path d="M9.9 2h4.2l.5 2.57 2.14.92 2.19-1.41 2.99 2.99-1.41 2.19.92 2.14L24 12v3l-2.57.6-.92 2.14 1.41 2.19-2.99 2.99-2.19-1.41-2.14.92-.5 2.57H9.9l-.5-2.57-2.14-.92-2.19 1.41-2.99-2.99 1.41-2.19-.92-2.14L0 15v-3l2.57-.6.92-2.14-1.41-2.19 2.99-2.99 2.19 1.41 2.14-.92Z" transform="translate(1.68 .39) scale(.86)"/>',
  full: '<path d="M3 9V4a1 1 0 0 1 1-1h5m6 0h5a1 1 0 0 1 1 1v5M3 15v5a1 1 0 0 0 1 1h5m6 0h5a1 1 0 0 0 1-1v-5"/>',
  reverse: '<path d="M3.6 11.2A8.4 8.4 0 1 1 6 18M3.5 5.6v5.7h5.7M12 8v4l3 2"/>',
  play: '<path d="m6.9 4.4 12.2 7a.75.75 0 0 1 0 1.3l-12.2 7a.75.75 0 0 1-1.15-.65V5.05A.75.75 0 0 1 6.9 4.4Z"/>',
  pause: '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="1.9"/>',
  x: '<path d="m6 6 12 12m0-12L6 18"/>',
  arrow: '<path d="M3 12h17m-6-6 6 6-6 6"/>',
}
export function icon(ele, key) {
  ele.dataset.i = key
  ele.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[key] + '</svg>'
}
export function icons() {
  document.querySelectorAll('[data-i]').forEach((i) => icon(i, i.dataset.i))
  document.querySelectorAll('button[title]').forEach((b) => b.setAttribute('aria-label', b.title))
}

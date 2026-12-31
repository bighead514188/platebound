const paths = {
  sound:
    '<path d="M11 4 5 9H2v6h3l6 5z" fill="currentColor"/><path d="M15 8q4 4 0 8M18.5 4.6q7.3 7.4 0 14.8"/>',
  mute: '<path d="M11 4 5 9H2v6h3l6 5z" fill="currentColor"/><path d="m16 9 6 6m0-6-6 6"/>',
  gear: '<path fill="currentColor" fill-rule="evenodd" stroke-width=".9" d="m10 1 4 0 .7 2.6 2.1.9 2.4-1.2 2.4 2.8-1 2.1.9 2.1 2 .6v3.4l-2.4.7-.9 2 1.2 2.1-2.8 2.5-2.1-1.1-2 .8-.7 2.2H10l-.7-2.4-2-.9-2.3 1.1-2.5-2.7 1.1-2.2-.8-2-2.3-.7v-3.6l2.4-.7 1-2.1-1.1-2.2 2.6-2.5 2.2 1.1 1.8-.6z M16.2 12.2a4.2 4.2 0 1 0-8.4 0 4.2 4.2 0 1 0 8.4 0"/>',
  fullscreen: '<path d="M3 9V4h5M16 4h5v5M3 15v5h5m8 0h5v-5"/>',
  users:
    '<g fill="currentColor" stroke="none"><circle cx="8.5" cy="8" r="4.4"/><path d="M1 19q0-5.6 7.5-5.6T16 19q0 1.3-1.4 1.3H2.5Q1 20.3 1 19M14 4.6a4 4 0 1 1-.4 6.4 6 6 0 0 0 .4-6.4M15.5 13q7.6-.8 7.6 5.4 0 1.4-1.5 1.4h-4Q18 15.6 15.5 13"/></g>',
  globe: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.2" ry="9.5"/><path d="M2.5 12h19"/>',
  pad: '<path fill="currentColor" stroke="none" fill-rule="evenodd" d="M5.9 4.8C1 5.4.2 16.7.9 18.4c1.5 4.1 5.2.2 7-1.8h8.2c1.8 2 5.5 5.9 7 1.8.7-1.7-.2-13-5-13.6Q12 6.3 5.9 4.8ZM6.3 8.1v2H4.4v1.8h1.9v2h1.9v-2h2V10h-2V8.1Zm12.9 1.5a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0m-2.7 2.9a1.3 1.3 0 1 1-2.6 0 1.3 1.3 0 1 1 2.6 0"/>',
  pause: '<path stroke-width="5" d="M7.8 5v14M16.2 5v14"/>',
  close: '<path d="M5 5l14 14M19 5 5 19"/>',
  play: '<path fill="currentColor" d="M6 3l14 9-14 9Z"/>',
  back: '<path d="M3 9h11a6 6 0 1 1 0 12H9M8 4 3 9l5 5"/>',
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">' +
  paths[name] +
  '</svg>'

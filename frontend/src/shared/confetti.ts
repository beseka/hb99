export function fireConfetti() {
  if (typeof document === 'undefined') return;
  const colors = ['#778c59', '#9baa78', '#c88b4b', '#586e74', '#b46a73', '#d9a441'];
  const container = document.createElement('div');
  container.className = 'confetti-layer';
  for (let i = 0; i < 42; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${15 + Math.random() * 70}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty('--dx', `${(Math.random() - 0.5) * 260}px`);
    piece.style.setProperty('--rot', `${Math.random() * 540 - 270}deg`);
    piece.style.animationDelay = `${Math.random() * 180}ms`;
    container.appendChild(piece);
  }
  document.body.appendChild(container);
  setTimeout(() => container.remove(), 1600);
}

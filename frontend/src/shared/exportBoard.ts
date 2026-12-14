import {
  AREAS,
  RING_POSITIONS,
  areaByKey,
  areaName,
  areaPalette,
  areaProgress,
  chartProgress,
  formatPercent,
  habit,
  habitProgress,
} from '../domain/goal';
import type { AreaKey, Chart } from '../domain/goal';

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportMandalaPng(chart: Chart, dark = false) {
  const size = 1620;
  const pad = 72;
  const headerH = 96;
  const gridSize = size - pad * 2;
  const groupGap = 14;
  const cellGap = 6;
  const groupSize = (gridSize - groupGap * 2) / 3;
  const cellSize = (groupSize - cellGap * 2) / 3;

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size + headerH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = dark ? '#181c18' : '#f6f6f4';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header
  ctx.fillStyle = dark ? '#eef1ea' : '#242822';
  ctx.font = '700 38px "Manrope", "DM Sans", sans-serif';
  ctx.fillText(chart.title, pad, 62);
  ctx.fillStyle = dark ? '#9fb092' : '#73845c';
  ctx.font = '600 22px "DM Sans", sans-serif';
  ctx.fillText(`${chart.year} · ${formatPercent(chartProgress(chart))} · BuildYou Mandala`, pad, 96);

  const groups: (AreaKey | 'main')[] = [
    'learning',
    'health',
    'career',
    'finance',
    'main',
    'projects',
    'relationships',
    'life',
    'growth',
  ];

  groups.forEach((group, gIdx) => {
    const gx = pad + (gIdx % 3) * (groupSize + groupGap);
    const gy = headerH + pad / 2 + Math.floor(gIdx / 3) * (groupSize + groupGap);

    for (let index = 0; index < 9; index++) {
      const cx = gx + (index % 3) * (cellSize + cellGap);
      const cy = gy + Math.floor(index / 3) * (cellSize + cellGap);

      let label = '';
      let progress = 0;
      let bg = dark ? '#232923' : '#f8f8f5';
      let border = dark ? '#384138' : '#d6d6d0';
      let accent = '#586e74';
      let isCenter = false;

      if (group === 'main' && index === 4) {
        label = chart.title;
        progress = chartProgress(chart);
        accent = '#4f5d53';
        bg = dark ? '#2d3a2f' : '#e6e8e1';
        border = accent;
        isCenter = true;
      } else if (group === 'main' || index === 4) {
        const area =
          group === 'main'
            ? AREAS[RING_POSITIONS.indexOf(index as (typeof RING_POSITIONS)[number])]
            : areaByKey(group);
        const pal = areaPalette(chart, area);
        label = areaName(chart, area);
        progress = areaProgress(chart, area.key);
        accent = pal.color;
        bg = dark ? '#283028' : pal.tint;
        border = pal.edge;
        isCenter = true;
      } else {
        const area = areaByKey(group);
        const pal = areaPalette(chart, area);
        const item = habit(chart, group, index);
        label = `${item.emoji ? `${item.emoji} ` : ''}${item.title}`;
        progress = habitProgress(item, chart.year);
        accent = pal.color;
      }

      // Tile rect
      ctx.fillStyle = bg;
      ctx.strokeStyle = border;
      ctx.lineWidth = isCenter ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(cx, cy, cellSize, cellSize, 12);
      ctx.fill();
      ctx.stroke();

      // Progress bar at bottom
      if (progress > 0) {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(cx + 8, cy + cellSize - 12, (cellSize - 16) * progress, 6, 3);
        ctx.fill();
      }

      // Text wrap
      if (label) {
        ctx.fillStyle = dark ? '#eef1ea' : '#242822';
        ctx.font = `${isCenter ? '700' : '500'} ${isCenter ? 19 : 16}px "DM Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const words = label.split(/\s+/);
        const lines: string[] = [];
        let line = '';
        for (const w of words) {
          const test = line ? `${line} ${w}` : w;
          if (ctx.measureText(test).width > cellSize - 18 && line) {
            lines.push(line);
            line = w;
          } else {
            line = test;
          }
        }
        if (line) lines.push(line);
        const shown = lines.slice(0, 3);
        const lh = 21;
        const startY = cy + cellSize / 2 - ((shown.length - 1) * lh) / 2 - 4;
        shown.forEach((l, li) => {
          ctx.fillText(l, cx + cellSize / 2, startY + li * lh);
        });
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      }
    }
  });

  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = `${chart.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${chart.year}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

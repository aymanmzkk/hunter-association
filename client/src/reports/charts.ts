import { Chart, ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Legend, LinearScale, LineController, LineElement, PointElement, Title, Tooltip, Filler, type ChartConfiguration } from 'chart.js';
import type { ReportChart } from '../types';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, Legend, LinearScale, LineController, LineElement, PointElement, Title, Tooltip, Filler);

/** Print-safe palette (report pages are always light). */
export const REPORT_COLORS = ['#c52038', '#2e8a3f', '#2a77a8', '#c77a12', '#a33a8c', '#0b0b0d', '#34529a', '#8a8580'];

export function chartConfig(c: ReportChart, opts: { animate?: boolean; forPrint?: boolean } = {}): ChartConfiguration {
  const doughnut = c.type === 'doughnut';
  const horizontal = c.type === 'horizontalBar';
  const ink = '#2b2a26', grid = 'rgba(120,92,34,.15)';
  return {
    type: doughnut ? 'doughnut' : c.type === 'line' ? 'line' : 'bar',
    data: {
      labels: c.labels,
      datasets: c.datasets.map((d, i) => ({
        label: d.label,
        data: d.data,
        backgroundColor: doughnut ? c.labels.map((_, j) => REPORT_COLORS[j % REPORT_COLORS.length]) : c.type === 'line' ? `${REPORT_COLORS[i]}22` : REPORT_COLORS[i % REPORT_COLORS.length],
        borderColor: doughnut ? '#ffffff' : REPORT_COLORS[i % REPORT_COLORS.length],
        borderWidth: doughnut ? 2 : c.type === 'line' ? 2.5 : 0,
        borderRadius: doughnut || c.type === 'line' ? 0 : 4,
        fill: c.type === 'line',
        tension: 0.3,
        pointRadius: 3,
        maxBarThickness: 34,
      })),
    },
    options: {
      responsive: false,
      animation: opts.animate ? undefined : false,
      devicePixelRatio: opts.forPrint ? 2 : undefined,
      indexAxis: horizontal ? 'y' : 'x',
      cutout: doughnut ? '58%' : undefined,
      plugins: {
        legend: { display: doughnut || c.datasets.length > 1, position: doughnut ? 'right' : 'bottom', labels: { color: ink, font: { size: 12 }, boxWidth: 12 } },
        title: { display: false },
      },
      scales: doughnut ? {} : {
        x: { ticks: { color: ink, font: { size: 11 }, precision: 0 }, grid: { color: horizontal ? grid : 'transparent' }, beginAtZero: true },
        y: { ticks: { color: ink, font: { size: 11 }, precision: 0 }, grid: { color: horizontal ? 'transparent' : grid }, beginAtZero: true },
      },
    } as ChartConfiguration['options'],
  };
}

/** Renders a chart off-screen and returns a PNG data URL for pdfmake. */
export function chartToImage(c: ReportChart, width = 900, height = 420): string {
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
  const chart = new Chart(ctx, {
    ...chartConfig(c, { forPrint: true }),
    plugins: [{ id: 'bg', beforeDraw: (ch) => { const x = ch.ctx; x.save(); x.fillStyle = '#fff'; x.fillRect(0, 0, ch.width, ch.height); x.restore(); } }],
  });
  const url = chart.toBase64Image('image/png');
  chart.destroy();
  return url;
}

export const chartHasData = (c: ReportChart) => c.datasets.some((d) => d.data.some((v) => v > 0));

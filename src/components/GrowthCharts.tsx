import { useEffect, useRef } from 'react';
import {
  ArcElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import type { GrowthChartData } from '../types/auth';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
);

interface GrowthChartsProps {
  growth: GrowthChartData;
}

export function GrowthCharts({ growth }: GrowthChartsProps) {
  const lineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const donutCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lineCanvas = lineCanvasRef.current;
    const donutCanvas = donutCanvasRef.current;

    let lineChart: Chart | null = null;
    let donutChart: Chart | null = null;

    if (lineCanvas) {
      const ctx = lineCanvas.getContext('2d');
      if (ctx) {
        const gradient = ctx.createLinearGradient(0, 0, 0, 240);
        gradient.addColorStop(0, 'rgba(6, 182, 212, 0.34)');
        gradient.addColorStop(0.55, 'rgba(79, 70, 229, 0.16)');
        gradient.addColorStop(1, 'rgba(11, 10, 42, 0.0)');

        lineChart = new Chart(ctx, {
          type: 'line',
          data: {
            labels: growth.monthLabels,
            datasets: [
              {
                label: 'Points Earned',
                data: growth.monthlyPoints,
                borderColor: '#22D3EE',
                backgroundColor: gradient,
                borderWidth: 2.5,
                fill: true,
                tension: 0.36,
                pointBackgroundColor: '#4F46E5',
                pointBorderColor: '#FFFFFF',
                pointBorderWidth: 2,
                pointRadius: 4,
                pointHoverRadius: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: prefersReduced ? false : { duration: 700 },
            plugins: {
              legend: { display: false },
              tooltip: {
                backgroundColor: 'rgba(11, 10, 42, 0.94)',
                borderColor: 'rgba(6, 182, 212, 0.45)',
                borderWidth: 1,
                titleColor: '#FFFFFF',
                bodyColor: '#E0E7FF',
                padding: 10,
                displayColors: false,
                callbacks: {
                  label: (context) => `+${context.parsed.y ?? 0} pts`,
                },
              },
            },
            scales: {
              x: {
                grid: { color: 'rgba(255, 255, 255, 0.06)' },
                ticks: { color: 'rgba(224, 231, 255, 0.78)', font: { family: 'Poppins', size: 11 } },
              },
              y: {
                beginAtZero: true,
                grid: { color: 'rgba(255, 255, 255, 0.06)' },
                ticks: { color: 'rgba(224, 231, 255, 0.72)', font: { family: 'Poppins', size: 11 } },
              },
            },
          },
        });
      }
    }

    if (donutCanvas) {
      const ctx = donutCanvas.getContext('2d');
      if (ctx) {
        donutChart = new Chart(ctx, {
          type: 'doughnut',
          data: {
            labels: growth.eventTypeLabels,
            datasets: [
              {
                data: growth.eventTypeCounts,
                backgroundColor: ['#4F46E5', '#06B6D4', '#818CF8'],
                borderColor: 'rgba(11, 10, 42, 0.85)',
                borderWidth: 3,
                hoverOffset: 6,
              },
            ],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            animation: prefersReduced ? false : { duration: 700 },
            plugins: {
              legend: {
                position: 'bottom',
                labels: {
                  color: 'rgba(224, 231, 255, 0.88)',
                  padding: 16,
                  usePointStyle: true,
                  pointStyle: 'circle',
                  font: { family: 'Poppins', size: 12 },
                },
              },
              tooltip: {
                backgroundColor: 'rgba(11, 10, 42, 0.94)',
                borderColor: 'rgba(129, 140, 248, 0.45)',
                borderWidth: 1,
                titleColor: '#FFFFFF',
                bodyColor: '#E0E7FF',
                padding: 10,
              },
            },
          },
        });
      }
    }

    return () => {
      lineChart?.destroy();
      donutChart?.destroy();
    };
  }, [growth]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* 6-Month Points Area Chart */}
      <div className="ss-glass-card rounded-2xl p-6 lg:col-span-7">
        <div className="mb-4 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-white">Points Earned (Last 6 Months)</h3>
            <p className="mt-0.5 text-xs text-indigo-200/75">
              Monthly XP progression across events, teams, and bonuses
            </p>
          </div>
          <span className="text-xs font-medium text-[#22D3EE] tabular-nums">6-Month Trend</span>
        </div>
        <div className="relative h-64 w-full">
          <canvas ref={lineCanvasRef} aria-label="Line chart of points earned over the last 6 months" />
        </div>
      </div>

      {/* Participation by Event Type Donut Chart */}
      <div className="ss-glass-card rounded-2xl p-6 lg:col-span-5">
        <div className="mb-4">
          <h3 className="text-base font-semibold text-white">Participation by Event Type</h3>
          <p className="mt-0.5 text-xs text-indigo-200/75">
            Distribution across hackathons, ideathons, and summits
          </p>
        </div>
        <div className="relative h-64 w-full">
          <canvas ref={donutCanvasRef} aria-label="Donut chart of participation by event type" />
        </div>
      </div>
    </div>
  );
}

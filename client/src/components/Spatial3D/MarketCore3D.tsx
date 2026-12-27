import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import type { StockData } from '../../types';

interface MarketCore3DProps {
  allStocks?: StockData[];
  gainers: number;
  losers: number;
  total: number;
  adRatio: string;
}

interface BucketDef {
  id: string;
  label: string;
  shortLabel: string;
  tone: 'bear' | 'neutral' | 'bull';
  min: number;
  max: number;
}

const BUCKETS: BucketDef[] = [
  { id: 'crash', label: '≤ -3%', shortLabel: '≤-3%', tone: 'bear', min: -Infinity, max: -3 },
  { id: 'drop', label: '-3% to -1.5%', shortLabel: '-3..-1.5', tone: 'bear', min: -3, max: -1.5 },
  { id: 'slip', label: '-1.5% to -0.2%', shortLabel: '-1.5..0', tone: 'bear', min: -1.5, max: -0.2 },
  { id: 'flat', label: 'Flat (-0.2%..+0.2%)', shortLabel: 'FLAT', tone: 'neutral', min: -0.2, max: 0.2 },
  { id: 'edge', label: '+0.2% to +1.5%', shortLabel: '0..+1.5', tone: 'bull', min: 0.2, max: 1.5 },
  { id: 'rally', label: '+1.5% to +3%', shortLabel: '+1.5..3', tone: 'bull', min: 1.5, max: 3 },
  { id: 'surge', label: '≥ +3%', shortLabel: '≥+3%', tone: 'bull', min: 3, max: Infinity },
];

export function MarketCore3D({ allStocks = [], gainers, losers, total, adRatio }: MarketCore3DProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const distribution = useMemo(() => {
    const counts = BUCKETS.map(() => 0);
    for (const s of allStocks) {
      if (!s || s.indexName === 'INDEX') continue;
      const pct = s.changePercent ?? 0;
      for (let i = 0; i < BUCKETS.length; i++) {
        const b = BUCKETS[i];
        if (pct >= b.min && pct < b.max) {
          counts[i]++;
          break;
        }
      }
    }
    const maxCount = Math.max(...counts, 1);
    return BUCKETS.map((b, i) => ({
      ...b,
      count: counts[i],
      heightPct: Math.max(8, Math.round((counts[i] / maxCount) * 100)),
    }));
  }, [allStocks]);

  const bullPct = total > 0 ? ((gainers / total) * 100).toFixed(1) : '50.0';
  const bearPct = total > 0 ? ((losers / total) * 100).toFixed(1) : '50.0';
  const isBull = gainers >= losers;
  const activeBucket = hoveredIdx !== null ? distribution[hoveredIdx] : null;

  return (
    <div className="pulse-stage-shell">
      {/* Top Status Strip */}
      <div className="pulse-stage-head">
        <div className="spatial-core-top-pill">
          <span className={`spatial-regime-dot ${isBull ? 'bull' : 'bear'}`} />
          <span>{isBull ? 'BULLISH ORDER FLOW' : 'BEARISH DISTRIBUTION'}</span>
        </div>
        <span className="pulse-stage-caption font-mono tabular-nums">
          {activeBucket
            ? `${activeBucket.label}: ${activeBucket.count} stocks`
            : 'LIVE NSE RETURN DISTRIBUTION'}
        </span>
      </div>

      {/* Live Equity Return Distribution Histogram */}
      <div className="pulse-histogram-wrap">
        <div className="pulse-grid-lines" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>

        <div className="pulse-bars-row">
          {distribution.map((b, idx) => (
            <div
              key={b.id}
              className={`pulse-bar-col ${hoveredIdx === idx ? 'is-hovered' : ''}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <span className="pulse-bar-count font-mono tabular-nums">{b.count}</span>
              <div className="pulse-bar-slot">
                <motion.div
                  className={`pulse-bar-fill ${b.tone}`}
                  initial={{ height: '8%' }}
                  animate={{ height: `${b.heightPct}%` }}
                  transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                />
              </div>
              <span className="pulse-bar-label font-mono">{b.shortLabel}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Clean Telemetry Chips (Zero Overlap) */}
      <div className="spatial-core-bottom-metrics font-mono tabular-nums">
        <div className="spatial-metric-chip bull">
          <span className="label">ADVANCING</span>
          <strong>{gainers} ({bullPct}%)</strong>
        </div>
        <div className="spatial-metric-chip center">
          <span className="label">A/D RATIO</span>
          <strong>{adRatio}</strong>
        </div>
        <div className="spatial-metric-chip bear">
          <span className="label">DECLINING</span>
          <strong>{losers} ({bearPct}%)</strong>
        </div>
      </div>
    </div>
  );
}

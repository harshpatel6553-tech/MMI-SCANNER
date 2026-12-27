import React from 'react';
import { motion } from 'framer-motion';
import { Layers, TrendingUp, TrendingDown, Activity, ArrowUpRight } from 'lucide-react';
import { useDashboard } from '../../contexts/DashboardContext';
import type { StockData } from '../../types';
import { MarketCore3D } from './MarketCore3D';
import { TiltCard3D } from './TiltCard3D';
import { TopMoversWidget } from '../Widgets/TopMoversWidget';
import { SectorPulseWidget } from '../Widgets/SectorPulseWidget';
import { LiveNewsWidget } from '../Widgets/LiveNewsWidget';
import { WatchlistWidget } from '../Widgets/WatchlistWidget';
import { AdvanceDeclineWidget } from '../Widgets/AdvanceDeclineWidget';
import { AnimatedNumber } from '../common/AnimatedNumber';
import { audioAlerts } from '../../utils/audioAlerts';

interface SpatialOverviewProps {
  allStocks: StockData[];
  priceFlash: Map<string, 'up' | 'down'>;
  sectorData: Map<string, any>;
  stats: {
    total: number;
    gainers: number;
    losers: number;
    unchanged: number;
    advanceDeclineRatio: number;
  };
}

export function SpatialOverview({ allStocks, priceFlash, sectorData, stats }: SpatialOverviewProps) {
  const { preferences, setActiveTab } = useDashboard();

  const rawRatio =
    stats.advanceDeclineRatio ??
    (stats.losers > 0 ? stats.gainers / stats.losers : stats.gainers > 0 ? Infinity : 1);
  const adRatio = isNaN(rawRatio) ? '1.00' : rawRatio === Infinity ? '∞' : rawRatio.toFixed(2);
  const gainerPct = stats.total > 0 ? ((stats.gainers / stats.total) * 100).toFixed(1) : '0.0';
  const loserPct = stats.total > 0 ? ((stats.losers / stats.total) * 100).toFixed(1) : '0.0';
  const unchPct = stats.total > 0 ? ((stats.unchanged / stats.total) * 100).toFixed(1) : '0.0';

  return (
    <div className="spatial-overview-root">
      {/* HERO 3D STAGE: Asymmetric 7 / 5 Spatial Layout */}
      <motion.section
        className="spatial-hero-grid"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
      >
        {/* Left: Interactive 3D Market Pulse Core + Quick Launch */}
        <TiltCard3D intensity={3.2} className="spatial-hero-core-card">
          <div className="spatial-hero-copy">
            <div className="spatial-eyebrow-pill">
              <span className="telemetry-dot live" />
              <span>SPATIAL EQUITY INTELLIGENCE · NSE LIVE</span>
            </div>
            <h1 className="spatial-hero-headline">
              {stats.gainers >= stats.losers
                ? 'Liquidity Expanding Across Cash Equities'
                : 'Broad Market Rotation Under Pressure'}
            </h1>
            <p className="spatial-hero-sub">
              Real-time return distribution across <b className="tabular-nums">{stats.total}</b> tracked NSE equities. Hover bars to inspect live advancing and declining clusters.
            </p>
            <div className="spatial-hero-actions">
              <button
                type="button"
                className="spatial-cta-primary group"
                onClick={() => {
                  audioAlerts.playHapticClick();
                  setActiveTab('Heatmap');
                }}
              >
                <span>Launch Market Heatmap</span>
                <span className="spatial-cta-circle">
                  <ArrowUpRight size={14} />
                </span>
              </button>
              <button
                type="button"
                className="spatial-cta-ghost"
                onClick={() => {
                  audioAlerts.playHapticClick();
                  setActiveTab('Table');
                }}
              >
                <span>Open Screener Tape</span>
              </button>
            </div>
          </div>

          <MarketCore3D
            allStocks={allStocks}
            gainers={stats.gainers}
            losers={stats.losers}
            total={stats.total}
            adRatio={adRatio}
          />
        </TiltCard3D>

        {/* Right: 2x2 Spatial Telemetry Matrix */}
        {preferences.showStats && (
          <div className="spatial-kpi-matrix">
            <TiltCard3D intensity={6} className="spatial-kpi-card">
              <div className="spatial-kpi-top">
                <span className="spatial-kpi-label">
                  <Layers size={14} className="text-cyan-400" /> UNIVERSE
                </span>
                <span className="stat-badge-tag neutral">NSE CASH</span>
              </div>
              <div className="spatial-kpi-val font-mono tabular-nums">
                <AnimatedNumber value={stats.total} duration={0.7} />
              </div>
              <div className="spatial-kpi-foot">Active Nifty 500 + 50 feed</div>
            </TiltCard3D>

            <TiltCard3D intensity={6} className="spatial-kpi-card bull">
              <div className="spatial-kpi-top">
                <span className="spatial-kpi-label bull">
                  <TrendingUp size={14} /> ADVANCING
                </span>
                <span className="stat-badge-tag bull">{gainerPct}%</span>
              </div>
              <div className="spatial-kpi-val up font-mono tabular-nums">
                <AnimatedNumber value={stats.gainers} duration={0.7} />
              </div>
              <div className="stat-bar-track">
                <div className="stat-bar-fill bull" style={{ width: `${gainerPct}%` }} />
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={6} className="spatial-kpi-card bear">
              <div className="spatial-kpi-top">
                <span className="spatial-kpi-label bear">
                  <TrendingDown size={14} /> DECLINING
                </span>
                <span className="stat-badge-tag bear">{loserPct}%</span>
              </div>
              <div className="spatial-kpi-val down font-mono tabular-nums">
                <AnimatedNumber value={stats.losers} duration={0.7} />
              </div>
              <div className="stat-bar-track">
                <div className="stat-bar-fill bear" style={{ width: `${loserPct}%` }} />
              </div>
            </TiltCard3D>

            <TiltCard3D intensity={6} className="spatial-kpi-card">
              <div className="spatial-kpi-top">
                <span className="spatial-kpi-label">
                  <Activity size={14} /> NEUTRAL
                </span>
                <span className="stat-badge-tag neutral">{unchPct}%</span>
              </div>
              <div className="spatial-kpi-val font-mono tabular-nums">
                <AnimatedNumber value={stats.unchanged} duration={0.7} />
              </div>
              <div className="spatial-kpi-foot">A/D Ratio: {adRatio}</div>
            </TiltCard3D>
          </div>
        )}
      </motion.section>

      {/* BREADTH BAR */}
      {preferences.showAdvanceDecline && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08, ease: [0.32, 0.72, 0, 1] }}
        >
          <TiltCard3D intensity={2.5}>
            <AdvanceDeclineWidget stats={stats} />
          </TiltCard3D>
        </motion.div>
      )}

      {/* BENTO ROW 1 */}
      {(preferences.showTopMovers || preferences.showSectorPulse) && (
        <motion.div
          className="grid-2"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.14, ease: [0.32, 0.72, 0, 1] }}
        >
          {preferences.showTopMovers && (
            <TiltCard3D intensity={3.5}>
              <TopMoversWidget allStocks={allStocks} priceFlash={priceFlash} />
            </TiltCard3D>
          )}
          {preferences.showSectorPulse && (
            <TiltCard3D intensity={3.5}>
              <SectorPulseWidget sectorData={sectorData} />
            </TiltCard3D>
          )}
        </motion.div>
      )}

      {/* BENTO ROW 2 */}
      {(preferences.showLiveNews || preferences.showWatchlist) && (
        <motion.div
          className="grid-2"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.2, ease: [0.32, 0.72, 0, 1] }}
        >
          {preferences.showLiveNews && (
            <TiltCard3D intensity={3.5}>
              <LiveNewsWidget />
            </TiltCard3D>
          )}
          {preferences.showWatchlist && (
            <TiltCard3D intensity={3.5}>
              <WatchlistWidget allStocks={allStocks} priceFlash={priceFlash} />
            </TiltCard3D>
          )}
        </motion.div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, TrendingUp, Activity, DollarSign, PieChart, Briefcase, Star, Layers } from 'lucide-react';
import { useDashboard } from '../../contexts/DashboardContext';
import { useWatchlist } from '../../hooks/useWatchlist';
import { StockData } from '../../types';
import { fetchApi } from '../../utils/apiClient';
import { formatPrice, formatVolume } from '../../utils/formatters';
import { StockLogo } from '../common/StockLogo';
import { audioAlerts } from '../../utils/audioAlerts';

interface Fundamentals {
  marketCap: string;
  currentPrice: string;
  highLow: string;
  peRatio: string;
  bookValue: string;
  dividendYield: string;
  roce: string;
  roe: string;
  faceValue: string;
}

export function FundamentalsModal({ stocks }: { stocks: StockData[] }) {
  const { selectedStock, setSelectedStock } = useDashboard();
  const { isWatchlisted, toggle: toggleWatchlist } = useWatchlist();
  const [data, setData] = useState<Fundamentals | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const stockInfo = stocks.find(
    (s) => s.symbol === selectedStock || s.symbol.replace(/\s+/g, '') === (selectedStock || '').replace(/\s+/g, '')
  );

  useEffect(() => {
    if (!selectedStock) return;
    let isMounted = true;

    setLoading(true);
    setError('');
    setData(null);

    fetchApi(`/api/stocks/${encodeURIComponent(selectedStock)}/fundamentals`, { timeoutMs: 4500 })
      .then((res) => {
        if (!res.ok) throw new Error('Failed to fetch fundamentals');
        return res.json();
      })
      .then((d) => {
        if (isMounted) {
          setData(d);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [selectedStock]);

  const dayRangeSpan = stockInfo ? stockInfo.dayHigh - stockInfo.dayLow : 0;
  const dayPosPct =
    stockInfo && dayRangeSpan > 0
      ? Math.max(0, Math.min(100, ((stockInfo.price - stockInfo.dayLow) / dayRangeSpan) * 100))
      : 50;

  const w52Span =
    stockInfo && stockInfo.fiftyTwoWeekHigh && stockInfo.fiftyTwoWeekLow
      ? stockInfo.fiftyTwoWeekHigh - stockInfo.fiftyTwoWeekLow
      : 0;
  const w52PosPct =
    stockInfo && w52Span > 0 && stockInfo.fiftyTwoWeekLow !== undefined
      ? Math.max(0, Math.min(100, ((stockInfo.price - stockInfo.fiftyTwoWeekLow) / w52Span) * 100))
      : 50;

  const isUp = (stockInfo?.changePercent ?? 0) >= 0;
  const starred = selectedStock ? isWatchlisted(selectedStock) : false;

  return (
    <AnimatePresence>
      {selectedStock && (
        <motion.div
          className="inspector-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => setSelectedStock(null)}
        >
          <motion.aside
            className="inspector-drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', duration: 0.34, bounce: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="inspector-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <StockLogo symbol={selectedStock} name={stockInfo?.name} size={40} className="shrink-0" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <h2 className="inspector-symbol font-mono">{selectedStock}</h2>
                    {stockInfo?.sector && <span className="inspector-sector-pill">{stockInfo.sector}</span>}
                  </div>
                  <p className="inspector-company">{stockInfo?.name || 'NSE Security Telemetry'}</p>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  className={`inspector-icon-btn ${starred ? 'starred' : ''}`}
                  onClick={() => {
                    audioAlerts.playHapticClick();
                    toggleWatchlist(selectedStock);
                  }}
                  title={starred ? 'Remove from Watchlist' : 'Add to Watchlist'}
                >
                  <Star size={16} className={starred ? 'fill-amber-400 text-amber-400' : ''} />
                </button>
                <button
                  type="button"
                  className="inspector-icon-btn"
                  onClick={() => {
                    audioAlerts.playHapticClick();
                    setSelectedStock(null);
                  }}
                  title="Close Stock Inspector"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="inspector-body">
              {/* Live Tape Summary */}
              {stockInfo && (
                <div className="inspector-price-card">
                  <div className="inspector-price-top">
                    <div>
                      <span className="inspector-micro-label">Live Last Traded Price</span>
                      <div className="inspector-ltp font-mono tabular-nums">{formatPrice(stockInfo.price)}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className={`inspector-delta-pill font-mono tabular-nums ${isUp ? 'bull' : 'bear'}`}>
                        {stockInfo.change >= 0 ? '+' : '−'}
                        {Math.abs(stockInfo.change).toFixed(2)} ({stockInfo.changePercent >= 0 ? '+' : ''}
                        {stockInfo.changePercent.toFixed(2)}%)
                      </span>
                      <div className="inspector-session-meta font-mono tabular-nums">
                        {stockInfo.relativeVolume > 0 ? `RVol ${stockInfo.relativeVolume.toFixed(2)}x` : 'Live Session'}
                      </div>
                    </div>
                  </div>

                  {/* Intraday Range Meter */}
                  <div className="inspector-range-block">
                    <div className="inspector-range-labels font-mono tabular-nums">
                      <span>Day Low: ₹{stockInfo.dayLow.toFixed(2)}</span>
                      <span style={{ color: 'var(--text-2)' }}>{dayPosPct.toFixed(0)}% of Day Range</span>
                      <span>Day High: ₹{stockInfo.dayHigh.toFixed(2)}</span>
                    </div>
                    <div className="inspector-range-track">
                      <div
                        className={`inspector-range-fill ${isUp ? 'bull' : 'bear'}`}
                        style={{ width: `${dayPosPct}%` }}
                      />
                      <span
                        className={`inspector-range-thumb ${isUp ? 'bull' : 'bear'}`}
                        style={{ left: `${dayPosPct}%` }}
                      />
                    </div>
                  </div>

                  {/* 52-Week Range Meter */}
                  {w52Span > 0 && stockInfo.fiftyTwoWeekLow !== undefined && stockInfo.fiftyTwoWeekHigh !== undefined && (
                    <div className="inspector-range-block" style={{ marginTop: 10 }}>
                      <div className="inspector-range-labels font-mono tabular-nums">
                        <span>52W Low: ₹{stockInfo.fiftyTwoWeekLow.toFixed(2)}</span>
                        <span style={{ color: 'var(--text-2)' }}>{w52PosPct.toFixed(0)}% of 52W Range</span>
                        <span>52W High: ₹{stockInfo.fiftyTwoWeekHigh.toFixed(2)}</span>
                      </div>
                      <div className="inspector-range-track">
                        <div className="inspector-range-fill accent" style={{ width: `${w52PosPct}%` }} />
                        <span className="inspector-range-thumb accent" style={{ left: `${w52PosPct}%` }} />
                      </div>
                    </div>
                  )}

                  {/* Quick Session Metrics */}
                  <div className="inspector-mini-grid font-mono tabular-nums">
                    <div className="inspector-mini-cell">
                      <span>Open</span>
                      <b>{formatPrice(stockInfo.open)}</b>
                    </div>
                    <div className="inspector-mini-cell">
                      <span>Prev Close</span>
                      <b>{formatPrice(stockInfo.previousClose)}</b>
                    </div>
                    <div className="inspector-mini-cell">
                      <span>Volume</span>
                      <b>{formatVolume(stockInfo.volume)}</b>
                    </div>
                  </div>
                </div>
              )}

              {/* Fundamentals Section */}
              <div className="inspector-section-head">
                <Layers size={14} />
                <span>Fundamental Metrics</span>
              </div>

              {loading ? (
                <div className="inspector-fund-grid">
                  {Array.from({ length: 9 }).map((_, idx) => (
                    <div key={idx} className="inspector-skeleton-card" />
                  ))}
                </div>
              ) : error ? (
                <div className="inspector-empty-state">
                  Fundamentals feed unavailable for {selectedStock} right now. Live price & intraday telemetry remain active above.
                </div>
              ) : data ? (
                <div className="inspector-fund-grid">
                  <StatCard title="Market Cap" value={data.marketCap} icon={<Briefcase size={14} />} />
                  <StatCard title="Current Price" value={data.currentPrice} icon={<DollarSign size={14} />} />
                  <StatCard title="52W High/Low" value={data.highLow} icon={<TrendingUp size={14} />} />
                  <StatCard title="Stock P/E" value={data.peRatio} icon={<PieChart size={14} />} />
                  <StatCard title="ROCE" value={data.roce} icon={<Activity size={14} />} />
                  <StatCard title="ROE" value={data.roe} icon={<Activity size={14} />} />
                  <StatCard title="Book Value" value={data.bookValue} icon={<Briefcase size={14} />} />
                  <StatCard title="Dividend Yield" value={data.dividendYield} icon={<DollarSign size={14} />} />
                  <StatCard title="Face Value" value={data.faceValue} icon={<Briefcase size={14} />} />
                </div>
              ) : null}
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StatCard({ title, value, icon }: { title: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="inspector-stat-card">
      <div className="inspector-stat-label">
        <span style={{ opacity: 0.75 }}>{icon}</span>
        <span>{title}</span>
      </div>
      <div className="inspector-stat-val font-mono tabular-nums">{value || 'N/A'}</div>
    </div>
  );
}

import React, { useState, useEffect, useMemo } from 'react';
import { useDashboard, type UiTheme } from '../../contexts/DashboardContext';
import { CommandSearch } from '../Topbar/CommandSearch';
import { HeaderIndices } from '../Topbar/HeaderIndices';
import { ProfileDropdown } from '../Topbar/ProfileDropdown';
import { useIndices } from '../../hooks/useIndices';
import type { StockData } from '../../types';
import { ArrowRight, Volume2, VolumeX, Bell, Compass, Palette, SlidersHorizontal, Sparkles } from 'lucide-react';
import { isMarketOpen } from '../../utils/marketHours';
import { audioAlerts } from '../../utils/audioAlerts';
import { CyberIcon } from '../common/CyberIcon';

interface TopCommandIslandProps {
  allStocks: StockData[];
  alertCount?: number;
  onDemoAlert?: () => void;
}

const THEME_OPTIONS: Array<{ id: UiTheme; label: string; dotColor: string }> = [
  { id: 'liquidity', label: 'Liquidity', dotColor: '#2DD4BF' },
  { id: 'onyx', label: 'Dalal Onyx', dotColor: '#F59E0B' },
  { id: 'emerald', label: 'Emerald', dotColor: '#00F59B' },
];

export function TopCommandIsland({ allStocks, alertCount, onDemoAlert }: TopCommandIslandProps) {
  const {
    setSearchQuery,
    setSelectedStock,
    setActiveTab,
    isAlertPanelOpen,
    setIsAlertPanelOpen,
    theme,
    setTheme,
    isCustomizing,
    setIsCustomizing,
  } = useDashboard();
  const { nifty50, bankNifty, sensex, flashes } = useIndices(allStocks);
  const [time, setTime] = useState('');
  const [isMuted, setIsMuted] = useState(audioAlerts.getIsMuted());
  const [marketOpen, setMarketOpen] = useState(isMarketOpen());

  const handleSoundToggle = () => {
    const muted = audioAlerts.toggleMute();
    setIsMuted(muted);
    if (!muted) {
      audioAlerts.playBreakoutChime();
    }
  };

  const searchItems = useMemo(() => {
    const navCommands = [
      { id: 'nav-overview', title: 'Go to Command Hub', section: 'Suggestions' as const, tab: 'Overview' },
      { id: 'nav-table', title: 'Go to Market Screener Tape', section: 'Suggestions' as const, tab: 'Table' },
      { id: 'nav-heatmap', title: 'Go to Market Heatmap', section: 'Suggestions' as const, tab: 'Heatmap' },
      { id: 'nav-sectors', title: 'Go to Sector Pulse', section: 'Suggestions' as const, tab: 'Sectors' },
      { id: 'nav-technical', title: 'Go to Technical Screener', section: 'Suggestions' as const, tab: 'Technical' },
      { id: 'nav-watchlist', title: 'Go to My Watchlist', section: 'Suggestions' as const, tab: 'Watchlist' },
      { id: 'nav-news', title: 'Go to Live News Alpha', section: 'Suggestions' as const, tab: 'LiveNews' },
      { id: 'nav-paper', title: 'Go to Paper Desk', section: 'Suggestions' as const, tab: 'PaperTrading' },
    ].map((cmd) => ({
      id: cmd.id,
      title: cmd.title,
      section: cmd.section,
      icon: <Compass size={15} />,
      action: () => {
        audioAlerts.playHapticClick();
        setActiveTab(cmd.tab);
      },
    }));

    const actionCommands = [
      ...THEME_OPTIONS.map((t) => ({
        id: `theme-${t.id}`,
        title: `Switch Theme: ${t.label}`,
        section: 'Settings' as const,
        icon: <Palette size={15} />,
        action: () => {
          audioAlerts.playHapticClick();
          setTheme(t.id);
        },
      })),
      {
        id: 'clear',
        title: 'Clear Search Filter',
        section: 'Settings' as const,
        icon: <ArrowRight size={15} />,
        action: () => {
          audioAlerts.playHapticClick();
          setSearchQuery('');
        },
      },
    ];

    const stockItems = allStocks.map((stock) => ({
      id: stock.symbol,
      title: `${stock.symbol} - ${stock.name}`,
      section: (stock.sector || 'Stocks') as any,
      icon: <ArrowRight size={15} />,
      action: () => {
        audioAlerts.playHapticClick();
        setSelectedStock(stock.symbol);
      },
    }));

    return [...navCommands, ...actionCommands, ...stockItems];
  }, [allStocks, setSearchQuery, setSelectedStock, setActiveTab, setTheme]);

  useEffect(() => {
    const tick = () => {
      const istStr = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date());
      setTime(`${istStr} IST`);
    };
    tick();
    const intv = setInterval(tick, 1000);
    return () => clearInterval(intv);
  }, []);

  useEffect(() => {
    const intv = setInterval(() => setMarketOpen(isMarketOpen()), 10000);
    return () => clearInterval(intv);
  }, []);

  const advancers = allStocks.filter((s) => s.change >= 0).length;
  const total = allStocks.length || 1;
  const bullPct = Math.round((advancers / total) * 100);

  return (
    <header className="spatial-top-island-wrap">
      {/* Primary Top Command Pill */}
      <div className="spatial-top-island">
        <div className="spatial-island-left">
          <div
            className="spatial-brand-pill"
            onClick={() => {
              audioAlerts.playHapticClick();
              setActiveTab('Overview');
            }}
            title="Return to Command Hub"
          >
            <div className="spatial-brand-logo">
              <img src="/logo.jpg" alt="MMI" />
            </div>
            <div className="spatial-brand-copy">
              <span className="spatial-brand-name">MMI TERMINAL</span>
              <span className="spatial-brand-tag">NSE LIVE</span>
            </div>
          </div>

          <CommandSearch items={searchItems} />
        </div>

        <div className="spatial-island-right">
          <div className="theme-switcher" title="Switch Visual Theme">
            {THEME_OPTIONS.map((t) => (
              <button
                key={t.id}
                type="button"
                className={`theme-pill-btn ${theme === t.id ? 'active' : ''}`}
                onClick={() => {
                  audioAlerts.playHapticClick();
                  setTheme(t.id);
                }}
              >
                <span className="theme-swatch-dot" style={{ background: t.dotColor }} />
                <span className="theme-pill-label">{t.label}</span>
              </button>
            ))}
          </div>

          <div
            className="market-pill beast-sentiment-pill"
            title={`${advancers} advancers vs ${total - advancers} decliners`}
            style={{
              background: bullPct >= 50 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)',
              color: bullPct >= 50 ? 'var(--up)' : 'var(--down)',
              borderColor: bullPct >= 50 ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)',
              borderWidth: '1px',
              borderStyle: 'solid',
            }}
          >
            <CyberIcon name={bullPct >= 50 ? 'bull' : 'bear'} size={15} />
            <span className="tabular-nums font-mono" style={{ fontWeight: 700 }}>
              {bullPct}% {bullPct >= 50 ? 'BULL' : 'BEAR'}
            </span>
          </div>

          <div className={`market-pill ${marketOpen ? '' : 'closed'}`}>
            <span className={marketOpen ? 'dot-live' : 'dot-closed'} />
            <span>{marketOpen ? 'LIVE' : 'CLOSED'}</span>
          </div>

          <div className="clock tabular-nums hidden-tablet">{time}</div>

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              audioAlerts.playHapticClick();
              setIsCustomizing(!isCustomizing);
            }}
            title="Customize Spatial Grid"
          >
            <SlidersHorizontal size={15} />
          </button>

          <button
            type="button"
            className={`icon-btn ${!isMuted ? 'active-audio' : ''}`}
            onClick={handleSoundToggle}
            title={isMuted ? 'Enable Sound Alerts' : 'Mute Sound Alerts'}
          >
            {isMuted ? <VolumeX size={15} color="var(--text-3)" /> : <Volume2 size={15} color="var(--up)" />}
          </button>

          {onDemoAlert && (
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                audioAlerts.playHapticClick();
                onDemoAlert();
              }}
              title="Preview Alert Motion Graphics"
              style={{ color: 'var(--cyan)' }}
            >
              <Sparkles size={15} />
            </button>
          )}

          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              audioAlerts.playHapticClick();
              setIsAlertPanelOpen(!isAlertPanelOpen);
            }}
            title="Toggle Radar Alerts"
            style={{ position: 'relative' }}
          >
            {alertCount !== undefined && alertCount > 0 && (
              <span className="topbar-alert-badge tabular-nums">
                {alertCount > 99 ? '99+' : alertCount}
              </span>
            )}
            <Bell size={15} />
          </button>

          <ProfileDropdown compact={true} />
        </div>
      </div>

      {/* Dedicated Unclipped Live Index Ticker Strip */}
      <div className="spatial-index-ribbon">
        <HeaderIndices nifty50={nifty50} bankNifty={bankNifty} sensex={sensex} flashes={flashes} />
      </div>
    </header>
  );
}

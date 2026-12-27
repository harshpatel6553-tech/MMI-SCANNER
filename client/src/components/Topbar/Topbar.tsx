import React, { useState, useEffect, useMemo } from 'react';
import { useDashboard, type UiTheme } from '../../contexts/DashboardContext';
import { CommandSearch } from './CommandSearch';
import { HeaderIndices } from './HeaderIndices';
import { useIndices } from '../../hooks/useIndices';
import type { StockData } from '../../types';
import { ArrowRight, Volume2, VolumeX, Bell, Compass, Palette } from 'lucide-react';
import { isMarketOpen } from '../../utils/marketHours';
import { audioAlerts } from '../../utils/audioAlerts';
import { CyberIcon } from '../common/CyberIcon';

interface TopbarProps {
  allStocks: StockData[];
  alertCount?: number;
}

const THEME_OPTIONS: Array<{ id: UiTheme; label: string; dotColor: string }> = [
  { id: 'liquidity', label: 'Liquidity', dotColor: '#2DD4BF' },
  { id: 'onyx', label: 'Dalal Onyx', dotColor: '#F59E0B' },
  { id: 'emerald', label: 'Emerald', dotColor: '#00F59B' },
];

function getMarketCountdown(isOpen: boolean): string {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const ist = new Date(utc + 3600000 * 5.5);
  const curMins = ist.getHours() * 60 + ist.getMinutes();

  if (isOpen) {
    const closeMins = 15 * 60 + 30;
    const diff = closeMins - curMins;
    if (diff <= 0) return 'CLOSING NOW';
    const hrs = Math.floor(diff / 60);
    const mins = diff % 60;
    return hrs > 0 ? `CLOSES IN ${hrs}H ${mins}M` : `CLOSES IN ${mins}M`;
  }
  return 'OPENS AT 09:15 AM';
}

export function Topbar({ allStocks, alertCount }: TopbarProps) {
  const {
    setSearchQuery,
    setSelectedStock,
    setActiveTab,
    isAlertPanelOpen,
    setIsAlertPanelOpen,
    theme,
    setTheme,
  } = useDashboard();
  const { nifty50, bankNifty, sensex, flashes } = useIndices(allStocks);
  const [time, setTime] = useState('');
  const [isMuted, setIsMuted] = useState(audioAlerts.getIsMuted());

  const handleSoundToggle = () => {
    const muted = audioAlerts.toggleMute();
    setIsMuted(muted);
    if (!muted) {
      audioAlerts.playBreakoutChime();
    }
  };

  const searchItems = useMemo(() => {
    const navCommands = [
      { id: 'nav-overview', title: 'Go to Overview Dashboard', section: 'Suggestions' as const, tab: 'Overview' },
      { id: 'nav-table', title: 'Go to Market Screener Table', section: 'Suggestions' as const, tab: 'Table' },
      { id: 'nav-heatmap', title: 'Go to Market Heatmap', section: 'Suggestions' as const, tab: 'Heatmap' },
      { id: 'nav-sectors', title: 'Go to Sector Pulse', section: 'Suggestions' as const, tab: 'Sectors' },
      { id: 'nav-technical', title: 'Go to Technical Screener', section: 'Suggestions' as const, tab: 'Technical' },
      { id: 'nav-watchlist', title: 'Go to My Watchlist', section: 'Suggestions' as const, tab: 'Watchlist' },
      { id: 'nav-news', title: 'Go to Live News Alpha', section: 'Suggestions' as const, tab: 'LiveNews' },
      { id: 'nav-paper', title: 'Go to Paper Trading', section: 'Suggestions' as const, tab: 'PaperTrading' },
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

  const [marketOpen, setMarketOpen] = useState(isMarketOpen());
  useEffect(() => {
    const intv = setInterval(() => setMarketOpen(isMarketOpen()), 10000);
    return () => clearInterval(intv);
  }, []);

  const advancers = allStocks.filter((s) => s.change >= 0).length;
  const total = allStocks.length || 1;
  const bullPct = Math.round((advancers / total) * 100);

  return (
    <header className="topbar">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
        <HeaderIndices nifty50={nifty50} bankNifty={bankNifty} sensex={sensex} flashes={flashes} />
        <CommandSearch items={searchItems} />
      </div>

      <div className="topbar-right" style={{ flexShrink: 0 }}>
        {/* Live Theme Switcher */}
        <div className="theme-switcher" title="Switch terminal visual theme">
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

        {/* Dynamic Tape Sentiment Pill */}
        <div
          className="market-pill beast-sentiment-pill"
          title={`${advancers} advancers vs ${total - advancers} decliners`}
          style={{
            background: bullPct >= 50 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(244, 63, 94, 0.12)',
            color: bullPct >= 50 ? 'var(--up)' : 'var(--down)',
            borderColor: bullPct >= 50 ? 'rgba(16, 185, 129, 0.28)' : 'rgba(244, 63, 94, 0.28)',
            borderWidth: '1px',
            borderStyle: 'solid',
            display: 'flex',
            alignItems: 'center',
            gap: 6,
          }}
        >
          <CyberIcon name={bullPct >= 50 ? 'bull' : 'bear'} size={16} />
          <span className="tabular-nums" style={{ fontWeight: 700 }}>
            {bullPct}% {bullPct >= 50 ? 'BULL' : 'BEAR'}
          </span>
        </div>

        {/* Live Market Status Pill */}
        {marketOpen ? (
          <div className="market-pill">
            <span className="dot-live" />
            <span>LIVE · {getMarketCountdown(true)}</span>
          </div>
        ) : (
          <div className="market-pill closed">
            <span className="dot-closed" />
            <span>CLOSED · {getMarketCountdown(false)}</span>
          </div>
        )}

        {/* Digital Precision Clock */}
        <div className="clock tabular-nums">{time}</div>

        {/* Audio Alerts Synthesizer Toggle */}
        <div
          className={`icon-btn ${!isMuted ? 'active-audio' : ''}`}
          onClick={handleSoundToggle}
          title={isMuted ? 'Sound Alerts Muted - Click to Enable' : 'Sound Alerts Active - Click to Mute'}
          style={{ cursor: 'pointer', position: 'relative' }}
        >
          {isMuted ? <VolumeX size={16} color="var(--text-3)" /> : <Volume2 size={16} color="var(--up)" />}
        </div>

        {/* Live Alerts Drawer Button */}
        <div
          className="icon-btn"
          onClick={() => {
            audioAlerts.playHapticClick();
            setIsAlertPanelOpen(!isAlertPanelOpen);
          }}
          title="Toggle Radar Alerts Drawer"
          style={{ cursor: 'pointer', position: 'relative' }}
        >
          {alertCount !== undefined && alertCount > 0 && (
            <span className="topbar-alert-badge tabular-nums">
              {alertCount > 99 ? '99+' : alertCount}
            </span>
          )}
          <Bell size={16} />
        </div>
      </div>
    </header>
  );
}

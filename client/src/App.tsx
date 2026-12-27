import React, { useState, Suspense } from 'react';
import { SocketProvider } from './context/SocketContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardProvider, useDashboard } from './contexts/DashboardContext';
import { ThreeHorizonScene } from './components/Spatial3D/ThreeHorizonScene';
import { TopCommandIsland } from './components/Spatial3D/TopCommandIsland';
import { SpatialDock } from './components/Spatial3D/SpatialDock';
import { SpatialOverview } from './components/Spatial3D/SpatialOverview';
import { MarketTableWidget } from './components/Widgets/MarketTableWidget';

// Code-split dynamic imports for non-initial heavy tabs
const Heatmap = React.lazy(() => import('./components/Heatmap/Heatmap').then(m => ({ default: m.Heatmap })));
const SectorBreakdown = React.lazy(() => import('./components/SectorBreakdown/SectorBreakdown').then(m => ({ default: m.SectorBreakdown })));
const TechnicalScanner = React.lazy(() => import('./components/TechnicalScanner/TechnicalScanner').then(m => ({ default: m.TechnicalScanner })));
const LiveNewsFeed = React.lazy(() => import('./components/LiveNewsFeed/LiveNewsFeed').then(m => ({ default: m.LiveNewsFeed })));
const EarningsResults = React.lazy(() => import('./components/EarningsResults/EarningsResults').then(m => ({ default: m.EarningsResults })));
const PaperTradingDashboard = React.lazy(() => import('./components/PaperTrading/PaperTradingDashboard').then(m => ({ default: m.PaperTradingDashboard })));
const AdminDashboard = React.lazy(() => import('./components/AdminDashboard/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const Login = React.lazy(() => import('./components/Login/Login'));
const Paywall = React.lazy(() => import('./components/Paywall/Paywall'));

import { AlertPanel } from './components/Alerts/AlertPanel';
import { AlertToast } from './components/Alerts/AlertToast';
import { useAlerts } from './hooks/useAlerts';
import { FundamentalsModal } from './components/FundamentalsModal/FundamentalsModal';
import { AnnouncementModal } from './components/Announcement/AnnouncementModal';
import { useStocks } from './hooks/useStocks';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MaintenanceCountdown, TARGET_LAUNCH_TIME } from './components/Maintenance/MaintenanceCountdown';
import { AIChat } from './components/AIChat/AIChat';

import { motion, AnimatePresence } from 'framer-motion';
import { audioAlerts } from './utils/audioAlerts';
import { CyberIcon } from './components/common/CyberIcon';

const TabLoadingFallback = () => (
  <div style={{
    minHeight: '400px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    color: 'var(--text-3)',
    fontSize: 13,
    letterSpacing: '0.05em'
  }}>
    <div style={{
      width: 24,
      height: 24,
      border: '2px solid rgba(0, 245, 155, 0.2)',
      borderTopColor: '#00f59b',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    }} />
    <span style={{ fontFamily: 'monospace' }}>INITIALIZING MODULE...</span>
  </div>
);

function getTabHeader(tab: string, advancers: number, decliners: number, total: number) {
  switch (tab) {
    case 'Overview':
      return {
        eyebrow: 'MACRO CASH & DERIVATIVES TELEMETRY',
        title: (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            {advancers >= decliners ? 'Cash Equities in Bullish Expansion' : 'Broad Market in Defensive Contraction'}
            <CyberIcon name={advancers >= decliners ? 'pulse_up' : 'pulse_down'} size={24} />
          </span>
        ),
        sub: (
          <>
            <b style={{ color: 'var(--up)', fontWeight: 700 }} className="tabular-nums">{advancers}▲</b> advancers vs{' '}
            <b style={{ color: 'var(--down)', fontWeight: 700 }} className="tabular-nums">{decliners}▼</b> decliners across{' '}
            <span className="tabular-nums" style={{ color: '#fff', fontWeight: 700 }}>{total}</span> tracked NSE equities - sub-second institutional volume scanner.
          </>
        )
      };
    case 'Table':
      return {
        eyebrow: 'EQUITY SCREENER',
        title: 'Market Screener Table',
        sub: (
          <>Real-time NSE multi-factor screener with volume spike detection, Day High/Low breaks, and relative volume telemetry.</>
        )
      };
    case 'Heatmap':
      return {
        eyebrow: 'VISUAL INTELLIGENCE',
        title: 'Market Heatmap',
        sub: (
          <>Treemap performance sized by volume and color-coded by real-time percentage change across sectors.</>
        )
      };
    case 'Sectors':
      return {
        eyebrow: 'SECTOR TELEMETRY',
        title: 'Sector Performance & Breadth',
        sub: (
          <>Sector rotation dynamics, advance/decline distribution, and cumulative volume pressure.</>
        )
      };
    case 'Technical':
      return {
        eyebrow: 'QUANT SIGNALS',
        title: 'Algorithmic Technical Screener',
        sub: (
          <>Automated detection for MACD weekly buy setups, RSI momentum, and EMA trend divergence.</>
        )
      };
    case 'Watchlist':
      return {
        eyebrow: 'PERSONAL MONITOR',
        title: 'My Monitored Equities',
        sub: (
          <>Fast-access customized watchlist with real-time price streaming and instant chart switching.</>
        )
      };
    case 'LiveNews':
      return {
        eyebrow: 'NEWS ALPHA WIRE',
        title: 'Real-Time Market News Alpha',
        sub: (
          <>Sub-second regulatory filings, corporate disclosures, block deal alerts & algorithmic sentiment scoring.</>
        )
      };
    case 'Results':
      return {
        eyebrow: 'CORPORATE DISCLOSURES',
        title: 'Earnings Results & Announcements',
        sub: (
          <>Live earnings declarations, quarterly profit margin beats/misses, and expected corporate reporting calendar.</>
        )
      };
    case 'PaperTrading':
      return {
        eyebrow: 'SIMULATION TERMINAL',
        title: 'Paper Trading Terminal',
        sub: (
          <>Simulated real-time trade execution with live LTP fills, automated margin accounting, and P&L tracking.</>
        )
      };
    case 'Admin':
      return {
        eyebrow: 'SYSTEM CONTROL',
        title: 'Admin Console & User Telemetry',
        sub: (
          <>Live active user sessions, subscription access tiers, and remote broadcast controls.</>
        )
      };
    default:
      return {
        eyebrow: tab.toUpperCase(),
        title: tab,
        sub: <>Real-time terminal view for {tab}.</>
      };
  }
}

function AppContent() {
  const { preferences, toggleWidget, resetPreferences, activeTab, isCustomizing, setIsCustomizing, searchQuery } = useDashboard();

  // Initialize WebSocket and fetch stocks
  const { allStocks, stats, sectorData, priceFlash } = useStocks({
    index: 'ALL', priceMin: 0, priceMax: 0, volumeMin: 0, search: searchQuery
  }, 'volume', 'desc');

  const { toasts, alertHistory, dismissToast, clearAll, triggerDemoAlert } = useAlerts(allStocks);

  const advancers = allStocks.filter(s => s.change >= 0).length;
  const decliners = allStocks.length - advancers;
  const bullRatio = allStocks.length > 0 ? advancers / allStocks.length : 0.55;

  return (
    <div className="app spatial-os-shell">
      {/* Live 3D Three.js WebGL Horizon */}
      <ThreeHorizonScene bullRatio={bullRatio} />
      <div className="beast-grain" />

      <div className="main spatial-main">
        {/* Detached Floating Top Command Island */}
        <TopCommandIsland allStocks={allStocks} alertCount={alertHistory.length} onDemoAlert={triggerDemoAlert} />

        <div className="content spatial-content">
          {activeTab !== 'Overview' && (() => {
            const head = getTabHeader(activeTab, advancers, decliners, allStocks.length);
            return (
              <div className="page-head">
                <div className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span className="telemetry-dot live" />
                  <span>{head.eyebrow} · {new Date().toLocaleDateString('en-US', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).toUpperCase()}</span>
                  <span style={{ fontSize: 10, fontWeight: 800, padding: '1px 6px', borderRadius: 4, background: 'rgba(255,255,255,0.06)', color: 'var(--cyan)' }}>
                    SPATIAL STREAM
                  </span>
                </div>
                <div className="page-title" style={{ letterSpacing: '-0.025em' }}>
                  {head.title}
                </div>
                <div className="page-sub">
                  {head.sub}
                </div>
              </div>
            );
          })()}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, scale: 0.98, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.985, y: -10 }}
              transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
              style={{ width: '100%' }}
            >
              <Suspense fallback={<TabLoadingFallback />}>
                {activeTab === 'Overview' && (
                  <SpatialOverview
                    allStocks={allStocks}
                    priceFlash={priceFlash}
                    sectorData={sectorData}
                    stats={stats}
                  />
                )}

                {activeTab === 'Table' && <MarketTableWidget fullView={true} />}
                {activeTab === 'Heatmap' && <Heatmap stocks={allStocks} />}
                {activeTab === 'Sectors' && <SectorBreakdown sectorData={sectorData} />}
                {activeTab === 'Technical' && <TechnicalScanner />}
                {activeTab === 'Watchlist' && <MarketTableWidget fullView={true} watchlistOnly={true} />}
                {activeTab === 'LiveNews' && <LiveNewsFeed />}
                {activeTab === 'Results' && <EarningsResults />}
                {activeTab === 'PaperTrading' && <PaperTradingDashboard />}
                {activeTab === 'Admin' && <AdminDashboard />}
              </Suspense>
            </motion.div>
          </AnimatePresence>

        </div>
      </div>

      {/* macOS / VisionOS Floating 3D Spring Dock */}
      <SpatialDock stockCount={allStocks.length} />

      {/* Alert Overlay Components: Pop-up toasts + Radar Alert Drawer */}
      <AlertPanel alerts={alertHistory} onClearAll={clearAll} onDemoAlert={triggerDemoAlert} />
      <FundamentalsModal stocks={allStocks} />
      <AlertToast toasts={toasts} onDismiss={dismissToast} />

      {/* AI Market Analyst — ARIA */}
      <AIChat />

      {/* Customize Panel */}
      {isCustomizing && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -8 }}
          className="beast-card"
          style={{
            position: 'fixed',
            top: 84,
            right: 24,
            padding: 18,
            width: 268,
            zIndex: 120,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h3 style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-1)', fontFamily: 'var(--font-display)' }}>
              Spatial Widgets
            </h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                onClick={() => {
                  audioAlerts.playHapticClick();
                  resetPreferences();
                }}
                style={{
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid var(--border-soft)',
                  color: 'var(--cyan)',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 9999,
                  cursor: 'pointer',
                }}
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setIsCustomizing(false)}
                aria-label="Close widget settings"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--text-3)',
                  fontSize: 15,
                  cursor: 'pointer',
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
          </div>
          {Object.entries(preferences).map(([key, value]) => (
            <div
              key={key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: 10,
                fontSize: 12.5,
                color: 'var(--text-2)',
              }}
            >
              <span style={{ fontWeight: 600 }}>{key.replace('show', '')}</span>
              <input
                type="checkbox"
                checked={value as boolean}
                onChange={() => {
                  audioAlerts.playHapticClick();
                  toggleWidget(key as keyof typeof preferences);
                }}
                style={{ cursor: 'pointer', accentColor: 'var(--up)' }}
              />
            </div>
          ))}
        </motion.div>
      )}
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading, isTrialExpired } = useAuth();

  if (loading) {
    return (
      <div style={{
        display: 'flex',
        height: '100vh',
        width: '100vw',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#04060c',
        color: '#00f59b',
        fontFamily: 'monospace',
        fontSize: '14px',
        letterSpacing: '0.1em'
      }}>
        INITIALIZING TERMINAL...
      </div>
    );
  }

  // Strictly block unauthenticated visitors - redirect directly to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Check trial expiration
  if (isTrialExpired) {
    return <Paywall />;
  }

  return <>{children}</>;
}

function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const [isUnlocked, setIsUnlocked] = useState(() => {
    return Date.now() >= TARGET_LAUNCH_TIME;
  });

  // Strict Total Lockdown: Auto-unlocks Tuesday Dec 29, 2026 at 09:30 AM IST
  if (!isUnlocked) {
    return <MaintenanceCountdown onUnlock={() => setIsUnlocked(true)} />;
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <SocketProvider>
      <AuthProvider>
        <DashboardProvider>
          <AnnouncementModal />
          <MaintenanceGate>
            <Suspense fallback={<TabLoadingFallback />}>
              <Routes>
                <Route path="/login" element={<Login />} />
                <Route path="/paywall" element={<Paywall />} />
                <Route path="/overview" element={<Navigate to="/" replace />} />
                <Route path="/" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/table" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/heatmap" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/sectors" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/technical" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/watchlist" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/news" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/results" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/papertrading" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="/admin" element={<ProtectedRoute><AppContent /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </MaintenanceGate>
        </DashboardProvider>
      </AuthProvider>
    </SocketProvider>
  );
}





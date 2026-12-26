import { createPortal } from 'react-dom';
import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, AlertCircle, ArrowDownRight, ArrowUpRight, BarChart3, Bell, Bot, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, Eye, EyeOff, Flame, FlaskConical, Gauge, Globe2, Home, KeyRound, Landmark, LogIn, LogOut, Moon, Newspaper, Search, Send, ShieldAlert, Sparkles, Sun, Target, TrendingUp, UserCog, Users, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CandlestickSeries, createChart, createSeriesMarkers, LineStyle, type CandlestickData, type IChartApi, type ISeriesApi, type UTCTimestamp } from 'lightweight-charts';
import './styles.css';

type Risk = 'medium' | 'high';
type Timeframe = '1m' | '5m' | '10m' | '15m' | '1h' | '2h' | '4h' | '1d';
type Side = 'LONG' | 'SHORT';
type ExitMode = 'strategy-defined' | 'balanced' | 'quick' | 'extended';
type TradeSetupType = 'compression-breakout' | 'liquidity-sweep-reversal' | 'vwap-reclaim' | 'trend-pullback' | 'momentum-ignition';
type Ticker = { symbol: string; price: number; change24h: number; quoteVolume: number; eventTime: number };
type ChartCandle = { openTime: number; open: number; high: number; low: number; close: number; volume: number; closeTime: number };
type SymbolInfo = { symbol: string; baseAsset: string; quoteAsset: string };
type MarketMode = 'spot' | 'futures';
type ExecutionVenueMode = MarketMode | 'both';
type StrategyMarketScope = 'spot' | 'futures' | 'all';
type Strategy = { id: string; name: string; risk: Risk; marketScope?: StrategyMarketScope; description: string };
type ScanProgress = {
  running: boolean;
  cycleId: number;
  startedAt: number | null;
  updatedAt: number | null;
  completedAt: number | null;
  total: number;
  completed: number;
  percent: number;
  remainingPercent: number;
  currentMarket: MarketMode | null;
  currentTimeframe: Timeframe | null;
  currentSymbol: string | null;
  generated: number;
  accepted: number;
  rejected: number;
};
type DashboardPayload = {
  stats: Stat[];
  liveSignals: number;
  totalSignals: number;
  monitored: number;
  monitoredSpot: number;
  monitoredFutures: number;
  availableSpot: number;
  availableFutures: number;
  selectedStrategies: number;
  marketScope: StrategyMarketScope;
  exchange: string;
  scanProgress: ScanProgress;
};
type Signal = {
  id: number;
  sourceSignalId?: number;
  market: MarketMode;
  strategyId: string;
  strategyName: string;
  symbol: string;
  timeframe: Timeframe;
  side: Side;
  exitMode: ExitMode;
  entry: number;
  takeProfit: number;
  stopLoss: number;
  expectedProfitPct: number;
  riskPct: number;
  openedAt: number;
  plannedExitAt: number;
  status: 'OPEN' | 'WIN' | 'LOSS';
  confidence: number;
  reason: string;
  setupType?: TradeSetupType;
  setupScore?: number;
  volumeScore?: number;
  structureScore?: number;
  entryZoneLow?: number;
  entryZoneHigh?: number;
  stopLossReason?: string;
  takeProfitReason?: string;
  invalidationReason?: string;
  executionMode?: 'test' | 'live';
  executionVenueLabel?: string;
  executionLeverage?: number | null;
  executionMarginMode?: 'isolated' | 'cross' | null;
  executionStatus?: 'pending' | 'rejected' | 'test_accepted' | 'test_failed' | 'live_accepted' | 'live_failed' | 'blocked';
  executionNotes?: string[];
  ledgerSimulationStatus?: 'accepted' | 'rejected';
  ledgerSimulationNotes?: string[];
  ledgerPnlEligible?: boolean;
  ledgerStrategyLedgerEligible?: boolean;
  ledgerStartingCapitalUsdt?: number;
  ledgerAvailableCapitalUsdt?: number;
  ledgerAllocationUsdt?: number;
  ledgerNotionalUsdt?: number;
  ledgerQuantity?: number;
  ledgerEstimatedFeeUsdt?: number;
  ledgerEstimatedSlippageUsdt?: number;
  ledgerRiskAmountUsdt?: number;
  ledgerRiskPctOfCapital?: number;
  ledgerMinNotionalUsdt?: number;
  ledgerNormalizedEntry?: number;
  ledgerNormalizedTakeProfit?: number;
  ledgerNormalizedStopLoss?: number;
  closedAt?: number;
  closePrice?: number;
  binanceCloseOrderId?: string;
  binanceTakeProfitOrderId?: string;
  binanceStopLossOrderId?: string;
  binanceRealizedPnlUsdt?: number;
  binanceRoiPct?: number;
  binancePnlReadAt?: number;
  binancePnlSource?: string;
};
type Stat = {
  strategyId: string;
  name: string;
  risk: Risk;
  wins: number;
  losses: number;
  live: number;
  total: number;
  winRate: number;
  winLong: number;
  winShort: number;
  lossLong: number;
  lossShort: number;
  openLong: number;
  openShort: number;
};
type Notification = { id: number; time: number; title: string; message: string; level: 'info' | 'win' | 'loss' };
type LedgerSimulationSettings = {
  enabled: boolean;
  startingCapitalUsdt: number;
  spotCapitalUsdt: number;
  futuresCapitalUsdt: number;
  reserveRatio: number;
  spotReserveRatio: number;
  futuresReserveRatio: number;
  maxOpenTrades: number;
  spotMaxOpenTrades: number;
  futuresMaxOpenTrades: number;
  minNotionalUsdt: number;
  spotMinNotionalUsdt: number;
  futuresMinNotionalUsdt: number;
  spotMinQuoteVolumeUsdt: number;
  futuresMinQuoteVolumeUsdt: number;
  allocationMethod: 'equal' | 'available';
  riskPerTradePct: number;
  spotFeePct: number;
  futuresFeePct: number;
  slippagePct: number;
  futuresLeverage: number;
  marketScope: 'spot' | 'futures' | 'both';
  allowedDirection: 'both' | 'long-only' | 'short-only';
  maxSameDirectionOpen: number;
  maxSameMarketDirectionOpen: number;
  maxSameBaseAssetOpen: number;
};
type LedgerSimulationSnapshot = {
  startingCapital: number;
  currentCapital: number;
  deployableCapital: number;
  committedCapital: number;
  availableCapital: number;
  openAccepted: number;
  spot?: LedgerVenueSimulationSnapshot;
  futures?: LedgerVenueSimulationSnapshot;
};
type LedgerVenueSimulationSnapshot = Omit<LedgerSimulationSnapshot, 'spot' | 'futures'>;
const defaultLedgerSimulationSettings: LedgerSimulationSettings = {
  enabled: true,
  startingCapitalUsdt: 100,
  spotCapitalUsdt: 50,
  futuresCapitalUsdt: 50,
  reserveRatio: 0,
  spotReserveRatio: 0,
  futuresReserveRatio: 0,
  maxOpenTrades: 1,
  spotMaxOpenTrades: 1,
  futuresMaxOpenTrades: 1,
  minNotionalUsdt: 5,
  spotMinNotionalUsdt: 5,
  futuresMinNotionalUsdt: 5,
  spotMinQuoteVolumeUsdt: 0,
  futuresMinQuoteVolumeUsdt: 0,
  allocationMethod: 'available',
  riskPerTradePct: 100,
  spotFeePct: 0.2,
  futuresFeePct: 0.1,
  slippagePct: 0,
  futuresLeverage: 1,
  marketScope: 'both',
  allowedDirection: 'both',
  maxSameDirectionOpen: 1,
  maxSameMarketDirectionOpen: 1,
  maxSameBaseAssetOpen: 1
};
type LedgerNumberField =
  | 'spotCapitalUsdt'
  | 'spotMaxOpenTrades'
  | 'spotMinNotionalUsdt'
  | 'futuresCapitalUsdt'
  | 'futuresMaxOpenTrades'
  | 'futuresMinNotionalUsdt'
  | 'futuresLeverage';
const ledgerDirectionOptions: { value: LedgerSimulationSettings['allowedDirection']; label: string }[] = [
  { value: 'both', label: 'Both' },
  { value: 'long-only', label: 'Long only' },
  { value: 'short-only', label: 'Short only' }
];
const ledgerMarketScopeOptions: { value: LedgerSimulationSettings['marketScope']; label: string }[] = [
  { value: 'both', label: 'Spot + Futures' },
  { value: 'spot', label: 'Spot only' },
  { value: 'futures', label: 'Futures only' }
];
const defaultLedgerSimulationSnapshot = (settings = defaultLedgerSimulationSettings): LedgerSimulationSnapshot => {
  const spotDeployable = settings.spotCapitalUsdt * (1 - settings.spotReserveRatio / 100);
  const futuresDeployable = settings.futuresCapitalUsdt * (1 - settings.futuresReserveRatio / 100);
  return {
    startingCapital: settings.startingCapitalUsdt,
    currentCapital: settings.startingCapitalUsdt,
    deployableCapital: spotDeployable + futuresDeployable,
    committedCapital: 0,
    availableCapital: spotDeployable + futuresDeployable,
    openAccepted: 0,
    spot: {
      startingCapital: settings.spotCapitalUsdt,
      currentCapital: settings.spotCapitalUsdt,
      deployableCapital: spotDeployable,
      committedCapital: 0,
      availableCapital: spotDeployable,
      openAccepted: 0
    },
    futures: {
      startingCapital: settings.futuresCapitalUsdt,
      currentCapital: settings.futuresCapitalUsdt,
      deployableCapital: futuresDeployable,
      committedCapital: 0,
      availableCapital: futuresDeployable,
      openAccepted: 0
    }
  };
};
type TradeChartTrade = {
  id: number;
  symbol: string;
  strategyName: string;
  status: 'OPEN' | 'WIN' | 'LOSS';
  side: Side;
  market: MarketMode;
  timeframe: Timeframe;
  openedAt: number;
  closedAt?: number;
  entry: number;
  takeProfit?: number;
  stopLoss?: number;
  expectedProfitPct: number;
  riskPct: number;
  pnl?: number;
  pnlLabel?: string;
};
type AccessRequest = {
  id: string;
  userId: string;
  name: string;
  username: string;
  password?: string;
  email: string;
  telegram: string;
  phone: string;
  status: 'pending' | 'approved' | 'rejected';
  enabled: boolean;
  approvedAt?: number;
  telegramNotificationsEnabled: boolean;
  role?: 'admin' | 'user';
};
type AuthSessionUser =Omit<AccessRequest, 'id' | 'password'> & {
  id: string;
  role: 'admin' | 'user';
};
type TelegramSubscriber = {
  accountId: string;
  role: 'admin' | 'user';
  displayName: string;
  telegramUsername: string;
  chatId: string | null;
  notificationsEnabled: boolean;
  enabled: boolean;
  selectedStrategies: string[];
  selectedTimeframes: Timeframe[];
  selectedMarkets: MarketMode[];
  acceptedLive: boolean;
  acceptedShadow: boolean;
  linked: boolean;
};
type Page = 'home' | 'dashboard' | 'auto-trade';
type MarketFamily = 'crypto' | 'us-stocks' | 'saudi-stocks';
type Theme = 'light' | 'dark' | 'black';
type ThemeStyle = '1' | '2' | '3' | '4';
type PerformanceRange = '24h' | '7d' | '30d' | '90d' | 'all' | 'custom';
  type BinanceConnection = {
  connected: boolean;
  saved: boolean;
  updatedAt: number | null;
  verifiedAt: number | null;
  keyFingerprint: string | null;
  statusText: string;
};

type BinanceWalletSummary = {
  ok: boolean;
  connected: boolean;
  updatedAt: number | null;
  assetCount: number;
  totalValueUsdt: number;
  futuresTotalUsdt: number;
  futuresAvailableUsdt: number;
  futuresBalances?: { asset: string; free: number; locked: number; total: number; priceUsdt: number; valueUsdt: number; change24hPct: number }[];
  pnl24hUsdt: number;
  pnl24hPct: number;
  balances: {
    asset: string;
    free: number;
    locked: number;
    total: number;
    priceUsdt: number;
    valueUsdt: number;
    change24hPct: number;
  }[];
};

type BinanceSpotHistoryResponse = {
  ok: boolean;
  connected: boolean;
  syncing: boolean;
  lastSyncAt: number | null;
  lastError: string | null;
  count: number;
  trades: { key: string; symbol: string; id: number; orderId: number; side: 'BUY' | 'SELL'; price: number; qty: number; quoteQty: number; commission: number; commissionAsset: string; time: number }[];
};
type BinanceFuturesHistoryResponse = {
  ok: boolean;
  connected: boolean;
  syncing: boolean;
  lastSyncAt: number | null;
  lastError: string | null;
  count: number;
  trades: { key: string; symbol: string; id: number; orderId: number; side: 'BUY' | 'SELL'; positionSide: string; price: number; qty: number; quoteQty: number; commission: number; commissionAsset: string; realizedPnl: number; time: number }[];
};
type LivePortfolioLedgerResponse = {
  ok: boolean;
  source?: string;
  lastSyncAt?: number;
  summary: {
    startingBalance: number;
    currentCapital: number;
    openPnl: number;
    closedPnl: number;
    netPnl: number;
    generatedCount: number;
    acceptedCount: number;
    rejectedCount: number;
    openCount: number;
    closedCount: number;
    bestTrade: SignalTradeRow | null;
    worstTrade: SignalTradeRow | null;
    longCount: number;
    shortCount: number;
    spotCount: number;
    futuresCount: number;
  };
  filterCounts: {
    statusAll: number;
    open: number;
    closed: number;
    win: number;
    loss: number;
    sideAll: number;
    long: number;
    short: number;
    marketAll: number;
    spot: number;
    futures: number;
  };
  accepted: {
    total: number;
    page: number;
    pageSize: number;
    rows: (SignalTradeRow & {
      executionStatus?: Signal['executionStatus'];
      allocationAmount?: number;
      allocationPct?: number;
    })[];
  };
  rejected: {
    total: number;
    rows: PortfolioRejectedViewRow[];
  };
};

type LivePortfolioSummaryResponse = {
  ok: boolean;
  summary: {
    startingBalance: number;
    currentCapital: number;
    openPnl: number;
    closedPnl: number;
    netPnl: number;
    generatedCount: number;
    acceptedCount: number;
    rejectedCount: number;
    openCount: number;
    closedCount: number;
    longCount: number;
    shortCount: number;
    spotCount: number;
    futuresCount: number;
  };
  filterCounts: LivePortfolioLedgerResponse['filterCounts'];
};

type HomeIntelResponse = {
  ok: boolean;
  fearGreed: {
    value: number;
    classification: string;
    timestamp: number | null;
    yesterday: { value: number; classification: string } | null;
    lastWeek: { value: number; classification: string } | null;
    lastMonth: { value: number; classification: string } | null;
    updatedAt: number;
  };
  marketCap: {
    id: string;
    symbol: string;
    name: string;
    image: string;
    currentPrice: number;
    marketCap: number;
    marketCapRank: number;
    priceChange24h: number;
    binanceSymbol: string | null;
    binanceMarket: MarketMode;
  }[];
  news: {
    id: string;
    title: string;
    url: string;
    publishedAt: number | null;
    source: string;
    currencies: string[];
  }[];
  executionIntel: {
    btcDominance: number | null;
    fundingRate: number | null;
    nextFundingTime: number | null;
    openInterest: number | null;
    openInterestUsd: number | null;
    volumeSurgeRatio: number | null;
    volumeSurgeLabel: string;
    marketBreadth: {
      advancers: number;
      decliners: number;
      positiveRatio: number;
    };
    stablecoinFlow: {
      source: 'glassnode' | 'coingecko-proxy';
      available: boolean;
      label: string;
      valueUsd: number | null;
      updatedAt: number | null;
    };
  };
  binance: {
    spotGainers: Ticker[];
    spotLosers: Ticker[];
    futuresGainers: Ticker[];
    futuresLosers: Ticker[];
  };
  updatedAt: number;
};

type SaudiMarketSummary = {
  index?: string;
  is_delayed?: boolean;
  timestamp?: string;
  index_value?: number;
  index_change?: number;
  index_change_percent?: number;
  total_volume?: number;
  advancing?: number;
  declining?: number;
  unchanged?: number;
  market_mood?: string;
};

type SaudiMarketQuote = {
  symbol: string;
  name?: string;
  name_en?: string;
  price?: number;
  change?: number;
  change_percent?: number;
  volume?: number;
  value?: number;
  updated_at?: string;
  is_delayed?: boolean;
};

type SaudiMarketSector = {
  id?: string;
  name: string;
  change_percent?: number;
  avg_change_percent?: number;
  volume?: number;
  num_stocks?: number;
};

type SaudiMarketResponse = {
  ok: boolean;
  configured: boolean;
  source: string;
  index?: string;
  isDelayed: boolean;
  updatedAt: number;
  refreshedAt?: number;
  nextRefreshAt?: number;
  refreshIntervalMs?: number;
  stale?: boolean;
  message?: string;
  summary: SaudiMarketSummary | null;
  nomuSummary: SaudiMarketSummary | null;
  gainers: SaudiMarketQuote[];
  losers: SaudiMarketQuote[];
  volumeLeaders: SaudiMarketQuote[];
  valueLeaders: SaudiMarketQuote[];
  sectors: SaudiMarketSector[];
};

const livePortfolioRefreshEvent = 'live-portfolio-refresh';
const companyName = 'Muslim Solutions';
const companyUrl = 'https://www.muslimalramadan71.com/';
const productName = 'Auto Trading System';
const brandLogoSrc = '/brand-bull.png';


type TelegramConfig = {
  ok: boolean;
  publicChannelEnabled: boolean;
  publicChannelChatId: string;
  publicChannelInviteUrl?: string;
  publicBotUsername: string;
  publicBotConfigured: boolean;
  privateBotUsername: string;
  privateBotConfigured: boolean;
};

const PRIVATE_TELEGRAM_BOT_FALLBACK_USERNAME = 'DirectTradeAlerts71Bot';

// Trading settings for one market (Spot or Futures).
type LiveProfilePayload = {
  riskPerTrade: number;
  maxTrades: number;
  dailyLoss: number;
  reserveRatio: number;
  executionSource: 'best-single' | 'top-2' | 'top-4' | 'custom';
  allocationMethod: 'equal' | 'risk';
  minRiskReward: '1:1' | '1:2' | '1:3' | '1:4' | 'custom';
  customRiskReward: string;
  allowedDirection: 'both' | 'long-only' | 'short-only';
  futuresLeverage: number;
  futuresMarginMode: 'isolated' | 'cross';
  breakEvenEnabled: boolean;
  breakEvenTriggerPct: number;
  trailingStopEnabled: boolean;
  trailingGapPct: number;
  portfolioFloorEnabled: boolean;
  portfolioFloorTriggerPct: number;
  portfolioFloorLockPct: number;
};

type LiveRulesPayload = {
  venueMode: ExecutionVenueMode;
  executionMode: 'test' | 'live';
  killSwitch: boolean;
  strategyScope: 'all' | 'single';
  strategyId: string;
  coinScope: 'all' | 'single';
  coin: string;
  ruleToggles: {
    tradingVenue: boolean;
    allowedDirection: boolean;
    executionSource: boolean;
    openTradeLimit: boolean;
    minRiskReward: boolean;
    cashReserve: boolean;
    riskPerTrade: boolean;
    dailyLoss: boolean;
  };
  profiles: Record<'spot' | 'futures', LiveProfilePayload>;
};

const defaultLiveRuleToggles: LiveRulesPayload['ruleToggles'] = {
  tradingVenue: true,
  allowedDirection: true,
  executionSource: true,
  openTradeLimit: true,
  minRiskReward: true,
  cashReserve: true,
  riskPerTrade: true,
  dailyLoss: true
};

type TradingVenue = MarketMode;
const allTimeframes: Timeframe[] = ['1m', '5m', '10m', '15m', '1h', '2h', '4h', '1d'];
const defaultSelectedTimeframes: Timeframe[] = allTimeframes;
const defaultScanProgress: ScanProgress = {
  running: false,
  cycleId: 0,
  startedAt: null,
  updatedAt: null,
  completedAt: null,
  total: 0,
  completed: 0,
  percent: 0,
  remainingPercent: 100,
  currentMarket: null,
  currentTimeframe: null,
  currentSymbol: null,
  generated: 0,
  accepted: 0,
  rejected: 0
};
const defaultDashboardPayload: DashboardPayload = {
  stats: [],
  liveSignals: 0,
  totalSignals: 0,
  monitored: 0,
  monitoredSpot: 0,
  monitoredFutures: 0,
  availableSpot: 0,
  availableFutures: 0,
  selectedStrategies: 0,
  marketScope: 'all',
  exchange: 'Binance',
  scanProgress: defaultScanProgress
};
const normalizeDashboardPayload = (payload: Partial<DashboardPayload>): DashboardPayload => ({
  ...defaultDashboardPayload,
  ...payload,
  stats: payload.stats ?? [],
  scanProgress: payload.scanProgress ?? defaultScanProgress
});

const defaultSaudiMarketPayload: SaudiMarketResponse = {
  ok: false,
  configured: false,
  source: 'SAHMK',
  isDelayed: true,
  updatedAt: 0,
  summary: null,
  nomuSummary: null,
  gainers: [],
  losers: [],
  volumeLeaders: [],
  valueLeaders: [],
  sectors: []
};
const saudiMarketRefreshMs = 5 * 60_000;

const normalizeBinanceConnection = (value?: Partial<BinanceConnection> | null): BinanceConnection => ({
  connected: Boolean(value?.connected),
  saved: Boolean(value?.saved),
  updatedAt: typeof value?.updatedAt === 'number' ? value.updatedAt : null,
  verifiedAt: typeof value?.verifiedAt === 'number' ? value.verifiedAt : null,
  keyFingerprint: typeof value?.keyFingerprint === 'string' ? value.keyFingerprint : null,
  statusText: typeof value?.statusText === 'string'
    ? value.statusText
    : (value?.connected ? 'Verified with Binance' : value?.saved ? 'Keys saved locally' : 'No Binance account connected')
});

const loginStorageKey = (role: 'user' | 'admin') => `autoTrade.savedLogin.${role}`;

const themes: { id: Theme; name: string }[] = [
  { id: 'light', name: 'Light' },
  { id: 'black', name: 'Dark' }
];
const themeStyles: { id: ThemeStyle; name: string; summary: string }[] = [
  { id: '1', name: 'Trading Desk', summary: 'Balanced surfaces, quiet brand signal' },
  { id: '2', name: 'Market Depth', summary: 'Sharper contrast for dense market views' },
  { id: '3', name: 'Clear Sheet', summary: 'Minimal operational workspace' },
  { id: '4', name: 'Bull Accent', summary: 'Logo-led accents without flooding the UI' }
];

const api = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { credentials: 'include', ...init });
  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { message?: string } | null;
    throw new Error(payload?.message || url);
  }
  return response.json();
};

const toAccessRequest = (user: AuthSessionUser): AccessRequest => ({
  id: user.id,
  userId: user.userId || user.id,
  name: user.name || user.username,
  username: user.username,
  email: user.email,
  telegram: user.telegram,
  phone: user.phone,
  status: user.status,
  enabled: user.enabled,
  approvedAt: user.approvedAt,
  telegramNotificationsEnabled: user.telegramNotificationsEnabled,
  role: user.role
});

const fmt = (value: number) => {
  const absValue = Math.abs(value);
  const formatted = absValue >= 1000
    ? absValue.toLocaleString('en-US', { maximumFractionDigits: 2 })
    : absValue >= 1
      ? absValue.toLocaleString('en-US', { maximumFractionDigits: 4 })
      : absValue.toLocaleString('en-US', { maximumFractionDigits: 8 });
  return value < 0 ? `-${formatted}` : formatted;
};

const fmtSignedUsdt = (value: number) => `${value < 0 ? '-' : ''}$${fmt(Math.abs(value))}`;
const fmtMoney = (value: number) => value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 8 });
const fmtCompactMoney = (value: number) => new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(value);
const formatSignedPct = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
const formatSignedUsdtValue = (value: number) => `${value >= 0 ? '+' : ''}${fmtMoney(value)} USDT`;

const time = (stamp: number) => new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit'
}).format(stamp);

const entryTime = (stamp: number) => new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit'
}).format(stamp);

function formatDuration(from: number, to?: number) {
  const diff = Math.max(0, (to ?? Date.now()) - from);
  const totalMinutes = Math.floor(diff / 60000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

const durationMinutes = (from: number, to?: number) => Math.max(0, Math.floor(((to ?? Date.now()) - from) / 60000));

const formatMinutes = (minutes: number) => {
  if (!Number.isFinite(minutes) || minutes <= 0) return '0m';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
};

const averageMinutes = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;

const activeExitModeOptions: ('all' | ExitMode)[] = ['all', 'strategy-defined'];

type SimulationExperimentId = string;
type SimulationLedgerId = 'all-strategies' | SimulationExperimentId;
type SimulationViewId = SimulationLedgerId | 'compare';

// Demo profiles are spot only and start with 1000 USDT of virtual capital that moves with every closed trade.
// Each profile has its own settings. An empty list means "all", so a new strategy is picked up automatically.
const DEMO_CAPITAL_USDT = 1000;
const DEMO_SETTINGS_KEY = 'demoProfileSettings.v3';
const DEMO_TIMEFRAMES: Timeframe[] = ['1m', '5m', '10m', '15m', '1h', '2h', '4h', '1d'];
type DemoProfileRun = { from: number; to?: number };
type DemoProfileSettings = { scope: 'single' | 'all'; coins: string[]; timeframes: Timeframe[]; strategyIds: string[]; runs: DemoProfileRun[]; venue: 'spot' | 'futures' | 'both'; leverage: number };
type DemoSettingsMap = Partial<Record<SimulationExperimentId, DemoProfileSettings>>;
type DemoServerSettings = DemoProfileSettings & { running: boolean };
type DemoAccountTrade = {
  id: number; signalId: number; symbol: string; timeframe: Timeframe; strategyId: string; side: Side;
  entry: number; stopLoss: number; takeProfit: number; openedAt: number; status: 'OPEN' | 'WIN' | 'LOSS';
  closedAt?: number; closePrice?: number; pnlPct?: number; markPrice?: number; livePnlPct?: number; market?: 'spot' | 'futures'; leverage?: number; liquidationPrice?: number;
};
type DemoAccountView = {
  pageId: string; startingUsdt: number; balanceUsdt: number; equityUsdt: number; openPnlUsdt: number;
  settings: DemoServerSettings; trades: DemoAccountTrade[]; updatedAt: number;
};
// Rows for the demo table and summaries, built from the profile's own paper account (not the shared signal list).
function demoAccountRows(account: DemoAccountView | undefined): SignalTradeRow[] {
  if (!account) return [];
  return account.trades.map(trade => {
    const open = trade.status === 'OPEN';
    const pnl = open ? (trade.livePnlPct ?? 0) : (trade.pnlPct ?? 0);
    return {
      ...trade,
      market: trade.market ?? 'spot',
      label: formatTradeLabel(trade.id),
      pnl,
      grossPnl: pnl,
      pnlLabel: formatSignedPct(pnl),
      marketPrice: open ? trade.markPrice : trade.closePrice,
      liveMarketPrice: trade.markPrice,
      exitPrice: trade.closePrice
    } as unknown as SignalTradeRow;
  });
}
const defaultDemoProfileSettings: DemoProfileSettings = { scope: 'single', coins: ['BTCUSDT'], timeframes: [], strategyIds: ['scalp-ema-pullback'], runs: [], venue: 'spot', leverage: 1 };
function loadDemoSettings(): DemoSettingsMap {
  try {
    return JSON.parse(localStorage.getItem(DEMO_SETTINGS_KEY) ?? '{}') as DemoSettingsMap;
  } catch {
    return {};
  }
}
// Spot and Futures are separate demo pages: demo-N trades Spot, demo-fN trades Futures.
function demoMarketOf(id: SimulationExperimentId): 'spot' | 'futures' {
  return id.startsWith('demo-f') ? 'futures' : 'spot';
}
// A Demo Trading page is one strategy slot: demo-N is its Spot market and demo-fN its Futures market.
function demoPageIdOf(id: string): string {
  return id.replace(/^demo-f/, 'demo-');
}
function demoMarketIdOf(pageId: string, market: 'spot' | 'futures'): string {
  return market === 'futures' ? pageId.replace(/^demo-/, 'demo-f') : pageId;
}
function demoSettingsFor(map: DemoSettingsMap | undefined, id: SimulationExperimentId): DemoProfileSettings {
  const market = demoMarketOf(id);
  const saved = map?.[id];
  return { ...defaultDemoProfileSettings, ...(saved ?? {}), venue: market, leverage: market === 'spot' ? 1 : (saved?.leverage ?? 3) };
}

// Only the profile's own settings decide which signals it shows. Signals from other markets are never part of a demo.
function simulationExperimentSignalMatches(signal: Signal, settings?: DemoProfileSettings) {
  if (!settings) return true;
  if (signal.market !== 'spot') return false;
  if (settings.scope === 'single' && settings.coins[0] && signal.symbol !== settings.coins[0]) return false;
  if (settings.timeframes.length > 0 && !settings.timeframes.includes(signal.timeframe)) return false;
  if (settings.strategyIds.length > 0 && !settings.strategyIds.includes(signal.strategyId)) return false;
  // A profile records trades only inside its run windows; no run means no trades.
  return settings.runs.some(run => signal.openedAt >= run.from && (run.to === undefined || signal.openedAt <= run.to));
}

const formatExitModeLabel = (mode: ExitMode) =>
  mode === 'strategy-defined' ? 'Strategy Plan' : mode === 'quick' ? 'Quick' : mode === 'extended' ? 'Extended' : 'Balanced';

const formatTargetRiskRatio = (signal: Pick<Signal, 'expectedProfitPct' | 'riskPct'>) =>
  `${signal.expectedProfitPct >= 0 ? '+' : ''}${signal.expectedProfitPct.toFixed(2)}% / -${Math.abs(signal.riskPct).toFixed(2)}%`;

function LedgerTargetRiskCell({ row }: { row: Pick<Signal, 'expectedProfitPct' | 'riskPct' | 'takeProfit' | 'stopLoss'> }) {
  return <span className="ledger-target-stack">
    <b>{formatTargetRiskRatio(row)}</b>
    <small className="ledger-target-prices">
      <span className="good">TP {fmt(row.takeProfit)}</span>
      <span className="bad">SL {fmt(row.stopLoss)}</span>
    </small>
  </span>;
}

const formatTradeLabel = (id: number) => `T-${Math.max(0, id).toString(36).toUpperCase().padStart(6, '0')}`;

const ledgerRejectReason = (signal: Pick<Signal, 'ledgerSimulationNotes' | 'ledgerSimulationStatus'>) =>
  signal.ledgerSimulationStatus === 'rejected'
    ? signal.ledgerSimulationNotes?.[0] ?? 'Rejected by ledger simulation.'
    : '';

type CatalogEntry = { symbol: string; baseAsset: string; quoteAsset: string; contractType?: string };

// Shows how old the latest price tick for a market is. Red when the feed is silent for more than 2 seconds.
function FeedStatusBadge({ label, at }: { label: string; at: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (at === null) return <span className="nav-badge feed-delay-badge none" title={`${label} feed not connected`}>{label} · No feed</span>;
  const ageMs = now - at;
  const tone = ageMs < 2000 ? 'fresh' : ageMs < 10000 ? 'warn' : 'stale';
  const seconds = (ageMs / 1000).toFixed(1);
  const text = tone === 'fresh' ? 'Live' : tone === 'warn' ? 'Delayed' : 'Stale';
  return <span className={`nav-badge feed-delay-badge ${tone}`} title={`Last update ${seconds}s ago`}>{label} · {text} {seconds}s</span>;
}

const tradeSearchMatches = (signal: Pick<Signal, 'id' | 'symbol' | 'strategyName'>, query: string) => {
  const normalized = query.trim().toUpperCase();
  if (!normalized) return true;
  const compactTradeId = normalized.replace(/^T-?/, '');
  return formatTradeLabel(signal.id).toUpperCase().includes(normalized)
    || String(signal.id).includes(compactTradeId)
    || signal.symbol.toUpperCase().includes(normalized)
    || signal.strategyName.toUpperCase().includes(normalized);
};

const formatPrivateVenueLabel = (signal: Pick<Signal, 'market' | 'executionLeverage'>) =>
  signal.market === 'futures' ? `Futures x${Math.max(1, signal.executionLeverage ?? 1)}` : 'Spot';

const acceptedTradeLedgerColumns = [
  'Trade',
  'Symbol',
  'Strategy',
  'Status',
  'Side',
  'Venue',
  'TF',
  'Entry',
  'Live / Exit',
  'TP / SL',
  'Allocation',
  'Duration',
  'PnL'
] as const;

const rejectedTradeLedgerColumns = [
  'Trade',
  'Symbol',
  'Strategy',
  'Reject Reason',
  'Side',
  'Venue',
  'TF'
] as const;

const portfolioLedgerColumns = [
  'Trade',
  'Symbol',
  'Strategy',
  'Broker Status',
  'Status',
  'Side',
  'Venue',
  'Allocation',
  'Mode',
  'TF',
  'Entry Time',
  'Duration',
  'Entry',
  'Market',
  'Liq.Price',
  'TP / SL',
  'PnL'
] as const;

function LedgerHeaderCell({ column }: { column: string }) {
  return <>{column}</>;
}

const formatBrokerStatusLabel = (status?: Signal['executionStatus']) => {
  if (!status) return 'UNTRACKED';
  return status.replace(/_/g, ' ').toUpperCase();
};

const acceptedBrokerStatuses = new Set<NonNullable<Signal['executionStatus']>>(['live_accepted', 'test_accepted']);

const isHiddenExecutionFailure = (rules?: string[]) => Boolean(rules?.some(rule => {
  const lower = rule.toLowerCase();
  return lower.includes('binance min notional')
    || lower.includes('not tradable on binance')
    || lower.includes('no binance')
    || lower.includes('invalid symbol')
    || lower.includes('symbol is not tradable');
}));

function App() {
  const [symbols, setSymbols] = useState<SymbolInfo[]>([]);
  const [tickers, setTickers] = useState<Map<string, Ticker>>(new Map());
  const [futuresSymbols, setFuturesSymbols] = useState<SymbolInfo[]>([]);
  const [futuresTickers, setFuturesTickers] = useState<Map<string, Ticker>>(new Map());
  const [catalog, setCatalog] = useState<{ spot: CatalogEntry[]; futures: CatalogEntry[] }>({ spot: [], futures: [] });
  const [feedAt, setFeedAt] = useState<{ spot: number | null; futures: number | null }>({ spot: null, futures: null });
  const [spotTop, setSpotTop] = useState<Ticker[]>([]);
  const [futuresTop, setFuturesTop] = useState<Ticker[]>([]);
  const [spotGainers, setSpotGainers] = useState<Ticker[]>([]);
  const [spotLosers, setSpotLosers] = useState<Ticker[]>([]);
  const [futuresGainers, setFuturesGainers] = useState<Ticker[]>([]);
  const [futuresLosers, setFuturesLosers] = useState<Ticker[]>([]);
  const [query, setQuery] = useState('');
  const [marketMode, setMarketMode] = useState<MarketMode>('spot');
  const [strategies, setStrategies] = useState<Strategy[]>([]);
  const [strategyCatalog, setStrategyCatalog] = useState<{ id: string; name: string; enabled: boolean }[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [timeframes, setTimeframes] = useState<Set<Timeframe>>(new Set(allTimeframes));
  const [exitModes, setExitModes] = useState<Set<ExitMode>>(new Set(['strategy-defined']));
  const [strategyMarketScope, setStrategyMarketScope] = useState<StrategyMarketScope>('all');
  const [signals, setSignals] = useState<Signal[]>([]);
  const [executionSignals, setExecutionSignals] = useState<Signal[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [stats, setStats] = useState<Stat[]>([]);
  const [page, setPage] = useState<Page>('home');
  const [activeMarketFamily, setActiveMarketFamily] = useState<MarketFamily | null>(null);
  const [appSessionUser, setAppSessionUser] = useState<AuthSessionUser | null>(null);
  const [autoTradePortalView, setAutoTradePortalView] = useState<'login' | 'user' | 'admin'>('login');
  const [logoutSignal, setLogoutSignal] = useState(0);
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => {
    const saved = localStorage.getItem('theme');
    const migratedDefault = localStorage.getItem('themeDefaultGraphiteV2') === 'true';
    if (!migratedDefault && (!saved || ['executive', 'navy', 'emerald', 'graphite'].includes(saved))) {
      localStorage.setItem('themeDefaultGraphiteV2', 'true');
      return 'black';
    }
    if (saved === 'dark') return 'black';
    return themes.some(item => item.id === saved) ? saved as Theme : 'black';
  });
  const [dashboard, setDashboard] = useState<DashboardPayload>(defaultDashboardPayload);
  const [homeIntel, setHomeIntel] = useState<HomeIntelResponse | null>(null);
  const [saudiMarket, setSaudiMarket] = useState<SaudiMarketResponse>(defaultSaudiMarketPayload);
  const [chartSymbol, setChartSymbol] = useState('');
  const [chartMarket, setChartMarket] = useState<MarketMode>('spot');
  const [chartTimeframe, setChartTimeframe] = useState<Timeframe>('15m');
  const [chartOpen, setChartOpen] = useState(false);
  const priceSocketRef = useRef<WebSocket | null>(null);
  const priceWatchPayloadRef = useRef<{ spotSymbols: string[]; futuresSymbols: string[] }>({ spotSymbols: [], futuresSymbols: [] });

  const sendPriceWatchRequest = () => {
    const socket = priceSocketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'watchPrices', payload: priceWatchPayloadRef.current }));
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('theme', theme);
  }, [theme]);


  useEffect(() => {
    api<{ ok: boolean; user: AuthSessionUser | null }>('/api/auth/session')
      .then(response => {
        setAppSessionUser(response.user);
        if (!response.user) return;
        setActiveMarketFamily(current => current ?? 'crypto');
        setAutoTradePortalView(getAuthenticatedPortalView(response.user));
        setPage('auto-trade');
      })
      .catch(() => setAppSessionUser(null));
  }, []);

  // Strategies load on their own, so a slow market request elsewhere cannot hide them.
  useEffect(() => {
    api<{ strategies: Strategy[]; catalog?: { id: string; name: string; enabled: boolean }[]; selected: string[]; timeframes: Timeframe[]; exitModes: ExitMode[]; marketScope: StrategyMarketScope }>('/api/strategies')
      .then(st => {
        setStrategies(st.strategies);
        setStrategyCatalog(st.catalog ?? []);
        setSelected(new Set(st.selected));
        setTimeframes(new Set(st.timeframes?.length ? st.timeframes : defaultSelectedTimeframes));
        setExitModes(new Set(st.exitModes?.length ? st.exitModes : ['strategy-defined']));
        setStrategyMarketScope(st.marketScope);
      })
      .catch(() => undefined);
  }, []);

  // Market data (tickers, symbols, dashboard). Failures are isolated per request.
  useEffect(() => {
    Promise.allSettled([
      api<{ symbols: SymbolInfo[] }>('/api/symbols'),
      api<{ tickers: Ticker[] }>('/api/tickers'),
      api<{ symbols: SymbolInfo[] }>('/api/futures-symbols'),
      api<{ tickers: Ticker[] }>('/api/futures-tickers'),
      api<{ signals: Signal[] }>('/api/signals'),
      api<{ signals: Signal[] }>('/api/execution-signals'),
      api<{ notifications: Notification[] }>('/api/notifications'),
      api<DashboardPayload>('/api/dashboard')
    ]).then(([s, t, fs, ft, sig, execSig, n, d]) => {
      if (t.status === 'fulfilled') {
        const spotMap = new Map(t.value.tickers.map(x => [x.symbol, x]));
        publishLiveTickers('spot', t.value.tickers);
        setTickers(spotMap);
        setSpotTop(['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT'].map(symbol => spotMap.get(symbol)).filter(Boolean) as Ticker[]);
      }
      if (ft.status === 'fulfilled') {
        const futuresMap = new Map(ft.value.tickers.map(x => [x.symbol, x]));
        publishLiveTickers('futures', ft.value.tickers);
        setFuturesTickers(futuresMap);
        setFuturesTop(['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT'].map(symbol => futuresMap.get(symbol)).filter(Boolean) as Ticker[]);
      }
      if (s.status === 'fulfilled') setSymbols(s.value.symbols);
      if (fs.status === 'fulfilled') setFuturesSymbols(fs.value.symbols);
      if (sig.status === 'fulfilled') setSignals(sig.value.signals);
      if (execSig.status === 'fulfilled') setExecutionSignals(execSig.value.signals);
      if (n.status === 'fulfilled') setNotifications(n.value.notifications);
      if (d.status === 'fulfilled') {
        setStats(d.value.stats);
        setDashboard(normalizeDashboardPayload(d.value));
      }
    });
  }, []);

  // Home intel and Saudi market are slower external data; they load separately.
  useEffect(() => {
    api<HomeIntelResponse>('/api/home-intel')
      .then(intel => {
        setHomeIntel(intel);
        setSpotGainers(intel.binance.spotGainers ?? []);
        setSpotLosers(intel.binance.spotLosers ?? []);
        setFuturesGainers(intel.binance.futuresGainers ?? []);
        setFuturesLosers(intel.binance.futuresLosers ?? []);
      })
      .catch(() => undefined);
    api<SaudiMarketResponse>('/api/saudi/market').then(setSaudiMarket).catch(() => undefined);
  }, []);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimeout = 0;
    let priceUiFlushTimer = 0;
    let queuedSpotUpdates = new Map<string, Ticker>();
    let queuedFuturesUpdates = new Map<string, Ticker>();
    let queuedPricePayload: {
      spotTop?: Ticker[];
      futuresTop?: Ticker[];
      spotGainers?: Ticker[];
      spotLosers?: Ticker[];
      futuresGainers?: Ticker[];
      futuresLosers?: Ticker[];
      updatedAt?: number;
    } | null = null;
    let closed = false;
    const flushPriceUiUpdates = () => {
      priceUiFlushTimer = 0;
      const spotUpdates = [...queuedSpotUpdates.values()];
      const futuresUpdates = [...queuedFuturesUpdates.values()];
      const pricePayload = queuedPricePayload;
      queuedSpotUpdates = new Map();
      queuedFuturesUpdates = new Map();
      queuedPricePayload = null;
      if (spotUpdates.length > 0) {
        setTickers(prev => {
          const next = new Map(prev);
          for (const ticker of spotUpdates) next.set(ticker.symbol, ticker);
          return next;
        });
      }
      if (futuresUpdates.length > 0) {
        setFuturesTickers(prev => {
          const next = new Map(prev);
          for (const ticker of futuresUpdates) next.set(ticker.symbol, ticker);
          return next;
        });
      }
      const now = Date.now();
      if (spotUpdates.length > 0) setFeedAt(prev => ({ ...prev, spot: now }));
      if (futuresUpdates.length > 0) setFeedAt(prev => ({ ...prev, futures: now }));
      if (pricePayload) {
        setSpotTop(pricePayload.spotTop ?? []);
        setFuturesTop(pricePayload.futuresTop ?? []);
        setSpotGainers(pricePayload.spotGainers ?? []);
        setSpotLosers(pricePayload.spotLosers ?? []);
        setFuturesGainers(pricePayload.futuresGainers ?? []);
        setFuturesLosers(pricePayload.futuresLosers ?? []);
        setHomeIntel(prev => prev ? ({
          ...prev,
          binance: {
            ...prev.binance,
            spotGainers: pricePayload.spotGainers ?? prev.binance.spotGainers,
            spotLosers: pricePayload.spotLosers ?? prev.binance.spotLosers,
            futuresGainers: pricePayload.futuresGainers ?? prev.binance.futuresGainers,
            futuresLosers: pricePayload.futuresLosers ?? prev.binance.futuresLosers
          },
          updatedAt: pricePayload.updatedAt ?? prev.updatedAt
        }) : prev);
      }
    };
    const queuePriceUiUpdates = (payload: {
      spotUpdates?: Ticker[];
      futuresUpdates?: Ticker[];
      spotTop?: Ticker[];
      futuresTop?: Ticker[];
      spotGainers?: Ticker[];
      spotLosers?: Ticker[];
      futuresGainers?: Ticker[];
      futuresLosers?: Ticker[];
      updatedAt?: number;
    }) => {
      publishLiveTickers('spot', payload.spotUpdates);
      publishLiveTickers('futures', payload.futuresUpdates);
      if (Array.isArray(payload.spotUpdates)) {
        for (const ticker of payload.spotUpdates) queuedSpotUpdates.set(ticker.symbol, ticker);
      }
      if (Array.isArray(payload.futuresUpdates)) {
        for (const ticker of payload.futuresUpdates) queuedFuturesUpdates.set(ticker.symbol, ticker);
      }
      queuedPricePayload = {
        spotTop: payload.spotTop,
        futuresTop: payload.futuresTop,
        spotGainers: payload.spotGainers,
        spotLosers: payload.spotLosers,
        futuresGainers: payload.futuresGainers,
        futuresLosers: payload.futuresLosers,
        updatedAt: payload.updatedAt
      };
      if (!priceUiFlushTimer) priceUiFlushTimer = window.setTimeout(flushPriceUiUpdates, priceUiFlushMs);
    };

    const connectSocket = () => {
      socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/stream`);
      priceSocketRef.current = socket;
      socket.onopen = () => sendPriceWatchRequest();
      socket.onmessage = event => {
        const { type, payload } = JSON.parse(event.data);
        if (type === 'prices') {
          queuePriceUiUpdates(payload);
        }
        if (type === 'signal') {
          setSignals(prev => [payload, ...prev.filter(item => item.id !== payload.id)]);
        }
        if (type === 'signalClosed') {
          setSignals(prev => prev.map(s => s.id === payload.id ? payload : s));
        }
        if (type === 'executionSignal') {
          setExecutionSignals(prev => [payload, ...prev.filter(item => item.id !== payload.id)]);
          window.dispatchEvent(new CustomEvent(livePortfolioRefreshEvent));
        }
        if (type === 'executionSignalClosed') {
          setExecutionSignals(prev => prev.map(s => s.id === payload.id ? payload : s));
          window.dispatchEvent(new CustomEvent(livePortfolioRefreshEvent));
        }
        if (type === 'notificationsCleared') {
          setNotifications([]);
        }
        if (type === 'notification') {
          setNotifications(prev => [payload, ...prev.filter(item => item.id !== payload.id)].slice(0, 100));
        }
        if (type === 'dashboard') {
          setDashboard(prev => normalizeDashboardPayload({ ...prev, ...payload }));
          setStats(payload.stats);
        }
      };
      socket.onclose = () => {
        if (priceSocketRef.current === socket) priceSocketRef.current = null;
        if (closed) return;
        reconnectTimeout = window.setTimeout(connectSocket, 1200);
      };
      socket.onerror = () => {
        socket?.close();
      };
    };

    connectSocket();

    const refresh = setInterval(() => {
      Promise.all([
        api<{ tickers: Ticker[] }>('/api/tickers'),
        api<{ tickers: Ticker[] }>('/api/futures-tickers'),
        api<{ signals: Signal[] }>('/api/signals'),
        api<{ signals: Signal[] }>('/api/execution-signals'),
        api<{ notifications: Notification[] }>('/api/notifications'),
        api<DashboardPayload>('/api/dashboard'),
        api<HomeIntelResponse>('/api/home-intel'),
        api<SaudiMarketResponse>('/api/saudi/market')
      ])
        .then(([spotResponse, futuresResponse, signalResponse, executionSignalResponse, notificationResponse, dashboardResponse, intelResponse, saudiResponse]) => {
          publishLiveTickers('spot', spotResponse.tickers);
          publishLiveTickers('futures', futuresResponse.tickers);
          setTickers(new Map(spotResponse.tickers.map(x => [x.symbol, x])));
          setFuturesTickers(new Map(futuresResponse.tickers.map(x => [x.symbol, x])));
          setSignals(signalResponse.signals);
          setExecutionSignals(executionSignalResponse.signals);
          setNotifications(notificationResponse.notifications);
          setDashboard(normalizeDashboardPayload(dashboardResponse));
          setStats(dashboardResponse.stats);
          setHomeIntel(intelResponse);
          setSaudiMarket(saudiResponse);
        })
        .catch(() => undefined);
    }, 60000);
    const saudiRefresh = setInterval(() => {
      api<SaudiMarketResponse>('/api/saudi/market')
        .then(setSaudiMarket)
        .catch(() => undefined);
    }, saudiMarketRefreshMs);
    const liveLedgerRefresh = setInterval(() => {
      Promise.all([
        api<{ signals: Signal[] }>('/api/signals'),
        api<{ signals: Signal[] }>('/api/execution-signals'),
        api<DashboardPayload>('/api/dashboard')
      ])
        .then(([signalResponse, executionSignalResponse, dashboardResponse]) => {
          setSignals(signalResponse.signals);
          setExecutionSignals(executionSignalResponse.signals);
          setDashboard(normalizeDashboardPayload(dashboardResponse));
          setStats(dashboardResponse.stats);
        })
        .catch(() => undefined);
    }, 2500);
    return () => {
      closed = true;
      if (reconnectTimeout) window.clearTimeout(reconnectTimeout);
      if (priceUiFlushTimer) window.clearTimeout(priceUiFlushTimer);
      socket?.close();
      clearInterval(refresh);
      clearInterval(saudiRefresh);
      clearInterval(liveLedgerRefresh);
    };
  }, []);

  // Searches every TRADING symbol Binance lists on both spot and futures, ranked by how closely it matches.
  const searchResults = useMemo(() => {
    const needle = query.trim().toUpperCase();
    if (!needle) return [];
    const rank = (entry: CatalogEntry) => {
      if (entry.baseAsset === needle) return 0;
      if (entry.baseAsset.startsWith(needle)) return 1;
      if (entry.symbol.startsWith(needle)) return 2;
      return 3;
    };
    const matches: { entry: CatalogEntry; market: MarketMode }[] = [];
    for (const entry of catalog.spot) {
      if (entry.symbol.includes(needle) || entry.baseAsset.includes(needle)) matches.push({ entry, market: 'spot' });
    }
    for (const entry of catalog.futures) {
      if (entry.symbol.includes(needle) || entry.baseAsset.includes(needle)) matches.push({ entry, market: 'futures' });
    }
    matches.sort((a, b) => rank(a.entry) - rank(b.entry) || a.entry.symbol.localeCompare(b.entry.symbol));
    return matches.slice(0, 40).map(({ entry, market }) => ({
      symbol: entry.symbol,
      baseAsset: entry.baseAsset,
      quoteAsset: entry.quoteAsset,
      status: 'TRADING',
      market,
      ticker: (market === 'spot' ? tickers : futuresTickers).get(entry.symbol)
    }));
  }, [query, catalog, tickers, futuresTickers]);

  useEffect(() => {
    const loadCatalog = () => {
      api<{ spot: CatalogEntry[]; futures: CatalogEntry[] }>('/api/market-catalog')
        .then(data => setCatalog({ spot: data.spot ?? [], futures: data.futures ?? [] }))
        .catch(() => undefined);
    };
    loadCatalog();
    const id = window.setInterval(loadCatalog, 10 * 60_000);
    return () => window.clearInterval(id);
  }, []);
  const openSymbolChart = (symbol: string, market: MarketMode) => {
    setChartSymbol(symbol);
    setChartMarket(market);
    setChartOpen(true);
  };
  const priceWatchPayload = useMemo(() => {
    const spotSymbols = new Set<string>();
    const futuresSymbolsToWatch = new Set<string>();
    for (const item of spotTop.slice(0, 4)) spotSymbols.add(item.symbol);
    for (const item of futuresTop.slice(0, 4)) futuresSymbolsToWatch.add(item.symbol);
    for (const item of searchResults.slice(0, 12)) {
      if (item.market === 'spot') spotSymbols.add(item.symbol);
      else futuresSymbolsToWatch.add(item.symbol);
    }
    if (chartOpen && chartSymbol) {
      if (chartMarket === 'spot') spotSymbols.add(chartSymbol);
      else futuresSymbolsToWatch.add(chartSymbol);
    }
    for (const signal of signals) {
      if (signal.status !== 'OPEN') continue;
      if (signal.market === 'spot') spotSymbols.add(signal.symbol);
      else futuresSymbolsToWatch.add(signal.symbol);
    }
    for (const signal of signals.slice(0, 80)) {
      if (signal.market === 'spot') spotSymbols.add(signal.symbol);
      else futuresSymbolsToWatch.add(signal.symbol);
    }
    for (const signal of executionSignals) {
      if (signal.status !== 'OPEN') continue;
      if (signal.market === 'spot') spotSymbols.add(signal.symbol);
      else futuresSymbolsToWatch.add(signal.symbol);
    }
    for (const signal of executionSignals.slice(0, 80)) {
      if (signal.market === 'spot') spotSymbols.add(signal.symbol);
      else futuresSymbolsToWatch.add(signal.symbol);
    }
    return {
      spotSymbols: [...spotSymbols].slice(0, 80),
      futuresSymbols: [...futuresSymbolsToWatch].slice(0, 80)
    };
  }, [spotTop, futuresTop, searchResults, marketMode, chartOpen, chartSymbol, chartMarket, signals, executionSignals]);

  useEffect(() => {
    priceWatchPayloadRef.current = priceWatchPayload;
    sendPriceWatchRequest();
  }, [priceWatchPayload]);

  const deferredSignals = useDeferredValue(signals);
  const deferredExecutionSignals = useDeferredValue(executionSignals);
  const deferredNotifications = useDeferredValue(notifications);
  const deferredStats = useDeferredValue(stats);
  const deferredTickers = useDeferredValue(tickers);
  const deferredFuturesTickers = useDeferredValue(futuresTickers);
  const isAuthenticated = Boolean(appSessionUser);
  // Once the workspace has a logged-in portal view, switching pages must never fall back to the login screen.
  const hasWorkspaceSession = isAuthenticated || autoTradePortalView !== 'login';
  const marketLabel = activeMarketFamily === 'us-stocks'
    ? 'US Stock Market'
    : activeMarketFamily === 'saudi-stocks'
      ? 'Saudi Stock Market'
      : 'Crypto Market';
  const enterMarket = (marketFamily: MarketFamily) => {
    setActiveMarketFamily(marketFamily);
    setPage('home');
    setQuery('');
    setMarketMode('spot');
    try {
      localStorage.setItem('autoTrade.activeMarketFamily', marketFamily);
    } catch {
      // Navigation still works when local storage is blocked.
    }
  };

  const navigateToPage = async (nextPage: Page) => {
    if (nextPage !== 'home' && !activeMarketFamily) {
      setActiveMarketFamily('crypto');
    }
    if (nextPage !== 'home' && !hasWorkspaceSession) {
      // The local session can be empty while the server cookie is still valid.
      // Confirm with the server first, so a logged-in user is not sent back to the login page.
      const session = await api<{ ok: boolean; user: AuthSessionUser | null }>('/api/auth/session').catch(() => null);
      if (session?.user) {
        setAppSessionUser(session.user);
        setAutoTradePortalView(getAuthenticatedPortalView(session.user));
        setPage(nextPage);
        return;
      }
      try {
        localStorage.setItem('autoTrade.portalView', 'login');
      } catch {
        // Keep navigation working even if storage is unavailable.
      }
      setAutoTradePortalView('login');
      setPage('auto-trade');
      return;
    }
    setPage(nextPage);
  };

  const getAuthenticatedPortalView = (user = appSessionUser): 'user' | 'admin' => user?.role === 'admin' ? 'admin' : 'user';

  const openAutoTradeLogin = () => {
    if (!activeMarketFamily) setActiveMarketFamily('crypto');
    try {
      if (!hasWorkspaceSession) localStorage.setItem('autoTrade.portalView', 'login');
    } catch {
      // Keep navigation working even if storage is unavailable.
    }
    if (!hasWorkspaceSession) setAutoTradePortalView('login');
    else if (appSessionUser) setAutoTradePortalView(getAuthenticatedPortalView());
    setPage('auto-trade');
  };

  const enterDashboardAfterLogin = (user: AuthSessionUser) => {
    if (!activeMarketFamily) setActiveMarketFamily('crypto');
    setAppSessionUser(user);
    setAutoTradePortalView(getAuthenticatedPortalView(user));
    setPage('auto-trade');
  };

  const returnToMarketPicker = () => {
    setActiveMarketFamily(null);
    setPage('home');
    setQuery('');
    setChartOpen(false);
    try {
      localStorage.removeItem('autoTrade.activeMarketFamily');
    } catch {
      // Navigation still works when local storage is blocked.
    }
  };

  const handleAppLogout = async () => {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } catch {
      // Local logout still clears the client session if the network request fails.
    } finally {
      setAppSessionUser(null);
      setAutoTradePortalView('login');
      setLogoutSignal(value => value + 1);
      setPage('auto-trade');
      setLogoutBusy(false);
      try {
        localStorage.setItem('autoTrade.portalView', 'login');
      } catch {
        // Logout should not depend on local storage.
      }
    }
  };

  const saveSelection = async (nextSelected = selected, nextTimeframes = timeframes, nextExitModes = exitModes, nextMarketScope = strategyMarketScope) => {
    const safeTimeframes = new Set(nextTimeframes.size > 0 ? nextTimeframes : defaultSelectedTimeframes);
    const safeExitModes = nextExitModes.size > 0 ? nextExitModes : new Set<ExitMode>(['strategy-defined']);
    setSelected(new Set(nextSelected));
    setTimeframes(new Set(safeTimeframes));
    setExitModes(new Set(safeExitModes));
    setStrategyMarketScope(nextMarketScope);
    await api('/api/strategies/select', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ strategyIds: [...nextSelected], timeframes: [...safeTimeframes], exitModes: [...safeExitModes], marketScope: nextMarketScope })
    });
  };

  const authEntryPage = page === 'auto-trade' && autoTradePortalView === 'login';
  const isMarketPicker = page === 'home' && !activeMarketFamily;
  const shellStateClass = [
    chartOpen ? 'chart-open' : '',
    isMarketPicker ? 'shell-market-picker' : '',
    page === 'home' && activeMarketFamily ? 'shell-market-home' : '',
    authEntryPage ? 'shell-auth-entry' : '',
    page === 'dashboard' ? 'shell-dashboard' : '',
    page === 'auto-trade' && !authEntryPage ? 'shell-execution' : ''
  ].filter(Boolean).join(' ');
  const showSessionLogout = false;
  const shell = (
    <div className={`app-shell ${shellStateClass}`}>
      <header className={`shell-header ${page === 'home' ? 'home-header' : authEntryPage ? 'auth-header' : 'app-header'}`}>
        <button type="button" className="shell-brand" aria-label="Back to market workspaces" onClick={returnToMarketPicker}>
          <span className="shell-brand-mark brand-logo-mark">
            <img src={brandLogoSrc} alt="" />
          </span>
          <div className="shell-brand-copy">
            <strong>{productName}</strong>
            <small>By {companyName}</small>
          </div>
        </button>
        {!authEntryPage && !isMarketPicker && page !== 'auto-trade' && page !== 'dashboard' && <nav className="shell-nav" aria-label="Primary navigation">
          <button className={page === 'home' ? 'active' : ''} onClick={() => navigateToPage('home')}><span>{marketLabel}</span></button>
          <button onClick={() => navigateToPage('dashboard')}><span>Demo Trading</span></button>
          <button className="premium" onClick={openAutoTradeLogin}><span>Spot &amp; Futures</span></button>
        </nav>}
        <div className="shell-tools">
          {!isMarketPicker && <button type="button" className="home-action" onClick={returnToMarketPicker} aria-label="Back to Home">
            <Home size={16} />
            <span>Back to Home</span>
          </button>}
          {showSessionLogout && <button type="button" className="session-logout-button" onClick={handleAppLogout} disabled={logoutBusy} aria-label="Logout">
            <LogOut size={16} />
            <span>{logoutBusy ? 'Logging out' : 'Logout'}</span>
          </button>}
          <ThemeStudio currentTheme={theme} onPick={setTheme} />
        </div>
      </header>
      <main className={`page-frame page-${page}`}>
        {page === 'home' && !activeMarketFamily && <MarketSelectPage onSelect={enterMarket} />}
        {page === 'home' && activeMarketFamily && <HomePage
          marketFamily={activeMarketFamily}
          saudiMarket={saudiMarket}
          spotTop={spotTop}
          futuresTop={futuresTop}
          marketMode={marketMode}
          setMarketMode={setMarketMode}
          query={query}
          setQuery={setQuery}
          symbols={symbols}
          futuresSymbols={futuresSymbols}
          searchResults={searchResults}
          catalog={catalog}
          feedAt={feedAt}
          dashboard={dashboard}
          homeIntel={homeIntel}
          spotGainers={spotGainers}
          spotLosers={spotLosers}
          futuresGainers={futuresGainers}
          futuresLosers={futuresLosers}
          openAutoTradeLogin={openAutoTradeLogin}
          openSymbolChart={openSymbolChart}
        />}
        {page === 'dashboard' && hasWorkspaceSession && <DashboardPage
          stats={deferredStats}
          signals={deferredSignals}
          tickers={tickers}
          futuresTickers={futuresTickers}
          notifications={deferredNotifications}
          selected={selected}
          dashboard={dashboard}
          activeName={appSessionUser?.username || appSessionUser?.name || 'Trader'}
          roleLabel={appSessionUser?.role === 'admin' ? 'Admin' : 'User'}
          marketLabel={marketLabel}
          onMarketHome={() => navigateToPage('home')}
          onExecution={openAutoTradeLogin}
          onLogout={handleAppLogout}
          logoutBusy={logoutBusy}
        />}
        {page === 'auto-trade' && <AutoTradePage analysisStats={deferredStats} analysisNotifications={deferredNotifications} signals={deferredExecutionSignals} strategies={strategies} strategyCatalog={strategyCatalog} strategyMarketScope={strategyMarketScope} tickers={tickers} futuresTickers={futuresTickers} selected={selected} timeframes={timeframes} saveSelection={saveSelection} logoutSignal={logoutSignal} logoutBusy={logoutBusy} marketLabel={marketLabel} initialPortalView={autoTradePortalView} onMarketHome={() => navigateToPage('home')} onDashboard={() => navigateToPage('dashboard')} onLogout={handleAppLogout} onAuthChange={setAppSessionUser} onLoginSuccess={enterDashboardAfterLogin} onPortalViewChange={setAutoTradePortalView} />}
      </main>
      {chartOpen && <SymbolChartPanel
        symbol={chartSymbol}
        market={chartMarket}
        timeframe={chartTimeframe}
        latestTicker={chartMarket === 'futures' ? futuresTickers.get(chartSymbol) : tickers.get(chartSymbol)}
        onTimeframeChange={setChartTimeframe}
        onClose={() => setChartOpen(false)}
      />}
    </div>
  );

  return shell;
}

function NotificationsPanel({
  notifications,
  signals,
  onSelectTrade
}: {
  notifications: Notification[];
  signals: Signal[];
  onSelectTrade?: (tradeId: number | null) => void;
}) {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [clearBusy, setClearBusy] = useState(false);
  const [clearError, setClearError] = useState('');
  // Delete all only hides the notifications on this screen (per browser). Nothing is removed on the server,
  // so it works the same for admin and user accounts.
  // Hide by notification id (not by time) so the list always clears right away.
  const [hiddenIds, setHiddenIds] = useState<number[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem('autoTrade.notificationsHiddenIds') ?? '[]');
      return Array.isArray(parsed) ? parsed.map(Number) : [];
    } catch {
      return [];
    }
  });
  const hiddenSet = new Set(hiddenIds);
  const visibleNotifications = notifications.filter(n => !hiddenSet.has(n.id));
  const [noteMarket, setNoteMarket] = useState<'spot' | 'futures'>('spot');
  const [noteQuery, setNoteQuery] = useState('');
  const notificationMarket = (n: Notification): 'spot' | 'futures' => /futures/i.test(parseNotificationMessage(n.message).market ?? '') ? 'futures' : 'spot';
  const spotNotificationCount = visibleNotifications.filter(n => notificationMarket(n) === 'spot').length;
  const futuresNotificationCount = visibleNotifications.length - spotNotificationCount;
  // Search by trade number (T-001ABC or 68865) or by coin name (BTC, BTCUSDT).
  const searchText = noteQuery.trim().toUpperCase().replace(/^#/, '');
  const matchesSearch = (n: Notification) => {
    if (!searchText) return true;
    const id = extractSignalId(n.title);
    const label = id ? formatTradeLabel(id) : '';
    const symbol = parseNotificationMessage(n.message).symbol ?? '';
    return [id ? String(id) : '', label, symbol, n.title].some(value => value.toUpperCase().includes(searchText));
  };
  const marketNotifications = visibleNotifications.filter(n => notificationMarket(n) === noteMarket && matchesSearch(n));
  const clearAllNotifications = () => {
    const next = [...new Set([...hiddenIds, ...notifications.map(n => n.id)])].slice(-1000);
    try {
      localStorage.setItem('autoTrade.notificationsHiddenIds', JSON.stringify(next));
    } catch {
      // Hiding still works for this session when storage is blocked.
    }
    setHiddenIds(next);
    setConfirmClearOpen(false);
  };
  const signalSideById = new Map(signals.map(signal => [signal.id, signal.side]));
  return <section id="dashboard-notifications" className="panel dashboard-notifications-panel">
    <div className="section-title"><h2>Notifications</h2><p>Trade entries and exits.</p></div>
    <button type="button" className="danger-action-button notifications-clear-button" disabled={visibleNotifications.length === 0} onClick={() => setConfirmClearOpen(true)}>Delete all</button>
    {clearError && <p className="notifications-clear-error" role="alert">{clearError}</p>}
    <div className="th-tabs notifications-market-tabs">
      <button type="button" className={noteMarket === 'spot' ? 'on' : ''} onClick={() => setNoteMarket('spot')}>{`Spot (${spotNotificationCount})`}</button>
      <button type="button" className={noteMarket === 'futures' ? 'on' : ''} onClick={() => setNoteMarket('futures')}>{`Futures (${futuresNotificationCount})`}</button>
    </div>
    <input
      type="search"
      className="notifications-search"
      placeholder="Search by trade number or coin, e.g. T-001ABC, BTC"
      value={noteQuery}
      onChange={event => setNoteQuery(event.target.value)}
    />
    {confirmClearOpen && createPortal(<div className="confirm-overlay" role="dialog" aria-modal="true">
      <div className="theme-modal confirm-modal">
        <header>
          <div>
            <span className="eyebrow">Confirm</span>
            <h3>Delete all notifications?</h3>
          </div>
          <button type="button" onClick={() => setConfirmClearOpen(false)}>Close</button>
        </header>
        <p>هل أنت متأكد أنك تريد حذف جميع الإشعارات؟</p>
        <p>This hides the current notifications on this screen only. New notifications will still appear.</p>
        <div className="confirm-modal-actions">
          <button type="button" className="ghost" onClick={() => setConfirmClearOpen(false)} disabled={clearBusy}>Cancel</button>
          <button type="button" className="danger" onClick={clearAllNotifications} disabled={clearBusy}>{clearBusy ? 'Deleting...' : 'Yes, Delete'}</button>
        </div>
      </div>
    </div>, document.body)}
    <div className="notifications">
      {marketNotifications.length === 0 && <p className="notifications-empty">{searchText ? 'No notifications match this search.' : `No ${noteMarket} notifications.`}</p>}
      {marketNotifications.map(n => {
        const side = extractSide(n.message) ?? signalSideById.get(extractSignalId(n.title));
        const tradeId = extractSignalId(n.title);
        return <button type="button" key={n.id} className={`notification-card ${n.level}`} onClick={() => onSelectTrade?.(tradeId || null)}>
          <Bell size={16} />
          <div className="notification-copy">
            <div className="notification-head">
              <strong>{formatToastTitle(n)}</strong>
              <div className="notification-meta">
                <small>{time(n.time)}</small>
                <span className={`toast-outcome ${n.level}`}>{n.level === 'win' ? 'WIN' : n.level === 'loss' ? 'LOSS' : 'NEW'}</span>
              </div>
            </div>
            <span className="notification-compact-line"><b className={n.level === 'loss' ? 'bad' : n.level === 'win' ? 'good' : ''}>{formatToastSummary(n)}</b></span>
          </div>
        </button>;
      })}
    </div>
  </section>;
}

function formatToastTitle(notification: Notification) {
  const id = extractSignalId(notification.title);
  const symbol = parseNotificationMessage(notification.message).symbol ?? 'Signal';
  return id ? `${formatTradeLabel(id)} ${symbol}` : notification.title;
}

const marketScopeButtonActive = (scope: StrategyMarketScope, button: Exclude<StrategyMarketScope, 'all'>) =>
  scope === 'all' || scope === button;

const strategyMarketLabel = (_strategy: Strategy) => 'Spot';

function formatToastSummary(notification: Notification) {
  const parts = parseNotificationMessage(notification.message);
  if (parts.pnlUsdt) return `${parts.pnlUsdt}${parts.closedPrice ? ` · Closed ${parts.closedPrice}` : ''}`;
  if (parts.pnl) return `${parts.pnl}${parts.closedPrice ? ` · Closed ${parts.closedPrice}` : ''}`;
  if (parts.entryPrice) {
    const riskTargets = [parts.takeProfit ? `TP ${parts.takeProfit}` : '', parts.stopLoss ? `SL ${parts.stopLoss}` : ''].filter(Boolean).join(' · ');
    return `Entry ${parts.entryPrice}${riskTargets ? ` · ${riskTargets}` : ''}`;
  }
  return [parts.direction, parts.market].filter(Boolean).join(' · ') || notification.message;
}

function parseNotificationMessage(message: string) {
  const chunks = message.split('|').map(part => part.trim()).filter(Boolean);
  const symbolSideParts = (chunks[1] ?? '').split(/\s+/).filter(Boolean);
  return {
    market: chunks[0],
    symbol: symbolSideParts[0],
    side: symbolSideParts.includes('LONG') ? 'LONG' : symbolSideParts.includes('SHORT') ? 'SHORT' : undefined,
    direction: chunks.find(part => part.startsWith('Direction '))?.replace('Direction ', ''),
    entryPrice: chunks.find(part => part.startsWith('Entry price '))?.replace('Entry price ', ''),
    closedPrice: chunks.find(part => part.startsWith('Closed price '))?.replace('Closed price ', ''),
    takeProfit: chunks.find(part => part.startsWith('TP '))?.replace('TP ', ''),
    stopLoss: chunks.find(part => part.startsWith('SL '))?.replace('SL ', ''),
    duration: chunks.find(part => part.startsWith('Duration '))?.replace('Duration ', ''),
    pnl: chunks.find(part => part.startsWith('PnL '))?.replace('PnL ', ''),
    pnlUsdt: chunks.find(part => part.startsWith('PnL USDT '))?.replace('PnL USDT ', '')
  };
}

function getTradeChartLevels(trade: TradeChartTrade) {
  const takeProfit = trade.takeProfit ?? (trade.side === 'LONG'
    ? trade.entry * (1 + trade.expectedProfitPct / 100)
    : trade.entry * (1 - trade.expectedProfitPct / 100));
  const stopLoss = trade.stopLoss ?? (trade.side === 'LONG'
    ? trade.entry * (1 - trade.riskPct / 100)
    : trade.entry * (1 + trade.riskPct / 100));
  return { entry: trade.entry, takeProfit, stopLoss };
}

const timeframeSeconds: Record<Timeframe, number> = {
  '1m': 60,
  '5m': 5 * 60,
  '10m': 10 * 60,
  '15m': 15 * 60,
  '1h': 60 * 60,
  '2h': 2 * 60 * 60,
  '4h': 4 * 60 * 60,
  '1d': 24 * 60 * 60
};

const priceUiFlushMs = 50;

type LivePriceListener = (ticker: Ticker) => void;
const livePriceSnapshots = new Map<string, Ticker>();
const livePriceListeners = new Map<string, Set<LivePriceListener>>();

const livePriceKey = (market: MarketMode, symbol: string) => `${market}:${symbol}`;

function publishLiveTicker(market: MarketMode, ticker: Ticker) {
  const key = livePriceKey(market, ticker.symbol);
  livePriceSnapshots.set(key, ticker);
  livePriceListeners.get(key)?.forEach(listener => listener(ticker));
}

function publishLiveTickers(market: MarketMode, updates?: Ticker[]) {
  if (!Array.isArray(updates)) return;
  for (const ticker of updates) publishLiveTicker(market, ticker);
}

function subscribeLiveTicker(market: MarketMode, symbol: string, listener: LivePriceListener) {
  const key = livePriceKey(market, symbol);
  const listeners = livePriceListeners.get(key) ?? new Set<LivePriceListener>();
  listeners.add(listener);
  livePriceListeners.set(key, listeners);
  const snapshot = livePriceSnapshots.get(key);
  if (snapshot) listener(snapshot);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) livePriceListeners.delete(key);
  };
}

const chartTime = (stamp: number) => Math.floor(stamp / 1000) as UTCTimestamp;

function colorMixFallback(color: string, alphaHex: string) {
  if (color.startsWith('#') && color.length === 7) return `${color}${alphaHex}`;
  if (color.startsWith('#') && color.length === 4) {
    const [, r, g, b] = color;
    return `#${r}${r}${g}${g}${b}${b}${alphaHex}`;
  }
  return color;
}

function candleToChartData(candle: ChartCandle): CandlestickData<UTCTimestamp> {
  return {
    time: chartTime(candle.openTime),
    open: candle.open,
    high: candle.high,
    low: candle.low,
    close: candle.close
  };
}

function pricePrecisionFor(value: number) {
  const absValue = Math.abs(value);
  if (absValue >= 1000) return 2;
  if (absValue >= 1) return 4;
  return 8;
}

function mergeTickerIntoCandle(
  current: CandlestickData<UTCTimestamp> | null,
  ticker: Ticker,
  timeframe: Timeframe
): CandlestickData<UTCTimestamp> {
  const bucket = (Math.floor((ticker.eventTime / 1000) / timeframeSeconds[timeframe]) * timeframeSeconds[timeframe]) as UTCTimestamp;
  if (!current || bucket > current.time) {
    const open = current?.close ?? ticker.price;
    return {
      time: bucket,
      open,
      high: Math.max(open, ticker.price),
      low: Math.min(open, ticker.price),
      close: ticker.price
    };
  }
  if (bucket < current.time) return current;
  return {
    ...current,
    high: Math.max(current.high, ticker.price),
    low: Math.min(current.low, ticker.price),
    close: ticker.price
  };
}

type ChartLevelLines = {
  entry?: number;
  takeProfit?: number;
  stopLoss?: number;
};

function addTradeLevelLine(
  series: ISeriesApi<'Candlestick'>,
  price: number | undefined,
  title: string,
  color: string,
  soft = false
) {
  const axisTextColor = getComputedStyle(document.documentElement).getPropertyValue('--brand-text').trim() || '#ffffff';
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return;
  series.createPriceLine({
    price,
    color,
    lineWidth: soft ? 1 : 2,
    lineStyle: soft ? LineStyle.Dotted : LineStyle.Solid,
    lineVisible: true,
    axisLabelVisible: true,
    title,
    axisLabelColor: color,
    axisLabelTextColor: axisTextColor
  });
}

// Back-scroll history: when the visible range reaches the oldest loaded candle, fetch an older page and prepend it.
type ChartHistoryState = { candles: CandlestickData<UTCTimestamp>[]; loading: boolean; exhausted: boolean };
const CHART_HISTORY_PAGE = 500;
const CHART_HISTORY_TRIGGER_BARS = 25;

async function fetchOlderChartCandles(symbol: string, market: MarketMode, interval: string, endMs: number) {
  const response = await api<{ candles: ChartCandle[] }>(`/api/chart?symbol=${encodeURIComponent(symbol)}&market=${market}&interval=${interval}&limit=${CHART_HISTORY_PAGE}&endTime=${endMs}`);
  return response.candles.map(candleToChartData);
}

function attachChartHistory(
  chart: IChartApi,
  series: ISeriesApi<'Candlestick'>,
  history: ChartHistoryState,
  loadOlder: (endMs: number) => Promise<CandlestickData<UTCTimestamp>[]>,
  isStale: () => boolean
) {
  // Subscribe on the next tick so the initial view setup does not trigger a history load.
  window.setTimeout(() => {
    if (isStale()) return;
    chart.timeScale().subscribeVisibleLogicalRangeChange(range => {
      if (!range || range.from > CHART_HISTORY_TRIGGER_BARS || history.loading || history.exhausted || history.candles.length === 0) return;
      history.loading = true;
      const oldestSeconds = Number(history.candles[0].time);
      loadOlder(oldestSeconds * 1000 - 1)
        .then(older => {
          if (isStale()) return;
          const known = new Set(history.candles.map(candle => Number(candle.time)));
          const fresh = older.filter(candle => Number(candle.time) < oldestSeconds && !known.has(Number(candle.time)));
          if (fresh.length === 0) {
            history.exhausted = true;
            return;
          }
          const before = chart.timeScale().getVisibleLogicalRange();
          history.candles = [...fresh, ...history.candles];
          series.setData(history.candles);
          if (before) chart.timeScale().setVisibleLogicalRange({ from: before.from + fresh.length, to: before.to + fresh.length });
        })
        .catch(() => undefined)
        .finally(() => {
          history.loading = false;
        });
    });
  }, 0);
}

function BinanceLiveChart({
  symbol,
  market,
  timeframe,
  latestTicker,
  levels
}: {
  symbol: string;
  market: MarketMode;
  timeframe: Timeframe;
  latestTicker?: Ticker;
  levels?: ChartLevelLines;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const lastCandleRef = useRef<CandlestickData<UTCTimestamp> | null>(null);
  const historyRef = useRef<ChartHistoryState>({ candles: [], loading: false, exhausted: false });
  const pricePrecisionRef = useRef(pricePrecisionFor(latestTicker?.price ?? 1));
  const timeframeRef = useRef(timeframe);
  const chartReadyRef = useRef(false);
  const [chartState, setChartState] = useState<'loading' | 'ready' | 'error'>('loading');

  const applyLiveTicker = (ticker: Ticker) => {
    if (!chartReadyRef.current) return;
    const series = seriesRef.current;
    if (!series) return;
    const nextPrecision = pricePrecisionFor(ticker.price);
    if (pricePrecisionRef.current !== nextPrecision) {
      pricePrecisionRef.current = nextPrecision;
      series.applyOptions({
        priceFormat: {
          type: 'price',
          precision: nextPrecision,
          minMove: 0.00000001
        }
      });
    }
    const nextCandle = mergeTickerIntoCandle(lastCandleRef.current, ticker, timeframeRef.current);
    lastCandleRef.current = nextCandle;
    const history = historyRef.current;
    const lastLoaded = history.candles.at(-1);
    if (lastLoaded && Number(lastLoaded.time) === Number(nextCandle.time)) history.candles[history.candles.length - 1] = nextCandle;
    else if (!lastLoaded || Number(nextCandle.time) > Number(lastLoaded.time)) history.candles.push(nextCandle);
    series.update(nextCandle);
  };

  useEffect(() => {
    timeframeRef.current = timeframe;
  }, [timeframe]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let cancelled = false;
    setChartState('loading');
    chartReadyRef.current = false;
    lastCandleRef.current = null;
    chartRef.current?.remove();
    const rootStyles = getComputedStyle(document.documentElement);
    const cssVar = (name: string, fallback: string) => rootStyles.getPropertyValue(name).trim() || fallback;
    const chartBg = cssVar('--panel-strong', '#131722');
    const chartText = cssVar('--soft-text', '#d1d5db');
    const chartGrid = colorMixFallback(cssVar('--border', '#334155'), '22');
    const chartScale = colorMixFallback(cssVar('--border', '#334155'), '55');
    const candleUp = cssVar('--success', '#00b894');
    const candleDown = cssVar('--danger', '#ff4d5a');
    const entryColor = cssVar('--accent', '#3b82f6');
    const takeProfitColor = cssVar('--success', '#22c55e');
    const stopLossColor = cssVar('--danger', '#ef4444');
    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: {
        background: { color: chartBg },
        textColor: chartText
      },
      grid: {
        vertLines: { color: chartGrid },
        horzLines: { color: chartGrid }
      },
      rightPriceScale: {
        borderColor: chartScale
      },
      timeScale: {
        borderColor: chartScale,
        timeVisible: true,
        secondsVisible: false
      },
      crosshair: {
        mode: 0
      }
    });
    const initialPrecision = pricePrecisionFor(latestTicker?.price ?? 1);
    pricePrecisionRef.current = initialPrecision;
    const series = chart.addSeries(CandlestickSeries, {
      upColor: candleUp,
      downColor: candleDown,
      borderUpColor: candleUp,
      borderDownColor: candleDown,
      wickUpColor: candleUp,
      wickDownColor: candleDown,
      priceFormat: {
        type: 'price',
        precision: initialPrecision,
        minMove: 0.00000001
      }
    });
    addTradeLevelLine(series, levels?.entry, 'Entry', entryColor);
    addTradeLevelLine(series, levels?.takeProfit, 'TP', takeProfitColor);
    addTradeLevelLine(series, levels?.stopLoss, 'SL', stopLossColor);
    chartRef.current = chart;
    seriesRef.current = series;
    const resizeObserver = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      chart.applyOptions({ width: rect.width, height: rect.height });
    });
    resizeObserver.observe(container);
    api<{ candles: ChartCandle[] }>(`/api/chart?symbol=${encodeURIComponent(symbol)}&market=${market}&interval=${timeframe}&limit=${CHART_HISTORY_PAGE}`)
      .then(response => {
        if (cancelled) return;
        const data = response.candles.map(candleToChartData);
        historyRef.current = { candles: data, loading: false, exhausted: false };
        series.setData(data);
        lastCandleRef.current = data.at(-1) ?? null;
        chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, data.length - 150), to: data.length + 3 });
        attachChartHistory(chart, series, historyRef.current, older => fetchOlderChartCandles(symbol, market, timeframe, older), () => cancelled);
        chartReadyRef.current = true;
        if (latestTicker) applyLiveTicker(latestTicker);
        setChartState('ready');
      })
      .catch(() => {
        if (!cancelled) setChartState('error');
      });
    return () => {
      cancelled = true;
      resizeObserver.disconnect();
      chart.remove();
      chartReadyRef.current = false;
      chartRef.current = null;
      seriesRef.current = null;
      lastCandleRef.current = null;
    };
  }, [symbol, market, timeframe, levels?.entry, levels?.takeProfit, levels?.stopLoss]);

  useEffect(() => subscribeLiveTicker(market, symbol, applyLiveTicker), [market, symbol]);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let reconnectTimeout = 0;
    let closed = false;
    const sendChartWatch = () => {
      if (!socket || socket.readyState !== WebSocket.OPEN) return;
      socket.send(JSON.stringify({
        type: 'watchPrices',
        payload: market === 'spot'
          ? { spotSymbols: [symbol], futuresSymbols: [] }
          : { spotSymbols: [], futuresSymbols: [symbol] }
      }));
    };
    const connect = () => {
      socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/stream?topics=prices`);
      socket.onopen = sendChartWatch;
      socket.onmessage = event => {
        try {
          const { type, payload } = JSON.parse(event.data);
          if (type !== 'prices') return;
          const updates = market === 'spot' ? payload?.spotUpdates : payload?.futuresUpdates;
          if (!Array.isArray(updates)) return;
          const ticker = updates.find((item: Ticker) => item.symbol === symbol);
          if (!ticker) return;
          publishLiveTicker(market, ticker);
          applyLiveTicker(ticker);
        } catch {
          // Keep the chart stream isolated from malformed messages.
        }
      };
      socket.onclose = () => {
        if (closed) return;
        reconnectTimeout = window.setTimeout(connect, 1200);
      };
      socket.onerror = () => {
        socket?.close();
      };
    };
    connect();
    return () => {
      closed = true;
      if (reconnectTimeout) window.clearTimeout(reconnectTimeout);
      socket?.close();
    };
  }, [market, symbol]);

  return <div className="binance-chart-stage">
    <div ref={containerRef} className="binance-live-chart" />
    {chartState === 'loading' && <div className="trade-chart-state">Loading Binance stream...</div>}
    {chartState === 'error' && <div className="trade-chart-state error">Unable to load Binance chart.</div>}
  </div>;
}

function TradeChartModal({ trade, latestTicker, onClose }: { trade: TradeChartTrade | null; latestTicker?: Ticker; onClose: () => void }) {
  if (!trade) return null;
  const levels = getTradeChartLevels(trade);
  const pnl = trade.pnlLabel ?? (typeof trade.pnl === 'number' ? `${trade.pnl >= 0 ? '+' : ''}${trade.pnl.toFixed(2)}%` : '--');
  const feedLabel = trade.market === 'futures' ? `${trade.symbol}.P` : trade.symbol;
  return <div className="trade-chart-overlay" role="dialog" aria-modal="true" onMouseDown={event => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section className={`trade-chart-modal ${trade.status.toLowerCase()}`}>
      <header className="trade-chart-head">
        <div>
          <span>{formatTradeLabel(trade.id)} | {trade.market.toUpperCase()} | {trade.timeframe}</span>
          <h3>{trade.symbol} {trade.side}</h3>
        </div>
        <div className="trade-chart-status">
          <b className={trade.status === 'WIN' ? 'good' : trade.status === 'LOSS' ? 'bad' : ''}>{trade.status === 'OPEN' ? 'ENTRY' : trade.status}</b>
          <strong className={trade.status === 'LOSS' || (trade.pnl ?? 0) < 0 ? 'bad' : 'good'}>{pnl}</strong>
          <button type="button" onClick={onClose}>Close</button>
        </div>
      </header>
      <div className="trade-chart-levels">
        <span><b>Entry</b><em>{fmt(levels.entry)}</em></span>
        <span><b>TP</b><em>{fmt(levels.takeProfit)}</em></span>
        <span><b>SL</b><em>{fmt(levels.stopLoss)}</em></span>
        <span><b>Live</b><em>{latestTicker ? fmt(latestTicker.price) : '-'}</em></span>
      </div>
      <div className="trade-chart-canvas binance-chart-canvas">
        <BinanceLiveChart
          key={`${trade.id}:${feedLabel}:${trade.timeframe}`}
          symbol={trade.symbol}
          market={trade.market}
          timeframe={trade.timeframe}
          latestTicker={latestTicker}
          levels={levels}
        />
      </div>
    </section>
  </div>;
}

function ThemeStudio({
  currentTheme,
  onPick
}: {
  currentTheme: Theme;
  onPick: (theme: Theme) => void;
}) {
  const currentThemeItem = themes.find(item => item.id === currentTheme) ?? themes[0];
  const nextTheme = currentTheme === 'light' ? 'black' : 'light';
  const themeIcon = currentTheme === 'light' ? <Sun size={18} /> : <Moon size={18} />;
  return <div className={`theme-studio theme-control ${currentTheme}`}>
    <button
      type="button"
      className="theme-toggle active"
      onClick={() => onPick(nextTheme)}
      aria-label={`Switch to ${(themes.find(item => item.id === nextTheme) ?? themes[0]).name} theme`}
    >
      <span className="theme-toggle-icon">{themeIcon}</span>
      <span>{currentThemeItem.name}</span>
    </button>
  </div>;
}

function ThemePanel({
  currentTheme,
  currentStyle,
  onPick,
  onPickStyle,
  onClose
}: {
  currentTheme: Theme;
  currentStyle: ThemeStyle;
  onPick: (theme: Theme) => void;
  onPickStyle: (style: ThemeStyle) => void;
  onClose: () => void;
}) {
  return <div className="theme-overlay" role="presentation" onClick={onClose}>
    <section className="theme-modal" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
      <header>
        <div>
          <p className="eyebrow">Theme Studio</p>
          <h2>Choose System Style</h2>
        </div>
        <button onClick={onClose}>Close</button>
      </header>
      <div className="theme-mode-switch" aria-label="Theme mode">
        {themes.map(item => <button key={item.id} className={currentTheme === item.id ? 'active' : ''} onClick={() => onPick(item.id)}>
          {item.id === 'light' ? <Sun size={16} /> : item.id === 'black' ? <Gauge size={16} /> : <Moon size={16} />}
          <span>{item.name}</span>
        </button>)}
      </div>
      <div className="theme-showcase">
        {themeStyles.map(item => <button key={item.id} className={currentStyle === item.id ? `theme-showcase-card style-${item.id} active` : `theme-showcase-card style-${item.id}`} onClick={() => {
          onPickStyle(item.id);
        }}>
          <div className="showcase-top">
            <span>{item.name}</span>
            <b>{currentStyle === item.id ? 'ACTIVE' : 'SELECT'}</b>
          </div>
          <small className="showcase-summary">{item.summary}</small>
          <div className="showcase-screen">
            <aside>
              <i />
              <i />
              <i />
            </aside>
            <main>
              <span />
              <span />
              <div>
                <i />
                <i />
                <i />
              </div>
              <b />
            </main>
          </div>
          <div className="showcase-palette">
            <i />
            <i />
            <i />
            <i />
          </div>
        </button>)}
      </div>
    </section>
  </div>;
}

function MarketSelectPage({ onSelect }: { onSelect: (marketFamily: MarketFamily) => void }) {
  return <section className="market-select-page">
    <div className="market-select-lockup">
      <span className="market-select-kicker">Trading Gateway</span>
      <h1><span>Auto Trading</span><span>System</span></h1>
      <CompanyAttribution className="market-select-company" />
    </div>
    <div className="market-select-grid">
      <button type="button" className="market-select-card crypto" onClick={() => onSelect('crypto')}>
        <span className="market-select-copy">
          <small>Crypto Workspace</small>
          <strong>Crypto Market</strong>
        </span>
        <span className="market-select-action"><ArrowUpRight size={20} /></span>
      </button>
      <button type="button" className="market-select-card stocks" onClick={() => onSelect('us-stocks')}>
        <span className="market-select-copy">
          <small>Equities Workspace</small>
          <strong>US Stock Market</strong>
        </span>
        <span className="market-select-action"><ArrowUpRight size={20} /></span>
      </button>
      <button type="button" className="market-select-card saudi" onClick={() => onSelect('saudi-stocks')}>
        <span className="market-select-copy">
          <small>Tadawul Workspace</small>
          <strong>Saudi Stock Market</strong>
        </span>
        <span className="market-select-action"><ArrowUpRight size={20} /></span>
      </button>
    </div>
  </section>;
}

const usMarketIndexes = [
  { symbol: 'SPX', name: 'S&P 500', value: '6,421.18', change: 0.42, meta: 'Large-cap benchmark' },
  { symbol: 'NDX', name: 'Nasdaq 100', value: '22,908.74', change: 0.68, meta: 'Growth leadership' },
  { symbol: 'DJI', name: 'Dow Jones', value: '44,216.09', change: 0.24, meta: 'Blue-chip average' },
  { symbol: 'RUT', name: 'Russell 2000', value: '2,286.41', change: -0.18, meta: 'Small-cap breadth' },
  { symbol: 'VIX', name: 'Volatility Index', value: '14.82', change: -3.21, meta: 'Risk pressure' },
  { symbol: '10Y', name: 'US 10Y Yield', value: '4.18%', change: 0.05, meta: 'Rates regime' }
];

const usMarketPulse = [
  { label: 'Market Regime', value: 'Risk-On', detail: 'Indexes above rising 20D trend', tone: 'good' },
  { label: 'VIX Pressure', value: 'Low', detail: 'Volatility below stress threshold', tone: 'good' },
  { label: 'Breadth', value: '63%', detail: 'S&P 500 members above 50D MA', tone: 'good' },
  { label: 'Rates Drag', value: 'Moderate', detail: '10Y yield still caps duration assets', tone: 'warning' },
  { label: 'Dollar Impact', value: 'Neutral', detail: 'DXY range-bound vs mega-cap earnings', tone: '' },
  { label: 'Liquidity', value: 'Healthy', detail: 'Volume concentrated in leaders', tone: 'good' }
];

const usSectors = [
  { name: 'Technology', ticker: 'XLK', change: 1.12, strength: 92 },
  { name: 'Communication', ticker: 'XLC', change: 0.84, strength: 84 },
  { name: 'Financials', ticker: 'XLF', change: 0.51, strength: 72 },
  { name: 'Industrials', ticker: 'XLI', change: 0.34, strength: 66 },
  { name: 'Healthcare', ticker: 'XLV', change: -0.12, strength: 48 },
  { name: 'Energy', ticker: 'XLE', change: -0.38, strength: 41 },
  { name: 'Utilities', ticker: 'XLU', change: -0.44, strength: 37 },
  { name: 'Real Estate', ticker: 'XLRE', change: -0.61, strength: 31 }
];

const usScannerGroups = [
  {
    title: 'Breakout Candidates',
    icon: <ArrowUpRight size={18} />,
    rows: [
      { symbol: 'NVDA', name: 'NVIDIA', metric: '+2.4%', note: 'Clearing 20D range high' },
      { symbol: 'MSFT', name: 'Microsoft', metric: '+1.1%', note: 'Cloud leadership continuation' },
      { symbol: 'AVGO', name: 'Broadcom', metric: '+1.8%', note: 'Semis relative strength' }
    ]
  },
  {
    title: 'Unusual Volume',
    icon: <Activity size={18} />,
    rows: [
      { symbol: 'TSLA', name: 'Tesla', metric: '1.9x', note: 'Options-led flow expansion' },
      { symbol: 'AMD', name: 'Advanced Micro Devices', metric: '1.6x', note: 'AI hardware rotation' },
      { symbol: 'JPM', name: 'JPMorgan', metric: '1.4x', note: 'Financials accumulation' }
    ]
  },
  {
    title: 'Relative Strength',
    icon: <Target size={18} />,
    rows: [
      { symbol: 'META', name: 'Meta Platforms', metric: '94 RS', note: 'Outperforming Nasdaq 100' },
      { symbol: 'COST', name: 'Costco', metric: '89 RS', note: 'Defensive growth bid' },
      { symbol: 'LLY', name: 'Eli Lilly', metric: '87 RS', note: 'Healthcare leadership' }
    ]
  }
];

const usMegaCaps = [
  { rank: 1, symbol: 'NVDA', name: 'NVIDIA', price: '$1,024.70', cap: '$2.52T', change: 2.14 },
  { rank: 2, symbol: 'MSFT', name: 'Microsoft', price: '$487.22', cap: '$3.62T', change: 0.76 },
  { rank: 3, symbol: 'AAPL', name: 'Apple', price: '$212.44', cap: '$3.18T', change: -0.22 },
  { rank: 4, symbol: 'AMZN', name: 'Amazon', price: '$221.09', cap: '$2.36T', change: 0.58 },
  { rank: 5, symbol: 'META', name: 'Meta Platforms', price: '$648.31', cap: '$1.64T', change: 1.03 },
  { rank: 6, symbol: 'GOOGL', name: 'Alphabet', price: '$188.76', cap: '$2.31T', change: 0.41 }
];

const usEarningsRadar = [
  { symbol: 'NVDA', date: 'This week', eps: '$5.58 est.', setup: 'AI demand and gross margin guidance' },
  { symbol: 'CRM', date: 'Next week', eps: '$2.61 est.', setup: 'Enterprise software spending read-through' },
  { symbol: 'COST', date: 'Next week', eps: '$4.24 est.', setup: 'Consumer resilience and membership growth' },
  { symbol: 'ADBE', date: 'Upcoming', eps: '$4.72 est.', setup: 'Creative AI monetization update' }
];

const usBriefingCards = [
  { source: 'US Market Desk', tag: 'Macro', title: 'Treasury yields and mega-cap earnings define the next equity rotation.' },
  { source: 'Strategy Pulse', tag: 'Breadth', title: 'Participation is strongest in technology, communication services, and financials.' },
  { source: 'Risk Monitor', tag: 'Volatility', title: 'VIX remains below stress levels while index trend structure stays constructive.' },
  { source: 'Earnings Radar', tag: 'Events', title: 'AI infrastructure, cloud margins, and consumer demand are the key earnings themes.' }
];

const saudiMarketIndexes = [
  { symbol: 'TASI', name: 'Tadawul All Share', value: '12,184.42', change: 0.31, meta: 'Main market benchmark' },
  { symbol: 'NOMU', name: 'Parallel Market', value: '26,908.15', change: 0.74, meta: 'Growth companies board' },
  { symbol: 'MT30', name: 'Saudi Blue Chips', value: '1,584.22', change: 0.28, meta: 'Large-cap liquidity' },
  { symbol: 'REIT', name: 'Saudi REITs', value: '4,912.80', change: -0.12, meta: 'Yield-sensitive names' }
];

const saudiMarketPulse = [
  { label: 'Market Regime', value: 'Constructive', detail: 'TASI holding above short-term trend support', tone: 'good' },
  { label: 'Liquidity', value: 'Selective', detail: 'Turnover concentrated in banks and energy leaders', tone: 'warning' },
  { label: 'Breadth', value: '58%', detail: 'Advancers leading decliners in active names', tone: 'good' },
  { label: 'Risk Watch', value: 'Oil / Rates', detail: 'Energy prices and funding costs remain key drivers', tone: '' }
];

const saudiSectors = [
  { name: 'Banks', ticker: 'TBNI', change: 0.66, strength: 86 },
  { name: 'Energy', ticker: 'TENI', change: 0.34, strength: 74 },
  { name: 'Materials', ticker: 'TMTI', change: -0.18, strength: 49 },
  { name: 'Telecom', ticker: 'TTEL', change: 0.42, strength: 68 },
  { name: 'Healthcare', ticker: 'THEA', change: 0.21, strength: 62 },
  { name: 'REITs', ticker: 'TRIT', change: -0.28, strength: 38 }
];

const saudiScannerGroups = [
  {
    title: 'TASI Leaders',
    icon: <ArrowUpRight size={18} />,
    rows: [
      { symbol: '1120', name: 'Al Rajhi Bank', metric: '+0.9%', note: 'Banking leadership and high liquidity' },
      { symbol: '2222', name: 'Saudi Aramco', metric: '+0.4%', note: 'Energy anchor holding support' },
      { symbol: '7010', name: 'stc', metric: '+0.7%', note: 'Telecom relative strength' }
    ]
  },
  {
    title: 'Volume Focus',
    icon: <Activity size={18} />,
    rows: [
      { symbol: '2010', name: 'SABIC', metric: '1.5x', note: 'Materials flow above average' },
      { symbol: '1180', name: 'SNB', metric: '1.3x', note: 'Financial accumulation watch' },
      { symbol: '1211', name: 'Maaden', metric: '1.4x', note: 'Commodity-linked momentum' }
    ]
  },
  {
    title: 'Swing Setups',
    icon: <Target size={18} />,
    rows: [
      { symbol: '4002', name: 'Mouwasat', metric: '82 RS', note: 'Healthcare trend continuation' },
      { symbol: '7203', name: 'Elm', metric: '88 RS', note: 'Digital services strength' },
      { symbol: '2082', name: 'ACWA Power', metric: '79 RS', note: 'Energy transition demand' }
    ]
  }
];

const saudiBlueChips = [
  { rank: 1, symbol: '1120', name: 'Al Rajhi Bank', price: 'SAR 88.40', cap: 'SAR 354B', change: 0.92 },
  { rank: 2, symbol: '2222', name: 'Saudi Aramco', price: 'SAR 29.10', cap: 'SAR 7.04T', change: 0.38 },
  { rank: 3, symbol: '1180', name: 'Saudi National Bank', price: 'SAR 38.75', cap: 'SAR 231B', change: 0.54 },
  { rank: 4, symbol: '2010', name: 'SABIC', price: 'SAR 76.20', cap: 'SAR 229B', change: -0.18 },
  { rank: 5, symbol: '7010', name: 'stc', price: 'SAR 42.85', cap: 'SAR 214B', change: 0.71 },
  { rank: 6, symbol: '7203', name: 'Elm', price: 'SAR 905.00', cap: 'SAR 72B', change: 1.12 }
];

const saudiBriefingCards = [
  { source: 'Tadawul Desk', tag: 'TASI', title: 'Banking and telecom leadership keeps the Saudi market structure constructive.' },
  { source: 'Sector Pulse', tag: 'Rotation', title: 'Liquidity is rotating between banks, energy, healthcare, and digital services.' },
  { source: 'Risk Monitor', tag: 'Macro', title: 'Oil price direction and rate expectations remain the main external drivers.' },
  { source: 'Nomu Radar', tag: 'Growth', title: 'Parallel market names need tighter risk controls because liquidity is thinner.' }
];

function USStockHomePage({
  query,
  setQuery,
  openAutoTradeLogin
}: {
  query: string;
  setQuery: (value: string) => void;
  openAutoTradeLogin: () => void;
}) {
  const stockResults = useMemo(() => {
    const needle = query.trim().toUpperCase();
    if (!needle) return [];
    return usMegaCaps.filter(item => item.symbol.includes(needle) || item.name.toUpperCase().includes(needle)).slice(0, 6);
  }, [query]);

  return <>
    <section className="home-launchpad us-stock-hero">
      <div className="home-launchpad-copy">
        <div className="product-identity-lockup home-product-lockup">
          <img src={brandLogoSrc} alt="" aria-hidden="true" />
          <div>
            <span className="us-hero-kicker">US Market Command Center</span>
            <h1>{productName}</h1>
            <CompanyAttribution />
          </div>
        </div>
        <div className="home-cta-row">
          <button type="button" className="home-cta-primary" onClick={openAutoTradeLogin}>
            <Bot size={30} />
            <span><strong>Join Auto Trading System</strong></span>
          </button>
          <a className="home-cta-secondary" href="https://t.me/Autotradingbot71" target="_blank" rel="noopener noreferrer">
            <Send size={22} />
            <span><strong>Join Free Trades on Telegram</strong></span>
          </a>
        </div>
        <div className="home-login-row">
          <button type="button" className="home-cta-login" onClick={openAutoTradeLogin}>
            <KeyRound size={30} />
            <span><strong>Log in to your account</strong></span>
          </button>
        </div>
      </div>
    </section>

    <section className="us-market-overview">
      <div className="home-top-market-head">
        <div>
          <span className="eyebrow">NYSE / Nasdaq intelligence</span>
          <h2>US Market Overview</h2>
        </div>
        <div className="home-news-badge">
          <Gauge size={16} />
          <span>Live-ready workspace</span>
        </div>
      </div>
      <div className="us-index-grid">
        {usMarketIndexes.map(item => <article key={item.symbol} className="us-index-card">
          <div>
            <span>{item.symbol}</span>
            <small>{item.name}</small>
          </div>
          <strong>{item.value}</strong>
          <footer>
            <b className={item.change >= 0 ? 'good' : 'bad'}>{formatSignedPct(item.change)}</b>
            <small>{item.meta}</small>
          </footer>
        </article>)}
      </div>
      <div className="search-panel home-search-panel us-stock-search">
        <Search size={20} />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search US stocks: AAPL, MSFT, NVDA, TSLA..." />
        <span>US equities workspace | indexes, sectors, earnings, scanners, and sentiment</span>
      </div>
      {stockResults.length > 0 && <section className="results home-results">
        {stockResults.map(item => <article key={item.symbol}>
          <strong>{item.symbol}</strong>
          <span>{item.name}</span>
          <b>{item.price}</b>
          <small className={item.change >= 0 ? 'good' : 'bad'}>{formatSignedPct(item.change)}</small>
        </article>)}
      </section>}
    </section>

    <section className="home-signal-shell us-pulse-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Macro and risk model</span>
          <h2>US Market Pulse</h2>
        </div>
      </div>
      <div className="home-signal-grid">
        {usMarketPulse.map(item => <article key={item.label} className="home-signal-card us-pulse-card">
          <span>{item.label}</span>
          <strong className={item.tone}>{item.value}</strong>
          <small>{item.detail}</small>
        </article>)}
      </div>
    </section>

    <section className="us-sector-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Sector rotation</span>
          <h2>Institutional Heatmap</h2>
        </div>
        <div className="home-news-badge">
          <Activity size={16} />
          <span>Relative strength</span>
        </div>
      </div>
      <div className="us-sector-grid">
        {usSectors.map(sector => <article key={sector.ticker} className="us-sector-card">
          <div>
            <span>{sector.ticker}</span>
            <strong>{sector.name}</strong>
          </div>
          <b className={sector.change >= 0 ? 'good' : 'bad'}>{formatSignedPct(sector.change)}</b>
          <div className="us-sector-meter"><i style={{ width: `${sector.strength}%` }} /></div>
        </article>)}
      </div>
    </section>

    <section className="us-scanner-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Opportunity scanner</span>
          <h2>Advanced Stock Signals</h2>
        </div>
      </div>
      <div className="us-scanner-grid">
        {usScannerGroups.map(group => <article key={group.title} className="home-leader-card us-scanner-card">
          <div className="home-intel-head">
            <div>
              <span className="eyebrow">{group.title}</span>
              <h3>{group.title}</h3>
            </div>
            {group.icon}
          </div>
          <div className="home-leader-list">
            {group.rows.map(row => <div key={`${group.title}-${row.symbol}`} className="home-leader-row us-scanner-row">
              <div>
                <strong>{row.symbol}</strong>
                <small>{row.name}</small>
              </div>
              <div className="home-leader-values">
                <b>{row.metric}</b>
                <small>{row.note}</small>
              </div>
            </div>)}
          </div>
        </article>)}
      </div>
    </section>

    <section className="home-marketcap-shell us-megacap-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">US mega caps</span>
          <h2>Leadership Board</h2>
        </div>
        <div className="home-news-badge">
          <Globe2 size={16} />
          <span>Market leaders</span>
        </div>
      </div>
      <div className="home-marketcap-list">
        {usMegaCaps.map(asset => <div key={asset.symbol} className="home-marketcap-row">
          <div className="home-marketcap-rank">#{asset.rank}</div>
          <div className="home-marketcap-copy">
            <strong>{asset.symbol}</strong>
            <small>{asset.name}</small>
          </div>
          <div className="home-marketcap-values">
            <b>{asset.price}</b>
            <small>{asset.cap} | <span className={asset.change >= 0 ? 'good' : 'bad'}>{formatSignedPct(asset.change)}</span></small>
          </div>
        </div>)}
      </div>
    </section>

    <section className="us-events-news-grid">
      <section className="home-news-shell us-earnings-shell">
        <div className="home-live-board-head">
          <div>
            <span className="eyebrow">Earnings radar</span>
            <h2>Upcoming Catalysts</h2>
          </div>
          <div className="home-news-badge">
            <CalendarDays size={16} />
            <span>Event risk</span>
          </div>
        </div>
        <div className="us-earnings-list">
          {usEarningsRadar.map(item => <article key={item.symbol} className="us-earnings-card">
            <strong>{item.symbol}</strong>
            <span>{item.date}</span>
            <b>{item.eps}</b>
            <small>{item.setup}</small>
          </article>)}
        </div>
      </section>

      <section className="home-news-shell us-briefing-shell">
        <div className="home-live-board-head">
          <div>
            <span className="eyebrow">US market briefing</span>
            <h2>News &amp; Sentiment</h2>
          </div>
          <div className="home-news-badge">
            <Newspaper size={16} />
            <span>Equities only</span>
          </div>
        </div>
        <div className="home-news-grid">
          {usBriefingCards.map(item => <article key={item.title} className="home-news-card us-briefing-card">
            <div className="home-news-top">
              <span>{item.source}</span>
              <small>{item.tag}</small>
            </div>
            <strong>{item.title}</strong>
            <div className="home-news-tags"><b>US STOCKS</b><b>{item.tag.toUpperCase()}</b></div>
          </article>)}
        </div>
      </section>
    </section>
  </>;
}

function SaudiStockHomePage({
  query,
  setQuery,
  openAutoTradeLogin,
  saudiMarket
}: {
  query: string;
  setQuery: (value: string) => void;
  openAutoTradeLogin: () => void;
  saudiMarket: SaudiMarketResponse;
}) {
  const hasSaudiConnection = saudiMarket.configured;
  const hasLiveSaudiData = saudiMarket.ok && saudiMarket.configured;
  const saudiFreshnessLabel = hasLiveSaudiData
    ? saudiMarket.stale ? 'Cached' : saudiMarket.isDelayed ? '15-min delayed' : 'Real-time'
    : hasSaudiConnection ? 'Waiting for cache' : 'API Key Required';
  const saudiFeedLabel = hasLiveSaudiData
    ? saudiMarket.stale ? 'Cached feed' : saudiMarket.isDelayed ? '15-min delayed feed' : 'Real-time feed'
    : hasSaudiConnection ? 'SAHMK connected' : 'Connect SAHMK';
  const serverRefreshMinutes = Math.max(1, Math.round((saudiMarket.refreshIntervalMs ?? 0) / 60_000));
  const saudiSnapshotDetail = hasLiveSaudiData
    ? saudiMarket.stale
      ? (saudiMarket.message ?? 'Showing the latest saved market snapshot')
      : `Server refresh every ${serverRefreshMinutes} minutes`
    : hasSaudiConnection ? (saudiMarket.message ?? 'Waiting for the first saved market snapshot') : 'Set SAHMK_API_KEY on the server';
  const summaryRows = [
    {
      symbol: saudiMarket.summary?.index ?? 'TASI',
      name: 'Tadawul All Share',
      value: saudiMarket.summary?.index_value,
      change: saudiMarket.summary?.index_change_percent,
      meta: saudiMarket.summary?.market_mood ?? 'Main market benchmark'
    },
    {
      symbol: saudiMarket.nomuSummary?.index ?? 'NOMU',
      name: 'Parallel Market',
      value: saudiMarket.nomuSummary?.index_value,
      change: saudiMarket.nomuSummary?.index_change_percent,
      meta: saudiMarket.nomuSummary?.market_mood ?? 'Growth companies board'
    },
    {
      symbol: 'ADV',
      name: 'Advancers',
      value: saudiMarket.summary?.advancing,
      change: null,
      meta: `${saudiMarket.summary?.declining ?? '-'} declining`
    },
    {
      symbol: 'VOL',
      name: 'TASI Volume',
      value: saudiMarket.summary?.total_volume,
      change: null,
      meta: 'Total traded shares'
    }
  ];
  const livePulse = [
    { label: 'Data Source', value: hasSaudiConnection ? saudiMarket.source : 'Not Connected', detail: saudiMarket.message ?? 'SAHMK market data adapter', tone: hasLiveSaudiData && !saudiMarket.stale ? 'good' : 'warning' },
    { label: 'Freshness', value: saudiFreshnessLabel, detail: hasSaudiConnection ? 'Reported by the data provider' : 'Set SAHMK_API_KEY on the server', tone: hasLiveSaudiData && !saudiMarket.isDelayed ? 'good' : 'warning' },
    { label: 'Breadth', value: hasLiveSaudiData ? `${saudiMarket.summary?.advancing ?? 0}/${saudiMarket.summary?.declining ?? 0}` : '-', detail: 'Advancers vs decliners on TASI', tone: 'good' },
    { label: 'Updated', value: hasLiveSaudiData ? entryTime(saudiMarket.updatedAt) : '-', detail: saudiSnapshotDetail, tone: '' }
  ];
  const sectorRows = hasLiveSaudiData && saudiMarket.sectors.length > 0
    ? saudiMarket.sectors.slice(0, 6).map(sector => ({
      name: sector.name,
      ticker: sector.id ?? sector.name,
      change: sector.change_percent ?? sector.avg_change_percent ?? 0,
      strength: Math.min(100, Math.max(8, 50 + ((sector.change_percent ?? sector.avg_change_percent ?? 0) * 12)))
    }))
    : [];
  const leaderRows = hasLiveSaudiData && saudiMarket.valueLeaders.length > 0
    ? saudiMarket.valueLeaders.slice(0, 6)
    : [];
  const liveScannerGroups = [
    {
      title: 'Top Gainers',
      icon: <ArrowUpRight size={18} />,
      rows: saudiMarket.gainers.slice(0, 4).map(row => ({
        symbol: row.symbol,
        name: row.name_en ?? row.name ?? 'Saudi listed company',
        metric: formatSignedPct(row.change_percent ?? 0),
        note: typeof row.price === 'number' ? `SAR ${fmt(row.price)}` : 'Latest quote'
      }))
    },
    {
      title: 'Top Losers',
      icon: <ArrowDownRight size={18} />,
      rows: saudiMarket.losers.slice(0, 4).map(row => ({
        symbol: row.symbol,
        name: row.name_en ?? row.name ?? 'Saudi listed company',
        metric: formatSignedPct(row.change_percent ?? 0),
        note: typeof row.price === 'number' ? `SAR ${fmt(row.price)}` : 'Latest quote'
      }))
    },
    {
      title: 'Volume Leaders',
      icon: <Activity size={18} />,
      rows: saudiMarket.volumeLeaders.slice(0, 4).map(row => ({
        symbol: row.symbol,
        name: row.name_en ?? row.name ?? 'Saudi listed company',
        metric: typeof row.volume === 'number' ? fmtCompactMoney(row.volume) : '-',
        note: typeof row.value === 'number' ? `Value SAR ${fmtCompactMoney(row.value)}` : 'Trading volume'
      }))
    }
  ].filter(group => group.rows.length > 0);
  const stockResults = useMemo(() => {
    const needle = query.trim().toUpperCase();
    if (!needle) return [];
    return leaderRows.filter(item => item.symbol.includes(needle) || (item.name_en ?? item.name ?? '').toUpperCase().includes(needle)).slice(0, 6);
  }, [leaderRows, query]);

  return <>
    <section className="home-launchpad saudi-stock-hero">
      <div className="home-launchpad-copy">
        <div className="product-identity-lockup home-product-lockup">
          <img src={brandLogoSrc} alt="" aria-hidden="true" />
          <div>
            <span className="saudi-hero-kicker">Saudi Market Command Center</span>
            <h1>{productName}</h1>
            <CompanyAttribution />
          </div>
        </div>
        <div className="home-cta-row">
          <button type="button" className="home-cta-primary" onClick={openAutoTradeLogin}>
            <Bot size={30} />
            <span><strong>Join Auto Trading System</strong></span>
          </button>
          <a className="home-cta-secondary" href="https://t.me/Autotradingbot71" target="_blank" rel="noopener noreferrer">
            <Send size={22} />
            <span><strong>Join Free Trades on Telegram</strong></span>
          </a>
        </div>
        <div className="home-login-row">
          <button type="button" className="home-cta-login" onClick={openAutoTradeLogin}>
            <KeyRound size={30} />
            <span><strong>Log in to your account</strong></span>
          </button>
        </div>
      </div>
    </section>

    <section className="saudi-market-overview">
      <div className="home-top-market-head">
        <div>
          <span className="eyebrow">Tadawul intelligence</span>
          <h2>Saudi Market Overview</h2>
        </div>
        <div className="home-news-badge">
          <Landmark size={16} />
          <span>{saudiFeedLabel}</span>
        </div>
      </div>
      {!hasLiveSaudiData && <div className="saudi-data-status">
        <AlertCircle size={18} />
        <span>{saudiMarket.message ?? 'Set SAHMK_API_KEY on the server to load Saudi market data.'}</span>
      </div>}
      <div className="saudi-index-grid">
        {summaryRows.map(item => <article key={item.symbol} className="saudi-index-card">
          <div>
            <span>{item.symbol}</span>
            <small>{item.name}</small>
          </div>
          <strong>{typeof item.value === 'number' ? fmt(item.value) : '-'}</strong>
          <footer>
            <b className={(item.change ?? 0) >= 0 ? 'good' : 'bad'}>{typeof item.change === 'number' ? formatSignedPct(item.change) : hasLiveSaudiData ? 'LIVE' : '-'}</b>
            <small>{item.meta}</small>
          </footer>
        </article>)}
      </div>
      {hasLiveSaudiData && <div className="search-panel home-search-panel saudi-stock-search">
        <Search size={20} />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search Saudi stocks: 1120, 2222, 7010..." />
        <span>Tadawul workspace | {saudiMarket.isDelayed ? '15-min delayed' : 'real-time'} market overview, sectors, movers, and value leaders</span>
      </div>}
      {stockResults.length > 0 && <section className="results home-results">
        {stockResults.map(item => <article key={item.symbol}>
          <strong>{item.symbol}</strong>
          <span>{item.name_en ?? item.name ?? 'Saudi listed company'}</span>
          <b>{typeof item.price === 'number' ? `SAR ${fmt(item.price)}` : '-'}</b>
          <small className={(item.change_percent ?? 0) >= 0 ? 'good' : 'bad'}>{formatSignedPct(item.change_percent ?? 0)}</small>
        </article>)}
      </section>}
    </section>

    <section className="home-signal-shell saudi-pulse-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Local market model</span>
          <h2>Saudi Market Pulse</h2>
        </div>
      </div>
      <div className="home-signal-grid">
        {livePulse.map(item => <article key={item.label} className="home-signal-card saudi-pulse-card">
          <span>{item.label}</span>
          <strong className={item.tone}>{item.value}</strong>
          <small>{item.detail}</small>
        </article>)}
      </div>
    </section>

    {hasLiveSaudiData && sectorRows.length > 0 && <section className="saudi-sector-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Tadawul sector rotation</span>
          <h2>Saudi Sector Heatmap</h2>
        </div>
        <div className="home-news-badge">
          <Activity size={16} />
          <span>Relative strength</span>
        </div>
      </div>
      <div className="saudi-sector-grid">
        {sectorRows.map(sector => <article key={sector.ticker} className="saudi-sector-card">
          <div>
            <span>{sector.ticker}</span>
            <strong>{sector.name}</strong>
          </div>
          <b className={sector.change >= 0 ? 'good' : 'bad'}>{formatSignedPct(sector.change)}</b>
          <div className="saudi-sector-meter"><i style={{ width: `${sector.strength}%` }} /></div>
        </article>)}
      </div>
    </section>}

    {hasLiveSaudiData && liveScannerGroups.length > 0 && <section className="saudi-scanner-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">{saudiMarket.isDelayed ? 'Delayed market movers' : 'Live market movers'}</span>
          <h2>Saudi Market Lists</h2>
        </div>
      </div>
      <div className="saudi-scanner-grid">
        {liveScannerGroups.map(group => <article key={group.title} className="home-leader-card saudi-scanner-card">
          <div className="home-intel-head">
            <div>
              <span className="eyebrow">{group.title}</span>
              <h3>{group.title}</h3>
            </div>
            {group.icon}
          </div>
          <div className="home-leader-list">
            {group.rows.map(row => <div key={`${group.title}-${row.symbol}`} className="home-leader-row saudi-scanner-row">
              <div>
                <strong>{row.symbol}</strong>
                <small>{row.name}</small>
              </div>
              <div className="home-leader-values">
                <b>{row.metric}</b>
                <small>{row.note}</small>
              </div>
            </div>)}
          </div>
        </article>)}
      </div>
    </section>}

    {hasLiveSaudiData && leaderRows.length > 0 && <section className="home-marketcap-shell saudi-bluechip-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Saudi blue chips</span>
          <h2>Leadership Board</h2>
        </div>
        <div className="home-news-badge">
          <Globe2 size={16} />
          <span>Market leaders</span>
        </div>
      </div>
      <div className="home-marketcap-list">
        {leaderRows.map((asset, index) => <div key={asset.symbol} className="home-marketcap-row">
          <div className="home-marketcap-rank">#{index + 1}</div>
          <div className="home-marketcap-copy">
            <strong>{asset.symbol}</strong>
            <small>{asset.name_en ?? asset.name ?? 'Saudi listed company'}</small>
          </div>
          <div className="home-marketcap-values">
            <b>{typeof asset.price === 'number' ? `SAR ${fmt(asset.price)}` : '-'}</b>
            <small>{typeof asset.value === 'number' ? `Value SAR ${fmtCompactMoney(asset.value)}` : 'Value -'} | <span className={(asset.change_percent ?? 0) >= 0 ? 'good' : 'bad'}>{formatSignedPct(asset.change_percent ?? 0)}</span></small>
          </div>
        </div>)}
      </div>
    </section>}
  </>;
}

function HomePage({
  marketFamily,
  saudiMarket,
  spotTop,
  futuresTop,
  marketMode,
  setMarketMode,
  query,
  setQuery,
  symbols,
  futuresSymbols,
  searchResults,
  catalog,
  feedAt,
  dashboard,
  homeIntel,
  spotGainers,
  spotLosers,
  futuresGainers,
  futuresLosers,
  openAutoTradeLogin,
  openSymbolChart
}: {
  marketFamily: MarketFamily;
  saudiMarket: SaudiMarketResponse;
  spotTop: Ticker[];
  futuresTop: Ticker[];
  marketMode: MarketMode;
  setMarketMode: (value: MarketMode) => void;
  query: string;
  setQuery: (value: string) => void;
  symbols: SymbolInfo[];
  futuresSymbols: SymbolInfo[];
  searchResults: (SymbolInfo & { market: MarketMode; ticker?: Ticker })[];
  catalog: { spot: CatalogEntry[]; futures: CatalogEntry[] };
  feedAt: { spot: number | null; futures: number | null };
  dashboard: { liveSignals: number; totalSignals: number; monitored: number; monitoredSpot: number; monitoredFutures: number; availableSpot: number; availableFutures: number; selectedStrategies: number; marketScope: StrategyMarketScope; exchange: string };
  homeIntel: HomeIntelResponse | null;
  spotGainers: Ticker[];
  spotLosers: Ticker[];
  futuresGainers: Ticker[];
  futuresLosers: Ticker[];
  openAutoTradeLogin: () => void;
  openSymbolChart: (symbol: string, market: MarketMode) => void;
}) {
  const [leaderMarketMode, setLeaderMarketMode] = useState<MarketMode>('spot');
  const isStocks = marketFamily === 'us-stocks';
  const isSaudiStocks = marketFamily === 'saudi-stocks';
  const dataSourceLabel = isStocks ? 'US market workspace' : isSaudiStocks ? 'Tadawul workspace' : 'Binance watchlist';
  const majorMarketTitle = isStocks ? 'American Market Workspace' : isSaudiStocks ? 'Saudi Market Workspace' : 'Major Markets';
  const searchPlaceholder = isStocks
    ? 'Search US stock symbols: AAPL, MSFT, NVDA...'
    : 'Search any Binance spot or futures symbol: BTC, ETH, SOL...';
  const fallbackSpotCount = symbols.length;
  const fallbackFuturesCount = futuresSymbols.length;
  const monitoredCount = marketMode === 'spot'
    ? dashboard.monitoredSpot || fallbackSpotCount
    : dashboard.monitoredFutures || fallbackFuturesCount;
  const availableCount = marketMode === 'spot'
    ? dashboard.availableSpot || fallbackSpotCount
    : dashboard.availableFutures || fallbackFuturesCount;
  const activeTopMarkets = marketMode === 'spot' ? spotTop : futuresTop;
  const activeLeaders = leaderMarketMode === 'spot'
    ? { gainers: spotGainers, losers: spotLosers }
    : { gainers: futuresGainers, losers: futuresLosers };
  const fearGreedTone =
    (homeIntel?.fearGreed.value ?? 50) >= 75 ? 'hot'
      : (homeIntel?.fearGreed.value ?? 50) >= 55 ? 'warm'
        : (homeIntel?.fearGreed.value ?? 50) >= 40 ? 'neutral'
          : 'cold';
  const sentimentToneClass = (value?: number | null) => {
    const score = value ?? 0;
    if (score >= 75) return 'sentiment-greed';
    if (score >= 55) return 'sentiment-optimism';
    if (score >= 40) return 'sentiment-neutral';
    if (score >= 25) return 'sentiment-fear';
    return 'sentiment-extreme';
  };

  if (isStocks) {
    return <USStockHomePage
      query={query}
      setQuery={setQuery}
      openAutoTradeLogin={openAutoTradeLogin}
    />;
  }

  if (isSaudiStocks) {
    return <SaudiStockHomePage
      query={query}
      setQuery={setQuery}
      openAutoTradeLogin={openAutoTradeLogin}
      saudiMarket={saudiMarket}
    />;
  }

  return <>
    <section className="home-launchpad crypto-market-hero">
      <div className="home-launchpad-copy">
        <div className="product-identity-lockup home-product-lockup">
          <img src={brandLogoSrc} alt="" aria-hidden="true" />
          <div>
            <h1>{productName}</h1>
            <CompanyAttribution />
          </div>
        </div>
        <div className="home-cta-row">
          <button type="button" className="home-cta-primary" onClick={openAutoTradeLogin}>
            <Bot size={30} />
            <span>
              <strong>Join Auto Trading System</strong>
            </span>
          </button>
          <a className="home-cta-secondary" href="https://t.me/Autotradingbot71" target="_blank" rel="noopener noreferrer">
            <Send size={22} />
            <span>
              <strong>Join Free Trades on Telegram</strong>
            </span>
          </a>
        </div>
        <div className="home-login-row">
          <button type="button" className="home-cta-login" onClick={openAutoTradeLogin}>
            <KeyRound size={30} />
            <span>
              <strong>Log in to your account</strong>
            </span>
          </button>
        </div>
      </div>
    </section>

    <section className="home-search-bridge">
      <div className="home-top-market-head">
        <div>
          <span className="eyebrow">{dataSourceLabel}</span>
          <h2>{majorMarketTitle}</h2>
        </div>
        <div className="home-market-switch">
          <button type="button" className={marketMode === 'spot' ? 'active' : ''} onClick={() => setMarketMode('spot')}>Spot</button>
          <button type="button" className={marketMode === 'futures' ? 'active' : ''} onClick={() => setMarketMode('futures')}>Futures</button>
        </div>
      </div>
      <div className="price-strip home-top-market-strip">
        {activeTopMarkets.slice(0, 4).map(item => <button key={`${marketMode}-${item.symbol}`} type="button" className="price-card home-top-market-card" onClick={() => openSymbolChart(item.symbol, marketMode)}>
          <div className="price-card-head">
            <span>{item.symbol}</span>
            <small>{marketMode === 'spot' ? 'Spot' : 'Futures'}</small>
          </div>
          <strong>${fmt(item.price)}</strong>
          <div className="price-card-foot">
            <small className={item.change24h >= 0 ? 'good' : 'bad'}>{`${item.change24h >= 0 ? '+' : ''}${item.change24h.toFixed(2)}%`}</small>
            <b>{item.quoteVolume >= 1_000_000 ? `$${(item.quoteVolume / 1_000_000).toFixed(1)}M` : `$${Math.round(item.quoteVolume / 1000)}K`}</b>
          </div>
        </button>)}
      </div>
      <div className="search-panel home-search-panel">
        <Search size={20} />
        <input value={query} onChange={e => setQuery(e.target.value)} placeholder={searchPlaceholder} />
        <span>{isStocks
          ? `${monitoredCount.toLocaleString('en-US')} cloned market slots active in the US workspace`
          : `${catalog.spot.length.toLocaleString('en-US')} spot symbols listed on Binance`}</span>
      </div>
      {!isStocks && !isSaudiStocks && <div className="feed-status-row">
        <FeedStatusBadge label="Spot" at={feedAt.spot} />
        <FeedStatusBadge label="Futures" at={feedAt.futures} />
      </div>}
      {searchResults.length > 0 && <section className="results home-results">
        {searchResults.map(item => <article key={`${item.market}:${item.symbol}`} onClick={() => openSymbolChart(item.symbol, item.market)} role="button" tabIndex={0} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') openSymbolChart(item.symbol, item.market); }}>
          <strong>{item.symbol}</strong>
          <small className="market-tag">{item.market === 'spot' ? 'Spot' : 'Futures'}</small>
          <span>{item.baseAsset}/{item.quoteAsset}</span>
          <b>${item.ticker ? fmt(item.ticker.price) : '...'}</b>
          <small className={(item.ticker?.change24h ?? 0) >= 0 ? 'good' : 'bad'}>{item.ticker?.change24h.toFixed(2) ?? '0.00'}%</small>
        </article>)}
      </section>}
    </section>

    <section className="home-intel-grid">
      <article className={`home-intel-card home-fear-card tone-${fearGreedTone}`}>
        <div className="home-intel-head">
          <div>
            <span className="eyebrow">Alternative.me</span>
            <h3>Fear &amp; Greed</h3>
          </div>
          <Flame size={20} />
        </div>
        <div className="home-fear-hero">
          <div className="home-fear-copy">
            <small>Now</small>
            <strong>{homeIntel?.fearGreed.classification ?? 'Loading...'}</strong>
          </div>
          <div className="home-fear-gauge">
            <div className="home-fear-gauge-arc" />
            <div className="home-fear-gauge-needle" style={{ transform: `rotate(${((Math.max(0, Math.min(100, homeIntel?.fearGreed.value ?? 0)) / 100) * 180) - 90}deg)` }} />
            <div className="home-fear-gauge-core">{homeIntel?.fearGreed.value ?? '--'}</div>
          </div>
        </div>
        <small>{homeIntel?.fearGreed.timestamp ? `Last updated ${entryTime(homeIntel.fearGreed.timestamp)}` : 'Cached sentiment feed'}</small>
      </article>

      <article className="home-intel-card home-fear-history-card">
        <div className="home-intel-head">
          <div>
            <span className="eyebrow">Historical values</span>
            <h3>Fear Timeline</h3>
          </div>
          <CalendarDays size={20} />
        </div>
        <div className="home-fear-history-list">
          {[
            { label: 'Now', row: { value: homeIntel?.fearGreed.value ?? 0, classification: homeIntel?.fearGreed.classification ?? 'Loading...' } },
            { label: 'Yesterday', row: homeIntel?.fearGreed.yesterday },
            { label: 'Last week', row: homeIntel?.fearGreed.lastWeek },
            { label: 'Last month', row: homeIntel?.fearGreed.lastMonth }
          ].map(item => <article key={item.label} className={`home-fear-history-row ${sentimentToneClass(item.row?.value)}`}>
            <div>
              <span>{item.label}</span>
              <strong>{item.row?.classification ?? 'Unavailable'}</strong>
            </div>
            <b>{item.row?.value ?? '--'}</b>
          </article>)}
        </div>
      </article>
    </section>

    <section className="home-signal-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Execution intelligence</span>
          <h2>Decision Inputs</h2>
        </div>
      </div>
      <div className="home-signal-grid">
        <article className="home-signal-card">
          <span>BTC Dominance</span>
          <strong>{homeIntel?.executionIntel.btcDominance != null ? `${homeIntel.executionIntel.btcDominance.toFixed(2)}%` : '--'}</strong>
          <small>CoinGecko global market share</small>
        </article>
        <article className="home-signal-card">
          <span>Volume Surge</span>
          <strong>{homeIntel?.executionIntel.volumeSurgeRatio != null ? `${homeIntel.executionIntel.volumeSurgeRatio.toFixed(2)}x` : '--'}</strong>
          <small>{homeIntel?.executionIntel.volumeSurgeLabel ?? 'BTC 1h volume regime'}</small>
        </article>
        <article className="home-signal-card">
          <span>Market Breadth</span>
          <strong>{homeIntel?.executionIntel.marketBreadth.positiveRatio != null ? `${(homeIntel.executionIntel.marketBreadth.positiveRatio * 100).toFixed(0)}%` : '--'}</strong>
          <small>{homeIntel ? `${homeIntel.executionIntel.marketBreadth.advancers} up / ${homeIntel.executionIntel.marketBreadth.decliners} down` : 'Binance breadth'}</small>
        </article>
        <article className="home-signal-card">
          <span>Stablecoin Flow</span>
          <strong>{homeIntel?.executionIntel.stablecoinFlow.available && homeIntel.executionIntel.stablecoinFlow.valueUsd != null ? `$${fmtCompactMoney(Math.abs(homeIntel.executionIntel.stablecoinFlow.valueUsd))}` : 'N/A'}</strong>
          <small>{homeIntel?.executionIntel.stablecoinFlow.label ?? 'Glassnode signal'}</small>
        </article>
      </div>
    </section>

    <section className="home-leader-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">Binance live feed</span>
          <h2>Top Gainers &amp; Losers</h2>
        </div>
        <div className="home-leader-head-tools">
          <div className="home-market-switch">
            <button type="button" className={leaderMarketMode === 'spot' ? 'active' : ''} onClick={() => setLeaderMarketMode('spot')}>Spot</button>
          </div>
          <div className="home-leader-source-links">
          <a className="home-news-badge" href="https://developers.binance.com/docs/binance-spot-api-docs/web-socket-streams#all-market-tickers-stream" target="_blank" rel="noopener noreferrer">
            <Activity size={16} />
            <span>Spot source</span>
          </a>
        </div>
        </div>
      </div>
      <div className="home-leader-columns">
        <article className="home-leader-card gainers">
          <div className="home-intel-head">
            <div>
              <span className="eyebrow">Momentum</span>
              <h3>Top Gainers</h3>
            </div>
            <ArrowUpRight size={20} />
          </div>
          <div className="home-leader-list">
            {activeLeaders.gainers.slice(0, 6).map(item => <button key={`g-${item.symbol}`} type="button" className="home-leader-row" onClick={() => openSymbolChart(item.symbol, leaderMarketMode)}>
              <div>
                <strong>{item.symbol}</strong>
                <small>${fmt(item.price)}</small>
              </div>
              <div className="home-leader-values">
                <b className="good">+{item.change24h.toFixed(2)}%</b>
                <small>{item.quoteVolume >= 1_000_000 ? `$${(item.quoteVolume / 1_000_000).toFixed(1)}M` : `$${Math.round(item.quoteVolume / 1000)}K`}</small>
              </div>
            </button>)}
          </div>
        </article>

        <article className="home-leader-card losers">
          <div className="home-intel-head">
            <div>
              <span className="eyebrow">Pressure</span>
              <h3>Top Losers</h3>
            </div>
            <ArrowDownRight size={20} />
          </div>
          <div className="home-leader-list">
            {activeLeaders.losers.slice(0, 6).map(item => <button key={`l-${item.symbol}`} type="button" className="home-leader-row" onClick={() => openSymbolChart(item.symbol, leaderMarketMode)}>
              <div>
                <strong>{item.symbol}</strong>
                <small>${fmt(item.price)}</small>
              </div>
              <div className="home-leader-values">
                <b className="bad">{item.change24h.toFixed(2)}%</b>
                <small>{item.quoteVolume >= 1_000_000 ? `$${(item.quoteVolume / 1_000_000).toFixed(1)}M` : `$${Math.round(item.quoteVolume / 1000)}K`}</small>
              </div>
            </button>)}
          </div>
        </article>
      </div>
    </section>

    <section className="home-marketcap-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">CoinGecko</span>
          <h2>Top Market Cap</h2>
        </div>
        <div className="home-news-badge">
          <Globe2 size={16} />
          <span>Global leaders</span>
        </div>
      </div>
      <div className="home-marketcap-list">
        {(homeIntel?.marketCap ?? []).slice(0, 6).map(asset => <button key={asset.id} type="button" className="home-marketcap-row" disabled={!asset.binanceSymbol} onClick={() => asset.binanceSymbol && openSymbolChart(asset.binanceSymbol, 'spot')}>
          <div className="home-marketcap-rank">#{asset.marketCapRank}</div>
          <div className="home-marketcap-copy">
            <strong>{asset.symbol.toUpperCase()}</strong>
            <small>{asset.name}</small>
          </div>
          <div className="home-marketcap-values">
            <b>${fmt(asset.currentPrice)}</b>
            <small>${(asset.marketCap / 1_000_000_000).toFixed(1)}B</small>
          </div>
        </button>)}
      </div>
    </section>

    <section className="home-news-shell">
      <div className="home-live-board-head">
        <div>
          <span className="eyebrow">CoinDesk</span>
          <h2>Crypto News Flow</h2>
        </div>
        <div className="home-news-badge">
          <Newspaper size={16} />
          <span>Fresh headlines</span>
        </div>
      </div>
      <div className="home-news-grid">
        {(homeIntel?.news ?? []).slice(0, 6).map(item => <a key={item.id} className="home-news-card" href={item.url} target="_blank" rel="noopener noreferrer">
          <div className="home-news-top">
            <span>{item.source}</span>
            <small>{item.publishedAt ? entryTime(item.publishedAt) : 'Recent'}</small>
          </div>
          <strong>{item.title}</strong>
          <div className="home-news-tags">
            {item.currencies.slice(0, 4).map(currency => <b key={`${item.id}-${currency}`}>{currency}</b>)}
          </div>
        </a>)}
      </div>
    </section>

  </>;
}

function FieldHint({ label, hint }: { label: string; hint: string }) {
  const [open, setOpen] = useState(false);
  return <span className="field-label">
    <span>{label}</span>
    <button
      type="button"
      className={open ? 'field-hint open' : 'field-hint'}
      aria-label={`${label}: ${hint}`}
      aria-expanded={open}
      onClick={event => {
        event.stopPropagation();
        setOpen(value => !value);
      }}
      onBlur={() => window.setTimeout(() => setOpen(false), 120)}
    >
      <AlertCircle size={13} />
      <i>{hint}</i>
    </button>
  </span>;
}

function LeverageSlider({
  value,
  tone,
  onChange
}: {
  value: number;
  tone: string;
  onChange: (nextValue: string) => void;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const clampedValue = Math.max(1, Math.min(20, value));
  const progress = Math.max(0, Math.min(100, ((clampedValue - 1) / 19) * 100));
  const commitFromClientX = (clientX: number) => {
    const rect = railRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const next = Math.round((1 + ratio * 19) * 10) / 10;
    onChange(String(next));
  };
  const nudge = (delta: number) => onChange(String(Math.max(1, Math.min(20, Math.round((clampedValue + delta) * 10) / 10))));

  return <div
    className={`live-leverage-spectrum ${tone}`}
    style={{ '--leverage-progress': `${progress}%` } as React.CSSProperties}
  >
    <div
      ref={railRef}
      className="live-leverage-spectrum-rail"
      role="slider"
      tabIndex={0}
      aria-label="Futures leverage"
      aria-valuemin={1}
      aria-valuemax={20}
      aria-valuenow={clampedValue}
      aria-valuetext={`${clampedValue}x`}
      onPointerDown={event => {
        event.currentTarget.setPointerCapture(event.pointerId);
        commitFromClientX(event.clientX);
      }}
      onPointerMove={event => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) commitFromClientX(event.clientX);
      }}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
          event.preventDefault();
          nudge(-0.1);
        } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
          event.preventDefault();
          nudge(0.1);
        } else if (event.key === 'Home') {
          event.preventDefault();
          onChange('1');
        } else if (event.key === 'End') {
          event.preventDefault();
          onChange('20');
        }
      }}
    >
      <span className="live-leverage-progress" aria-hidden="true" />
      <span className="live-leverage-thumb" aria-hidden="true" />
    </div>
    <div className="live-leverage-spectrum-ticks" aria-hidden="true">
      {[1, 5, 10, 15, 20].map(tick => <button
        key={tick}
        type="button"
        className={Math.abs(clampedValue - tick) < 0.05 ? 'active' : ''}
        onClick={() => onChange(String(tick))}
        tabIndex={-1}
      >
        {`${tick}x`}
      </button>)}
    </div>
    <div className="live-leverage-risk-scale" aria-hidden="true">
      <span className="low">Low Risk</span>
      <span className="medium">Medium Risk</span>
      <span className="high">High Risk</span>
    </div>
  </div>;
}

function readAutoTradeSetting(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function readAutoTradeBoolean(key: string, fallback: boolean) {
  try {
    const value = localStorage.getItem(key);
    return value == null ? fallback : value === 'true';
  } catch {
    return fallback;
  }
}

type ShadowRuleProfile = {
  enabled: boolean;
  replayMode: 'live-shadow' | 'historical-replay';
  replayRange: PerformanceRange;
  startDate: string;
  endDate: string;
  liveStartAt: number;
  capital: string;
  riskPerTrade: string;
  maxTrades: string;
  dailyLoss: string;
  reserveRatio: string;
  executionSource: 'best-single' | 'top-2' | 'top-4' | 'custom';
  allocationMethod: 'equal' | 'risk';
  maxStrategyExposure: string;
  minRiskReward: '1:1' | '1:2' | '1:3' | '1:4' | 'custom';
  customRiskReward: string;
  allowedDirection: 'both' | 'long-only' | 'short-only';
};

type ShadowRunSnapshot = {
  id: string;
  profileId: string;
  profileName: string;
  savedAt: number;
  startTime: number;
  endTime: number;
  durationLabel: string;
  startingCapital: number;
  currentCapital: number;
  closedPnl: number;
  openPnl: number;
  netPnl: number;
  changePct: number;
  rejectedCount: number;
  checkedSignalsCount: number;
  rejectedReasonItems: { label: string; value: number }[];
};

function readShadowRuleProfile(key: string, fallback: ShadowRuleProfile) {
  try {
    const raw = localStorage.getItem(`autoTrade.shadowProfile.${key}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<ShadowRuleProfile>;
    return {
      ...fallback,
      ...parsed,
      liveStartAt: typeof parsed.liveStartAt === 'number' ? parsed.liveStartAt : fallback.liveStartAt
    } as ShadowRuleProfile;
  } catch {
    return fallback;
  }
}

function readShadowRunSnapshots() {
  try {
    const raw = localStorage.getItem('autoTrade.shadowSnapshots');
    if (!raw) return [] as ShadowRunSnapshot[];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as ShadowRunSnapshot[] : [];
  } catch {
    return [] as ShadowRunSnapshot[];
  }
}

function isPresetValue(value: string, presets: string[]) {
  return presets.includes(value.trim());
}

function sanitizeNumericInput(value: string, integerOnly = false) {
  if (integerOnly) return value.replace(/[^\d]/g, '');
  const cleaned = value.replace(/[^\d.]/g, '');
  const firstDot = cleaned.indexOf('.');
  if (firstDot === -1) return cleaned;
  return `${cleaned.slice(0, firstDot + 1)}${cleaned.slice(firstDot + 1).replace(/\./g, '')}`;
}

function CustomPillLabel({ active }: { active: boolean }) {
  return <>Custom{active && <span className="custom-pill-check" aria-hidden="true">✓</span>}</>;
}

function buildDefaultShadowProfile(profileId: string, baseShadowProfile: ShadowRuleProfile): ShadowRuleProfile {
  const now = Date.now();
  if (profileId === 'shadowA') return {
    ...baseShadowProfile,
    enabled: true,
    replayMode: 'live-shadow',
    replayRange: '24h',
    startDate: toDateInput(now),
    endDate: toDateInput(now),
    liveStartAt: now,
    capital: '100',
    riskPerTrade: '1.5',
    maxTrades: '4',
    dailyLoss: '5',
    reserveRatio: '25',
    executionSource: 'best-single',
    allocationMethod: 'equal',
    maxStrategyExposure: '40',
    minRiskReward: '1:2',
    customRiskReward: '1:2.5',
    allowedDirection: 'both'
  };
  if (profileId === 'shadowB') return {
    ...baseShadowProfile,
    enabled: true,
    replayMode: 'historical-replay',
    replayRange: '7d',
    startDate: toDateInput(now - 6 * 24 * 60 * 60 * 1000),
    endDate: toDateInput(now),
    liveStartAt: now,
    capital: '100',
    riskPerTrade: '1',
    maxTrades: '3',
    dailyLoss: '4',
    reserveRatio: '35',
    executionSource: 'top-2',
    allocationMethod: 'risk',
    maxStrategyExposure: '30',
    minRiskReward: '1:2',
    customRiskReward: '1:2.5',
    allowedDirection: 'both'
  };
  if (profileId === 'shadowC') return {
    ...baseShadowProfile,
    enabled: true,
    replayMode: 'historical-replay',
    replayRange: '30d',
    startDate: toDateInput(now - 29 * 24 * 60 * 60 * 1000),
    endDate: toDateInput(now),
    liveStartAt: now,
    capital: '100',
    riskPerTrade: '2',
    maxTrades: '5',
    dailyLoss: '6',
    reserveRatio: '20',
    executionSource: 'top-4',
    allocationMethod: 'equal',
    maxStrategyExposure: '45',
    minRiskReward: '1:3',
    customRiskReward: '1:2.5',
    allowedDirection: 'both'
  };
  if (profileId === 'shadowD') return {
    ...baseShadowProfile,
    enabled: true,
    replayMode: 'historical-replay',
    replayRange: '90d',
    startDate: toDateInput(now - 89 * 24 * 60 * 60 * 1000),
    endDate: toDateInput(now),
    liveStartAt: now,
    capital: '100',
    riskPerTrade: '2.5',
    maxTrades: '6',
    dailyLoss: '8',
    reserveRatio: '15',
    executionSource: 'custom',
    allocationMethod: 'risk',
    maxStrategyExposure: '55',
    minRiskReward: 'custom',
    customRiskReward: '1:2.5',
    allowedDirection: 'both'
  };
  return { ...baseShadowProfile, liveStartAt: now };
}

function buildClearedShadowProfile(profileId: string, baseShadowProfile: ShadowRuleProfile): ShadowRuleProfile {
  const now = Date.now();
  const defaultProfile = buildDefaultShadowProfile(profileId, baseShadowProfile);
  return {
    ...defaultProfile,
    enabled: false,
    replayMode: 'live-shadow',
    replayRange: '24h',
    startDate: toDateInput(now),
    endDate: toDateInput(now),
    liveStartAt: now
  };
}

function useSidebarAvatarEditor() {
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const cropDragRef = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [sidebarAvatar, setSidebarAvatar] = useState(() => localStorage.getItem('autoTrade.sidebarAvatar') ?? '');
  const [avatarCropImage, setAvatarCropImage] = useState('');
  const [avatarCropZoom, setAvatarCropZoom] = useState(1);
  const [avatarCropOffset, setAvatarCropOffset] = useState({ x: 0, y: 0 });

  const updateSidebarAvatar = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = typeof reader.result === 'string' ? reader.result : '';
      if (!next) return;
      setAvatarCropImage(next);
      setAvatarCropZoom(1);
      setAvatarCropOffset({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const closeAvatarCropper = () => {
    setAvatarCropImage('');
    setAvatarCropZoom(1);
    setAvatarCropOffset({ x: 0, y: 0 });
    cropDragRef.current = null;
  };

  const saveCroppedAvatar = () => {
    if (!avatarCropImage) return;
    const image = new Image();
    image.onload = () => {
      const outputSize = 512;
      const frameSize = 320;
      const cropInset = 20;
      const cropSize = frameSize - cropInset * 2;
      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext('2d');
      if (!context) return;
      const containScale = Math.min(frameSize / image.width, frameSize / image.height);
      const renderedWidth = image.width * containScale * avatarCropZoom;
      const renderedHeight = image.height * containScale * avatarCropZoom;
      const imageLeft = (frameSize - renderedWidth) / 2 + avatarCropOffset.x;
      const imageTop = (frameSize - renderedHeight) / 2 + avatarCropOffset.y;
      const outputScale = outputSize / cropSize;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.fillStyle = '#000';
      context.fillRect(0, 0, outputSize, outputSize);
      context.drawImage(image, (imageLeft - cropInset) * outputScale, (imageTop - cropInset) * outputScale, renderedWidth * outputScale, renderedHeight * outputScale);
      const next = canvas.toDataURL('image/jpeg', 0.92);
      setSidebarAvatar(next);
      try {
        localStorage.setItem('autoTrade.sidebarAvatar', next);
      } catch {
        // Avatar upload remains optional if local storage is full or blocked.
      }
      closeAvatarCropper();
    };
    image.src = avatarCropImage;
  };

  const startAvatarDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: avatarCropOffset.x,
      offsetY: avatarCropOffset.y
    };
  };

  const moveAvatarDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = cropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setAvatarCropOffset({
      x: Math.max(-140, Math.min(140, drag.offsetX + event.clientX - drag.x)),
      y: Math.max(-140, Math.min(140, drag.offsetY + event.clientY - drag.y))
    });
  };

  const stopAvatarDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (cropDragRef.current?.pointerId === event.pointerId) cropDragRef.current = null;
  };

  return { avatarInputRef, sidebarAvatar, avatarCropImage, avatarCropZoom, avatarCropOffset, updateSidebarAvatar, closeAvatarCropper, saveCroppedAvatar, startAvatarDrag, moveAvatarDrag, stopAvatarDrag, setAvatarCropZoom, setAvatarCropOffset };
}

function SidebarAvatarCropper({ editor }: { editor: ReturnType<typeof useSidebarAvatarEditor> }) {
  if (!editor.avatarCropImage) return null;
  return <div className="avatar-cropper-backdrop" role="presentation" onClick={editor.closeAvatarCropper}>
    <div className="avatar-cropper-modal" role="dialog" aria-modal="true" aria-label="Edit profile photo" onClick={event => event.stopPropagation()}>
      <div className="avatar-cropper-head">
        <div>
          <strong>Edit profile photo</strong>
          <span>Drag to position, then confirm the circular avatar.</span>
        </div>
        <button type="button" onClick={editor.closeAvatarCropper} aria-label="Close profile photo editor">x</button>
      </div>
      <div className="avatar-cropper-body">
        <div className="avatar-crop-frame" onPointerDown={editor.startAvatarDrag} onPointerMove={editor.moveAvatarDrag} onPointerUp={editor.stopAvatarDrag} onPointerCancel={editor.stopAvatarDrag}>
          <img src={editor.avatarCropImage} alt="" draggable={false} style={{ transform: `translate(${editor.avatarCropOffset.x}px, ${editor.avatarCropOffset.y}px) scale(${editor.avatarCropZoom})` }} />
          <span className="avatar-crop-mask" aria-hidden="true" />
          <span className="avatar-face-guide" aria-hidden="true">
            <i className="center-line" />
            <i className="eye-line" />
            <i className="face-oval" />
            <b>Align eyes</b>
          </span>
        </div>
        <div className="avatar-crop-controls">
          <label>
            <span>Zoom</span>
            <input type="range" min="0.35" max="3" step="0.01" value={editor.avatarCropZoom} onChange={event => editor.setAvatarCropZoom(Number(event.target.value))} />
          </label>
          <div className="avatar-crop-preview">
            <span>Preview</span>
            <div>
              <img src={editor.avatarCropImage} alt="" style={{ transform: `translate(${editor.avatarCropOffset.x / 4}px, ${editor.avatarCropOffset.y / 4}px) scale(${editor.avatarCropZoom})` }} />
            </div>
          </div>
        </div>
      </div>
      <div className="avatar-crop-actions">
        <button type="button" className="ghost" onClick={() => editor.avatarInputRef.current?.click()}>Choose another</button>
        <button type="button" className="ghost" onClick={() => { editor.setAvatarCropZoom(1); editor.setAvatarCropOffset({ x: 0, y: 0 }); }}>Fit</button>
        <button type="button" className="ghost" onClick={() => editor.setAvatarCropOffset({ x: 0, y: -8 })}>Center face</button>
        <button type="button" className="ghost" onClick={editor.closeAvatarCropper}>Cancel</button>
        <button type="button" onClick={editor.saveCroppedAvatar}>Save photo</button>
      </div>
    </div>
  </div>;
}

type BacktestTimeframe = '1m' | '5m' | '10m' | '15m' | '1h' | '2h' | '4h' | '1d';
type BacktestRow = { strategyId: string; strategyName: string; timeframe: BacktestTimeframe; market: 'spot' | 'futures'; leverage: number; days: number; returnPct: number; trades: number; avgBars: number };
type BacktestTradeView = { key?: string; symbol: string; timeframe?: string; entryTime: number; exitTime: number; entry: number; exit: number; stop: number; target: number; exitReason: string; bars: number; netPct: number; capital: number };
type BacktestJobResult ={ rows: BacktestRow[]; coins: string[]; failedCoins: number; stepMs: number };
type BacktestJobView = { id: string; status: 'queued' | 'running' | 'done' | 'error'; progress: number; message: string; error?: string; result?: BacktestJobResult };

const BACKTEST_TIMEFRAMES: BacktestTimeframe[] = ['1m', '5m', '10m', '15m', '1h', '2h', '4h', '1d'];
const BACKTEST_PERIODS = [{ days: 1, label: '1 day (last 24h)' }, { days: 7, label: '7 days' }, { days: 30, label: '30 days' }, { days: 90, label: '3 months' }, { days: 180, label: '6 months' }, { days: 270, label: '9 months' }, { days: 365, label: '1 year' }, { days: 730, label: '2 years' }];

const backtestPct = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
const backtestDate = (value: number) => new Date(value).toISOString().slice(0, 16).replace('T', ' ');
const BACKTEST_REASON: Record<string, string> = { stop: 'Stop', target: 'Target', timeout: 'Time limit', open: 'Open' };
const fmtPrice = (value: number) => (value >= 1 ? value.toLocaleString('en-US', { maximumFractionDigits: 4 }) : value.toPrecision(4));
const backtestUsd = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)} USDT`;
const backtestDuration = (ms: number) => { const minutes = ms / 60000; if (minutes < 60) return `~${Math.round(minutes)} min`; const hours = minutes / 60; if (hours < 48) return `~${hours.toFixed(1)} h`; return `~${(hours / 24).toFixed(1)} days`; };
const toggleItem = <T,>(list: T[], value: T, set: (next: T[]) => void) => set(list.includes(value) ? list.filter(item => item !== value) : [...list, value]);

function BacktestSymbolPicker({ value, options, onChange }: { value: string; options: string[]; onChange: (symbol: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const search = query.trim().toUpperCase();
  const matches = options.filter(symbol => symbol.includes(search)).slice(0, 80);
  return <div className="ledger-option-field backtest-symbol" onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false); }}>
    <span>Symbol</span>
    <input
      className="backtest-symbol-input"
      value={open ? query : value}
      placeholder="Search symbol, e.g. BTC"
      onFocus={() => { setQuery(''); setOpen(true); }}
      onChange={event => { setQuery(event.target.value); setOpen(true); }}
    />
    {open && <div className="backtest-symbol-list" role="listbox">
      {matches.length === 0 && <p>No matching symbol</p>}
      {matches.map(symbol => <button type="button" key={symbol} className={symbol === value ? 'active' : ''} onMouseDown={event => event.preventDefault()} onClick={() => { onChange(symbol); setOpen(false); }}>{symbol}</button>)}
    </div>}
  </div>;
}

const BACKTEST_STEP_MS: Record<BacktestTimeframe, number> = { '1m': 60_000, '5m': 300_000, '10m': 600_000, '15m': 900_000, '1h': 3_600_000, '2h': 7_200_000, '4h': 14_400_000, '1d': 86_400_000 };

// Rough number of Binance requests for a run (1000 candles per request, warm-up included), and the time at about 30 requests per second.
function estimateBacktest(coinCount: number, timeframes: BacktestTimeframe[], maxDays: number) {
  const requests = timeframes.reduce((sum, timeframe) => {
    const fetchStep = timeframe === '10m' ? BACKTEST_STEP_MS['5m'] : BACKTEST_STEP_MS[timeframe];
    const warmupDays = Math.ceil(100 * BACKTEST_STEP_MS[timeframe] / 86_400_000) + 1;
    const candles = (maxDays + warmupDays) * 86_400_000 / fetchStep;
    return sum + coinCount * Math.ceil(candles / 1000);
  }, 0);
  return { requests, seconds: Math.max(1, Math.round(requests / 30)) };
}

function BacktestMultiSelect<T extends string | number>({ label, options, selected, onChange, allLabel }: { label: string; options: { value: T; label: string }[]; selected: T[]; onChange: (next: T[]) => void; allLabel: string }) {
  const [open, setOpen] = useState(false);
  const allSelected = options.length > 0 && selected.length === options.length;
  const summary = allSelected
    ? allLabel
    : selected.length === 0
      ? 'None selected'
      : selected.length === 1
        ? options.find(option => option.value === selected[0])?.label ?? String(selected[0])
        : `${selected.length} selected`;
  return <div
    className={`ledger-option-field ledger-dropdown-field${open ? ' open' : ''}`}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}
  >
    <span>{label}</span>
    <span className="ledger-dropdown-control">
      <button type="button" className="ledger-dropdown-trigger" onClick={() => setOpen(current => !current)}>
        <strong>{summary}</strong>
      </button>
      <ChevronDown size={16} aria-hidden="true" />
      {open && <span className="ledger-dropdown-menu">
        {options.map(option => <button
          key={String(option.value)}
          type="button"
          className={selected.includes(option.value) ? 'active' : ''}
          onMouseDown={event => event.preventDefault()}
          onClick={() => toggleItem(selected, option.value, onChange)}
        >
          {option.label}
        </button>)}
        <button
          type="button"
          className={allSelected ? 'active' : ''}
          onMouseDown={event => event.preventDefault()}
          onClick={() => onChange(allSelected ? [] : options.map(option => option.value))}
        >
          {allLabel}
        </button>
      </span>}
    </span>
  </div>;
}
function BacktestCoinsPicker({ coins }: { coins: string[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const shown = coins.filter(coin => coin.includes(query.trim().toUpperCase()));
  return <div className="backtest-coins">
    <button type="button" className="backtest-select-button" aria-expanded={open} onClick={() => setOpen(value => !value)}>
      <span>Included coins ({coins.length})</span><span aria-hidden="true">{open ? '▴' : '▾'}</span>
    </button>
    {open && <div className="backtest-coins-panel">
      <input className="backtest-coins-search" placeholder="Search coin" value={query} onChange={event => setQuery(event.target.value)} />
      <div className="backtest-coins-grid">{shown.map(coin => <span key={coin} className="backtest-coin-pill">{coin}</span>)}</div>
    </div>}
  </div>;
}

function BacktestTopCards({ row, base = 100 }: { row: BacktestRow; base?: number }) {
  const periodText = BACKTEST_PERIODS.find(item => item.days === row.days)?.label ?? `${row.days} days`;
  const gainUsdt = base * row.returnPct / 100;
  return <div className="backtest-result">
    <div className="backtest-cards">
      <article><span>Trades</span><strong>{row.trades}</strong></article>
      <article><span>Avg duration</span><strong>{row.trades ? backtestDuration(row.avgBars * BACKTEST_STEP_MS[row.timeframe]) : '-'}</strong></article>
      <article><span>{`Net result (from ${base} USDT)`}</span><strong className={row.returnPct >= 0 ? 'good' : 'bad'}>{`${gainUsdt >= 0 ? '+' : ''}${gainUsdt.toFixed(2)} USDT · ${backtestPct(row.returnPct)}`}</strong></article>
      <article><span>{`Total capital (from ${base} USDT)`}</span><strong className={row.returnPct >= 0 ? 'good' : 'bad'}>{`${(base + gainUsdt).toFixed(2)} USDT`}</strong></article>
    </div>
    <p className="backtest-note">{`Selected result: ${row.strategyName} · ${row.timeframe} · ${periodText}`}</p>
  </div>;
}
function BacktestTradesDetail({ selector, trades, total, loading, error, stepMs, base, onChart, onChartAll, onExport }: { selector?: React.ReactNode; trades: BacktestTradeView[]; total: number; loading: boolean; error: string; stepMs: number; base: number; onChart: (trade: BacktestTradeView) => void; onChartAll?: () => void; onExport: (trades: BacktestTradeView[]) => void }) {
  const PAGE_SIZE = 25;
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState<'entryTime' | 'bars' | 'netPct' | 'capital'>('entryTime');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const sorted = useMemo(() => [...trades].sort((a, b) => (a[sortKey] - b[sortKey]) * (sortDir === 'asc' ? 1 : -1)), [trades, sortKey, sortDir]);
  const pages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const sortBy = (key: typeof sortKey) => {
    if (key === sortKey) setSortDir(direction => (direction === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('asc'); }
    setPage(0);
  };
  const header = (key: typeof sortKey, text: string) => <th className="backtest-sortable" onClick={() => sortBy(key)}>
    {text}{sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : ''}
  </th>;
  return <div className="backtest-trades">
    <div className="backtest-trades-head">
      {selector && <div className="backtest-trades-selector">{selector}</div>}
      <div className="backtest-trades-actions">
        {onChartAll && <button type="button" className="backtest-btn secondary" onClick={onChartAll} disabled={!trades.length}>Chart all trades</button>}
        <button type="button" className="backtest-btn secondary" onClick={() => onExport(sorted)} disabled={!trades.length}>Export CSV</button>
      </div>
    </div>
    {loading && <p className="backtest-note">Loading trades...</p>}
    {error && <p className="notifications-clear-error" role="alert">{error}</p>}
    {!loading && !error && trades.length === 0 && <p className="backtest-note">No trades in this period.</p>}
    {trades.length > 0 && <>
      <div className="backtest-trades-scroll">
        <table className="backtest-table backtest-trades-table">
          <thead><tr>
            <th>#</th><th>Coin</th>{header('entryTime', 'Entry time')}<th>Exit time</th><th>Entry</th><th>Exit</th><th>Exit reason</th>{header('bars', 'Duration')}{header('netPct', 'Net %')}{header('capital', 'Capital (USDT)')}<th className="backtest-center">Chart</th>
          </tr></thead>
          <tbody>{current.map((trade, index) => <tr key={`${trade.symbol}-${trade.entryTime}-${index}`}>
            <td>{page * PAGE_SIZE + index + 1}</td>
            <td>{trade.symbol}</td>
            <td>{backtestDate(trade.entryTime)}</td>
            <td>{backtestDate(trade.exitTime)}</td>
            <td>{fmtPrice(trade.entry)}</td>
            <td>{fmtPrice(trade.exit)}</td>
            <td>{BACKTEST_REASON[trade.exitReason] ?? trade.exitReason}</td>
            <td>{backtestDuration(trade.bars * stepMs)}</td>
            <td className={trade.netPct >= 0 ? 'good' : 'bad'}>{backtestPct(trade.netPct)}</td>
            <td>{(trade.capital * base / 100).toFixed(2)}</td>
            <td className="backtest-center"><button type="button" className="backtest-chart-btn" onClick={() => onChart(trade)}>Chart</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="backtest-pager">
        <button type="button" onClick={() => setPage(current => current - 1)} disabled={page === 0}>‹</button>
        <span>{`${page + 1} / ${pages}`}</span>
        <button type="button" onClick={() => setPage(current => current + 1)} disabled={page >= pages - 1}>›</button>
      </div>
      {total > trades.length && <p className="backtest-note">{`Showing the first ${trades.length} of ${total} trades.`}</p>}
    </>}
  </div>;
}

function BacktestChartModal({ trades, timeframe, focus, onClose }: { trades: BacktestTradeView[]; timeframe: BacktestTimeframe; focus: BacktestTradeView | null; onClose: () => void }) {
  const symbols = useMemo(() => {
    const counts = new Map<string, number>();
    for (const trade of trades) counts.set(trade.symbol, (counts.get(trade.symbol) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  }, [trades]);
  const [symbol, setSymbol] = useState(focus?.symbol ?? symbols[0] ?? '');
  const symbolTrades = useMemo(() => trades.filter(trade => trade.symbol === symbol).sort((a, b) => a.entryTime - b.entryTime), [trades, symbol]);
  const single = trades.length === 1 ? trades[0] : null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<{ loading: boolean; error: string }>({ loading: true, error: '' });
  useEffect(() => {
    const container = containerRef.current;
    if (!container || symbolTrades.length === 0) return;
    let cancelled = false;
    setState({ loading: true, error: '' });
    const cssVar = (name: string, fallback: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
    const border = cssVar('--border', '#334155');
    const up = cssVar('--success', '#00b894');
    const down = cssVar('--danger', '#ff4d5a');
    const accent = cssVar('--accent', '#3b82f6');
    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: { background: { color: cssVar('--panel-strong', '#131722') }, textColor: cssVar('--soft-text', '#d1d5db') },
      grid: { vertLines: { color: colorMixFallback(border, '22') }, horzLines: { color: colorMixFallback(border, '22') } },
      rightPriceScale: { borderColor: colorMixFallback(border, '55') },
      timeScale: { borderColor: colorMixFallback(border, '55'), timeVisible: true, secondsVisible: false },
      crosshair: { mode: 0 }
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      borderUpColor: up,
      borderDownColor: down,
      wickUpColor: up,
      wickDownColor: down,
      priceFormat: { type: 'price', precision: pricePrecisionFor(symbolTrades[0].entry), minMove: 0.00000001 }
    });
    if (single) {
      addTradeLevelLine(series, single.entry, 'Entry', accent);
      addTradeLevelLine(series, single.target, 'TP', up);
      addTradeLevelLine(series, single.stop, 'SL', down);
    }
    const resize = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) chart.applyOptions({ width: rect.width, height: rect.height });
    });
    resize.observe(container);
    const from = symbolTrades[0].entryTime;
    const to = Math.max(...symbolTrades.map(trade => trade.exitTime));
    api<{ ok: boolean; candles: { time: number; open: number; high: number; low: number; close: number }[] }>(`/api/backtest/trade-candles?symbol=${encodeURIComponent(symbol)}&timeframe=${timeframe}&entryTime=${from}&exitTime=${to}`)
      .then(response => {
        if (cancelled) return;
        const candles = response.candles;
        const history: ChartHistoryState = {
          candles: candles.map(candle => ({ time: candle.time as UTCTimestamp, open: candle.open, high: candle.high, low: candle.low, close: candle.close })),
          loading: false,
          exhausted: false
        };
        series.setData(history.candles);
        attachChartHistory(chart, series, history, older => fetchOlderChartCandles(symbol, 'spot', timeframe, older), () => cancelled);
        // Each marker sits on the candle that contains the entry or exit moment.
        const candleAt = (ms: number) => {
          const seconds = ms / 1000;
          let found = candles[0]?.time ?? seconds;
          for (const candle of candles) if (candle.time <= seconds) found = candle.time;
          return found as UTCTimestamp;
        };
        const markers = symbolTrades.flatMap(trade => [
          {
            time: candleAt(trade.entryTime),
            position: 'belowBar' as const,
            color: accent,
            shape: 'arrowUp' as const,
            text: `Entry ${fmtPrice(trade.entry)}`
          },
          {
            time: candleAt(trade.exitTime),
            position: 'aboveBar' as const,
            color: trade.netPct >= 0 ? up : down,
            shape: 'arrowDown' as const,
            text: single ? `${BACKTEST_REASON[trade.exitReason] ?? trade.exitReason} ${fmtPrice(trade.exit)} ${backtestPct(trade.netPct)}` : `Exit ${fmtPrice(trade.exit)} ${backtestPct(trade.netPct)}`
          }
        ]).sort((a, b) => (a.time as number) - (b.time as number));
        createSeriesMarkers(series, markers);
        chart.timeScale().fitContent();
        setState({ loading: false, error: '' });
      })
      .catch(() => {
        if (!cancelled) setState({ loading: false, error: 'Could not load candles for this chart.' });
      });
    return () => {
      cancelled = true;
      resize.disconnect();
      chart.remove();
    };
  }, [symbolTrades, symbol, timeframe, single]);
  const wins = symbolTrades.filter(trade => trade.netPct >= 0).length;
  const title = single
    ? `${single.symbol} · ${timeframe} · ${BACKTEST_REASON[single.exitReason] ?? single.exitReason} · ${backtestPct(single.netPct)}`
    : `${symbol} · ${timeframe} · ${symbolTrades.length} trades · ${wins} profit · ${symbolTrades.length - wins} loss`;
  return createPortal(<div className="backtest-chart-overlay" onMouseDown={onClose}>
    <div className="backtest-chart-modal" onMouseDown={event => event.stopPropagation()}>
      <div className="backtest-chart-head">
        <strong>{title}</strong>
        <div className="backtest-chart-tools">
          {symbols.length > 1 && <select className="backtest-chart-select" value={symbol} onChange={event => setSymbol(event.target.value)} aria-label="Coin">
            {symbols.map(name => <option key={name} value={name}>{name}</option>)}
          </select>}
          <button type="button" className="backtest-btn secondary" onClick={onClose}>Close</button>
        </div>
      </div>
      {!single && <p className="backtest-chart-legend"><span className="legend-entry">▲ Entry</span><span className="legend-profit">▼ Exit with profit</span><span className="legend-loss">▼ Exit with loss</span></p>}
      <div className="backtest-chart-body" ref={containerRef} />
      {state.loading && <p className="backtest-note">Loading chart...</p>}
      {state.error && <p className="notifications-clear-error" role="alert">{state.error}</p>}
    </div>
  </div>, document.body);
}

function BacktestPanel() {
  const [strategies, setStrategies] = useState<{ id: string; name: string }[]>([]);
  const [universe, setUniverse] = useState<string[]>([]);
  const [catalog, setCatalog] = useState<string[]>([]);
  const [scope, setScope] = useState<'single' | 'universe'>('single');
  const [symbol, setSymbol] = useState('BTCUSDT');
  const [timeframes, setTimeframes] = useState<BacktestTimeframe[]>(['1m']);
  const [strategyIds, setStrategyIds] = useState<string[]>([]);
  const [windows, setWindows] = useState<number[]>([1]);
  const [market, setMarket] = useState<'spot' | 'futures' | 'both'>('spot');
  const [leverage, setLeverage] = useState(5);
  const [marginMode, setMarginMode] = useState<'isolated' | 'cross'>('isolated');
  const base = 100;
  const [job, setJob] = useState<BacktestJobView | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [failures, setFailures] = useState(0);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [tradeState, setTradeState] = useState<{ loading: boolean; total: number; trades: BacktestTradeView[]; error: string }>({ loading: false, total: 0, trades: [], error: '' });
  const [chartState, setChartState] = useState<{ trades: BacktestTradeView[]; focus: BacktestTradeView | null } | null>(null);
  const isRunning = job?.status === 'queued' || job?.status === 'running';
  const rows = job?.result?.rows ?? null;
  const rowKey = (row: BacktestRow) => `${row.market}|${row.strategyId}|${row.timeframe}|${row.days}`;
  const periodLabel = (days: number) => BACKTEST_PERIODS.find(item => item.days === days)?.label ?? `${days} days`;
  const selectedRow = rows?.find(row => rowKey(row) === selectedKey) ?? rows?.[0] ?? null;

  useEffect(() => {
    api<{ strategies: { id: string; name: string }[]; universe: string[] }>('/api/backtest/strategies')
      .then(response => {
        setStrategies(response.strategies);
        setStrategyIds(response.strategies.slice(0, 1).map(item => item.id));
        setUniverse(response.universe);
      })
      .catch(() => setError('Could not load strategies. Please log in again.'));
    api<{ symbols: { symbol: string; status?: string }[] }>('/api/symbols')
      .then(response => setCatalog(response.symbols.filter(item => !item.status || item.status === 'TRADING').map(item => item.symbol).sort()))
      .catch(() => undefined);
  }, []);

  // Polling retries a few times on a network hiccup before giving up.
  useEffect(() => {
    if (!job || (job.status !== 'queued' && job.status !== 'running')) return;
    const timer = window.setTimeout(() => {
      api<{ ok: boolean; job: BacktestJobView }>(`/api/backtest/jobs/${job.id}`)
        .then(response => {
          setFailures(0);
          setJob(response.job);
        })
        .catch(() => {
          if (failures >= 4) {
            setJob(current => current ? { ...current, status: 'error', error: 'Connection to the backtest was lost. Press Run again.' } : current);
          } else {
            setFailures(count => count + 1);
            setJob(current => current ? { ...current } : current);
          }
        });
    }, failures ? 2000 : 1000);
    return () => window.clearTimeout(timer);
  }, [job, failures]);

  // When the run finishes, show the best result's trades by default.
  useEffect(() => {
    if (job?.status === 'done' && rows?.length && selectedKey === null) setSelectedKey(rowKey(rows[0]));
  }, [job?.status, rows, selectedKey]);

  // Load the trades of the selected result.
  useEffect(() => {
    if (!job?.id || job.status !== 'done' || !selectedRow) return;
    setTradeState({ loading: true, total: 0, trades: [], error: '' });
    let cancelled = false;
    api<{ ok: boolean; total: number; trades: BacktestTradeView[] }>(`/api/backtest/jobs/${job.id}/trades?strategyId=${encodeURIComponent(selectedRow.strategyId)}&timeframe=${selectedRow.timeframe}&days=${selectedRow.days}&market=${selectedRow.market}`)
      .then(response => { if (!cancelled) setTradeState({ loading: false, total: response.total, trades: response.trades, error: '' }); })
      .catch(() => { if (!cancelled) setTradeState({ loading: false, total: 0, trades: [], error: 'Could not load trades for this result.' }); });
    return () => { cancelled = true; };
  }, [job?.id, job?.status, selectedKey]);

  const start = async () => {
    setError('');
    setBusy(true);
    setJob(null);
    setFailures(0);
    setSelectedKey(null);
    setTradeState({ loading: false, total: 0, trades: [], error: '' });
    try {
      const response = await api<{ ok: boolean; jobId: string }>('/api/backtest/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, symbol, timeframes, strategyIds, windows, market, leverage, marginMode })
      });
      setJob({ id: response.jobId, status: 'queued', progress: 0, message: 'Queued' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backtest could not start.');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = (list: BacktestTradeView[]) => {
    const stepMs = selectedRow ? BACKTEST_STEP_MS[selectedRow.timeframe] : 60_000;
    const lines = [
      'Coin,Entry time,Exit time,Entry,Exit,Exit reason,Duration (min),Net %,Capital (USDT)',
      ...list.map(trade => [trade.symbol, backtestDate(trade.entryTime), backtestDate(trade.exitTime), trade.entry, trade.exit, BACKTEST_REASON[trade.exitReason] ?? trade.exitReason, Math.round(trade.bars * stepMs / 60000), trade.netPct.toFixed(4), (trade.capital * base / 100).toFixed(4)].join(','))
    ];
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'backtest-trades.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const maxDays = windows.length ? Math.max(...windows) : 0;
  const coinCount = scope === 'universe' ? universe.length : 1;
  const heavy = timeframes.includes('1m') && maxDays > 7;
  const canRun = !busy && !isRunning && timeframes.length > 0 && strategyIds.length > 0 && windows.length > 0 && (scope === 'universe' || symbol.trim() !== '') && !heavy;
  const estimate = timeframes.length && windows.length ? estimateBacktest(coinCount, timeframes, maxDays) : null;

  return <section className="panel backtest-panel">
    <div className="section-title"><h2>Strategy Backtest</h2><p>Spot, futures or both. Ranked by return: full capital per trade, compounding trade by trade. Fees and slippage included.</p></div>
    <div className="backtest-form">
      <AutoTradeOptionDropdown label="Coins" value={scope} options={[{ value: 'single', label: 'One coin' }, { value: 'universe', label: 'All 50 coins' }]} onChange={setScope} />
      {scope === 'single'
        ? <BacktestSymbolPicker value={symbol} options={catalog} onChange={setSymbol} />
        : <div className="backtest-coins-field"><span className="backtest-select-label">Coins in this run</span><BacktestCoinsPicker coins={universe} /></div>}
      <BacktestMultiSelect<BacktestTimeframe> label="Timeframes" options={BACKTEST_TIMEFRAMES.map(item => ({ value: item, label: item }))} selected={timeframes} onChange={setTimeframes} allLabel="All timeframes" />
      <BacktestMultiSelect<string> label="Strategies" options={strategies.map(item => ({ value: item.id, label: item.name }))} selected={strategyIds} onChange={setStrategyIds} allLabel="All strategies" />
      <BacktestMultiSelect<number> label="Period" options={BACKTEST_PERIODS.map(item => ({ value: item.days, label: item.label }))} selected={windows} onChange={setWindows} allLabel="All periods" />
      <AutoTradeOptionDropdown<'spot' | 'futures' | 'both'> label="Market" value={market} options={[{ value: 'spot', label: 'Spot' }, { value: 'futures', label: 'Futures' }, { value: 'both', label: 'Both' }]} onChange={setMarket} />
      {market !== 'spot' && <AutoTradeOptionDropdown<string> label="Leverage" value={String(leverage)} options={[1, 2, 3, 5, 10, 15, 20].map(value => ({ value: String(value), label: `${value}x` }))} onChange={value => setLeverage(Number(value))} />}
      {market !== 'spot' && <AutoTradeOptionDropdown<'isolated' | 'cross'> label="Margin" value={marginMode} options={[{ value: 'isolated', label: 'Isolated' }, { value: 'cross', label: 'Cross' }]} onChange={setMarginMode} />}
    </div>
    <div className="backtest-actions">
      <span className="backtest-estimate">{estimate ? `~${estimate.requests.toLocaleString('en-US')} requests · about ${estimate.seconds} s` : 'Choose at least one timeframe and one period'}</span>
      <button type="button" className="backtest-btn" onClick={start} disabled={!canRun}>Run backtest</button>
    </div>
    {heavy && <p className="backtest-note backtest-warn">1m supports 1 and 7 days only. Remove the longer periods or the 1m timeframe.</p>}
    {error && <p className="notifications-clear-error" role="alert">{error}</p>}
    {isRunning && job && <div className="backtest-progress"><div style={{ width: `${job.progress}%` }} /><span>{`${job.message} · ${job.progress}%`}</span></div>}
    {job?.status === 'error' && <p className="notifications-clear-error" role="alert">{job.error}</p>}
    {job?.result && <p className="backtest-note">{job.status === 'done' ? 'Final results' : 'Partial results, still running'} · Coins used: {job.result.coins.length}{job.result.failedCoins ? ` · skipped (no data): ${job.result.failedCoins}` : ''}</p>}
    {selectedRow && <BacktestTopCards row={selectedRow} base={base} />}
    {job?.status === 'done' && selectedRow && <BacktestTradesDetail
      selector={<AutoTradeOptionDropdown<string>
        label="Showing trades for"
        value={rowKey(selectedRow)}
        options={(rows ?? []).map(row => ({ value: rowKey(row), label: `${row.market === 'futures' ? `Futures ${row.leverage}x` : 'Spot'} · ${row.strategyName} · ${row.timeframe} · ${periodLabel(row.days)}` }))}
        onChange={setSelectedKey}
      />}
      trades={tradeState.trades}
      total={tradeState.total}
      loading={tradeState.loading}
      error={tradeState.error}
      stepMs={BACKTEST_STEP_MS[selectedRow.timeframe]}
      base={base}
      onChart={trade => setChartState({ trades: [trade], focus: trade })}
      onChartAll={() => setChartState({ trades: tradeState.trades, focus: null })}
      onExport={exportCsv}
    />}
    {chartState && selectedRow && <BacktestChartModal trades={chartState.trades} timeframe={selectedRow.timeframe} focus={chartState.focus} onClose={() => setChartState(null)} />}
  </section>;
}

function SignalChannelTokenForm({ configured, onSaved }: { configured: boolean; onSaved: () => void }) {
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await api('/api/telegram/public-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: token.trim() })
      });
      setToken('');
      setMessage({ tone: 'good', text: 'Bot token saved.' });
      onSaved();
    } catch (err) {
      setMessage({ tone: 'bad', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setBusy(false);
    }
  };
  return <form className="signal-token-form" autoComplete="off" onSubmit={event => { event.preventDefault(); if (token.trim() && !busy) save(); }}>
    <label>
      <span>Bot token {configured ? '(saved)' : '(missing)'}</span>
      <input type="password" value={token} onChange={event => setToken(event.target.value)} placeholder="123456:ABC..." autoComplete="new-password" name="signal-bot-token" />
    </label>
    <button type="submit" disabled={busy || !token.trim()}>{busy ? 'Saving...' : 'Save token'}</button>
    {message && <small className={message.tone === 'good' ? 'good' : 'bad'} role="status">{message.text}</small>}
  </form>;
}

function CreateAccountPanel() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'user'>('admin');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setMessage(null);
    setBusy(true);
    try {
      await api('/api/admin/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password, role })
      });
      setMessage({ tone: 'good', text: `Created ${role === 'admin' ? 'sub-admin' : 'user'} "${username.trim()}".` });
      setUsername('');
      setPassword('');
    } catch (err) {
      setMessage({ tone: 'bad', text: err instanceof Error ? err.message : 'Could not create the account.' });
    } finally {
      setBusy(false);
    }
  };
  return <section className="users-create-card">
    <header className="users-board-head">
      <div><h2>Create account</h2><p>Approved immediately. Send the login details to the person yourself.</p></div>
    </header>
    <div className="users-role-switch" role="radiogroup" aria-label="Account role">
      {([
        ['admin', 'Sub-admin', 'Can manage users and settings'],
        ['user', 'User', 'Trading workspace, no Users page']
      ] as const).map(([value, label, hint]) => <button key={value} type="button" role="radio" aria-checked={role === value} className={role === value ? 'active' : ''} onClick={() => setRole(value)}>
        <strong>{label}</strong>
        <small>{hint}</small>
      </button>)}
    </div>
    <form className="users-create-fields" autoComplete="off" onSubmit={event => { event.preventDefault(); if (username.trim() && password && !busy) submit(); }}>
      <label>
        <span>Username</span>
        <input value={username} onChange={event => setUsername(event.target.value)} placeholder="e.g. ali.trader" autoComplete="off" name="new-username" />
      </label>
      <label>
        <span>Password</span>
        <div className="password-field">
          <input type={showPassword ? 'text' : 'password'} value={password} onChange={event => setPassword(event.target.value)} placeholder="Min 8 chars, upper, lower, number, symbol" autoComplete="new-password" name="new-password" />
          <button type="button" onClick={() => setShowPassword(visible => !visible)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
        </div>
      </label>
      <button type="submit" className="users-create-submit" disabled={busy || !username.trim() || !password}>{busy ? 'Creating...' : 'Create account'}</button>
    </form>
    {message && <p className={message.tone === 'good' ? 'users-message good' : 'users-message bad'} role="status">{message.text}</p>}
  </section>;
}

function AnalysisPanel({ view, stats, signals, tickers, futuresTickers, notifications, selected }: { view: 'notifications' | 'backtest';stats: Stat[]; signals: Signal[]; tickers: Map<string, Ticker>; futuresTickers: Map<string, Ticker>; notifications: Notification[]; selected: Set<string> }) {
  const [commandRange, setCommandRange] = useState<PerformanceRange>('24h');
  const [customFrom, setCustomFrom] = useState(() => toDateInput(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const [customTo, setCustomTo] = useState(() => toDateInput(Date.now()));
  if (view === 'backtest') return <BacktestPanel />;
  return <PerformanceChart
    stats={stats}
    signals={signals}
    tickers={tickers}
    futuresTickers={futuresTickers}
    notifications={notifications}
    commandRange={commandRange}
    onCommandRangeChange={setCommandRange}
    commandCustomFrom={customFrom}
    commandCustomTo={customTo}
    onCommandCustomFromChange={setCustomFrom}
    onCommandCustomToChange={setCustomTo}
    selected={selected}
    dashboardView={view}
    simulationLedgerId="all-strategies"
  />;
}

function AutoTradePage({
  signals,
  strategies,
  strategyCatalog,
  strategyMarketScope,
  tickers,
  futuresTickers,
  selected,
  timeframes,
  saveSelection,
  logoutSignal = 0,
  logoutBusy = false,
  marketLabel = 'Crypto Market',
  onMarketHome,
  onDashboard,
  onLogout,
  onAuthChange,
  onLoginSuccess,
  onPortalViewChange,
  analysisStats,
  analysisNotifications,
  initialPortalView = 'login'
}: {
  signals: Signal[];
  strategies: Strategy[];
  strategyCatalog: { id: string; name: string; enabled: boolean }[];
  strategyMarketScope: StrategyMarketScope;
  tickers: Map<string, Ticker>;
  futuresTickers: Map<string, Ticker>;
  selected: Set<string>;
  timeframes: Set<Timeframe>;
  saveSelection: (nextSelected?: Set<string>, nextTimeframes?: Set<Timeframe>, nextExitModes?: Set<ExitMode>, nextMarketScope?: StrategyMarketScope) => Promise<void>;
  logoutSignal?: number;
  logoutBusy?: boolean;
  marketLabel?: string;
  onMarketHome?: () => void;
  onDashboard?: () => void;
  onLogout?: () => void;
  onAuthChange?: (user: AuthSessionUser | null) => void;
  onLoginSuccess?: (user: AuthSessionUser) => void;
  onPortalViewChange?: (view: 'login' | 'user' | 'admin') => void;
  analysisStats: Stat[];
  analysisNotifications: Notification[];
  initialPortalView?: 'login' | 'user' | 'admin';
}) {
  const [portalView, setPortalView] = useState<'login' | 'user' | 'admin'>(initialPortalView);
  // Heavy ledger and replay work only runs while a logged-in workspace is shown.
  const workspaceActive = portalView !== 'login';
  const [adminWorkspaceTab, setAdminWorkspaceTab] = useState<'portfolio' | 'strategies' | 'users' | 'settings'>('portfolio');
  const [analysisView, setAnalysisView] = useState<'notifications' | 'backtest' | null>(null);
  const [sidebarSectionOpen, setSidebarSectionOpen] = useState<Record<'portfolio' | 'strategies' | 'users' | 'settings', boolean>>({
    portfolio: true,
    strategies: true,
    users: true,
    settings: true
  });
  const [portfolioWorkspaceTab, setPortfolioWorkspaceTab] = useState<'summary' | 'rules' | 'ledger'>('summary');
  const [strategyWorkspaceTab, setStrategyWorkspaceTab] = useState<'strategies' | 'broadcast'>('strategies');
  const [settingsWorkspaceTab, setSettingsWorkspaceTab] = useState<'binance' | 'access'>('binance');
  useEffect(() => {
    onPortalViewChange?.(portalView);
  }, [onPortalViewChange, portalView]);
  useEffect(() => {
    if (initialPortalView !== portalView) setPortalView(initialPortalView);
  }, [initialPortalView]);
  useEffect(() => {
    if (portalView === 'user' && adminWorkspaceTab === 'users') setAdminWorkspaceTab('portfolio');
  }, [adminWorkspaceTab, portalView]);
  const [capital] = useState(() => readAutoTradeSetting('autoTrade.capital', '25000'));
  const [venueMode, setVenueMode] = useState<ExecutionVenueMode>(() => {
    const savedVenue = readAutoTradeSetting('autoTrade.venueMode', 'spot');
    return savedVenue === 'futures' || savedVenue === 'both' ? savedVenue : 'spot';
  });
  const [riskPerTrade, setRiskPerTrade] = useState(() => readAutoTradeSetting('autoTrade.riskPerTrade', '1.5'));
  const [maxTrades, setMaxTrades] = useState(() => readAutoTradeSetting('autoTrade.maxTrades', '6'));
  const [dailyLoss, setDailyLoss] = useState(() => readAutoTradeSetting('autoTrade.dailyLoss', '3'));
  const [customOpenTradeLimit, setCustomOpenTradeLimit] = useState(() => {
    const saved = readAutoTradeSetting('autoTrade.maxTrades', '6');
    return Number(saved) >= 999 ? '6' : saved;
  });
  const [customDailyLossLimit, setCustomDailyLossLimit] = useState(() => {
    const saved = readAutoTradeSetting('autoTrade.dailyLoss', '3');
    return saved === '3' ? '5' : saved;
  });
  const [reserveRatio, setReserveRatio] = useState(() => readAutoTradeSetting('autoTrade.reserveRatio', '25'));
  const [autoMode] = useState<'shadow' | 'live'>('live');
  const [futuresLeverage, setFuturesLeverage] = useState(() => readAutoTradeSetting('autoTrade.futuresLeverage', '5'));
  const [futuresMarginMode, setFuturesMarginMode] = useState<'isolated' | 'cross'>(() => readAutoTradeSetting('autoTrade.futuresMarginMode', 'isolated') === 'cross' ? 'cross' : 'isolated');
  // Spot and Futures keep their own trading settings; the form shows the market picked in "Settings for".
  const [settingsMarket, setSettingsMarket] = useState<'spot' | 'futures'>('spot');
  const [liveProfiles, setLiveProfiles] = useState<Record<'spot' | 'futures', LiveProfilePayload> | null>(null);
  useEffect(() => {
    const profile = liveProfiles?.[settingsMarket];
    if (!profile) return;
    setRiskPerTrade(String(profile.riskPerTrade));
    setMaxTrades(String(profile.maxTrades));
    setDailyLoss(String(profile.dailyLoss));
    setCustomOpenTradeLimit(Number(profile.maxTrades) >= 999 ? '6' : String(profile.maxTrades));
    setCustomDailyLossLimit(String(profile.dailyLoss === 3 ? 5 : profile.dailyLoss));
    setReserveRatio(String(profile.reserveRatio));
    setExecutionSource(profile.executionSource);
    setAllocationMethod('equal');
    setMinRiskReward(profile.minRiskReward);
    setCustomRiskReward(profile.customRiskReward);
    setAllowedDirection(profile.allowedDirection);
    setFuturesLeverage(String(profile.futuresLeverage));
    setFuturesMarginMode(profile.futuresMarginMode);
    setBreakEvenEnabled(profile.breakEvenEnabled !== false);
    setBreakEvenTriggerPct(String(profile.breakEvenTriggerPct ?? 1));
    setTrailingStopEnabled(profile.trailingStopEnabled !== false);
    setTrailingGapPct(String(profile.trailingGapPct ?? 0.8));
    setPortfolioFloorEnabled(profile.portfolioFloorEnabled !== false);
    setPortfolioFloorTriggerPct(String(profile.portfolioFloorTriggerPct ?? 13));
    setPortfolioFloorLockPct(String(profile.portfolioFloorLockPct ?? 8));
  }, [liveProfiles, settingsMarket]);
  const [breakEvenEnabled, setBreakEvenEnabled] = useState(() => readAutoTradeSetting('autoTrade.breakEvenEnabled', 'true') !== 'false');
  const [breakEvenTriggerPct, setBreakEvenTriggerPct] = useState(() => readAutoTradeSetting('autoTrade.breakEvenTriggerPct', '1'));
  const [trailingStopEnabled, setTrailingStopEnabled] = useState(() => readAutoTradeSetting('autoTrade.trailingStopEnabled', 'true') !== 'false');
  const [trailingGapPct, setTrailingGapPct] = useState(() => readAutoTradeSetting('autoTrade.trailingGapPct', '0.8'));
  const [portfolioFloorEnabled, setPortfolioFloorEnabled] = useState(() => readAutoTradeSetting('autoTrade.portfolioFloorEnabled', 'true') !== 'false');
  const [portfolioFloorTriggerPct, setPortfolioFloorTriggerPct] = useState(() => readAutoTradeSetting('autoTrade.portfolioFloorTriggerPct', '13'));
  const [portfolioFloorLockPct, setPortfolioFloorLockPct] = useState(() => readAutoTradeSetting('autoTrade.portfolioFloorLockPct', '8'));
  const [liveExecutionMode, setLiveExecutionMode] = useState<'test' | 'live'>(() => readAutoTradeSetting('autoTrade.liveExecutionMode', 'live') === 'live' ? 'live' : 'test');
  const [, setLiveRuleToggles] = useState<LiveRulesPayload['ruleToggles']>(defaultLiveRuleToggles);
  const [executionSource, setExecutionSource] = useState<'best-single' | 'top-2' | 'top-4' | 'custom'>(() => {
    const saved = readAutoTradeSetting('autoTrade.executionSource', 'best-single');
    return saved === 'top-2' || saved === 'top-4' || saved === 'custom' ? saved : 'best-single';
  });
  const [allocationMethod, setAllocationMethod] = useState<'equal' | 'risk'>('equal');
  const [maxStrategyExposure, setMaxStrategyExposure] = useState(() => readAutoTradeSetting('autoTrade.maxStrategyExposure', '40'));
  const [liveStrategyScope, setLiveStrategyScope] = useState<'all' | 'single'>('single');
  const [liveStrategyId, setLiveStrategyId] = useState('scalp-breakout-20');
  const [liveCoinScope, setLiveCoinScope] = useState<'all' | 'single'>('all');
  const [liveCoin, setLiveCoin] = useState('BTCUSDT');
  const [liveUniverse, setLiveUniverse] = useState<string[]>([]);
  const liveStrategyOptions = useMemo(() => strategies.map(strategy => ({ value: strategy.id, label: strategy.name })), [strategies]);
  const liveCoinOptions = useMemo(() => [...tickers.keys()].filter(symbol => symbol.endsWith('USDT')).sort(), [tickers]);
  useEffect(() => {
    if (portalView !== 'admin' && portalView !== 'user') return;
    api<{ universe: string[] }>('/api/backtest/strategies')
      .then(response => setLiveUniverse(response.universe ?? []))
      .catch(() => setLiveUniverse([]));
  }, [portalView]);
  const [allowedDirection, setAllowedDirection] = useState<'both' | 'long-only' | 'short-only'>(() => {
    const saved = readAutoTradeSetting('autoTrade.allowedDirection', 'both');
    return saved === 'long-only' || saved === 'short-only' ? saved : 'both';
  });
  const [maxLossStreak, setMaxLossStreak] = useState(() => readAutoTradeSetting('autoTrade.maxLossStreak', '3'));
  const [drawdownPause, setDrawdownPause] = useState(() => readAutoTradeSetting('autoTrade.drawdownPause', '8'));
  const [minRiskReward, setMinRiskReward] = useState<'1:1' | '1:2' | '1:3' | '1:4' | 'custom'>(() => {
    const saved = readAutoTradeSetting('autoTrade.minRiskReward', '1:2');
    return saved === '1:1' || saved === '1:3' || saved === '1:4' || saved === 'custom' ? saved : '1:2';
  });
  const [customRiskReward, setCustomRiskReward] = useState(() => readAutoTradeSetting('autoTrade.customRiskReward', '1:2.5'));
  const [portfolioTradesStatusFilter, setPortfolioTradesStatusFilter] = useState<'all' | 'open' | 'closed' | 'win' | 'loss'>('all');
  const [portfolioTradesSideFilter, setPortfolioTradesSideFilter] = useState<'all' | 'long' | 'short'>('all');
  const [portfolioTradesMarketFilter, setPortfolioTradesMarketFilter] = useState<'all' | 'spot' | 'futures'>('all');
  const [portfolioTradesTimeframeFilter, setPortfolioTradesTimeframeFilter] = useState<'all' | Timeframe>('all');
  const [portfolioTradesExecutionProfileFilter, setPortfolioTradesExecutionProfileFilter] = useState<'all' | ExitMode>('all');
  const [portfolioTradeQuery, setPortfolioTradeQuery] = useState('');
  const [portfolioRejectedTradeQuery, setPortfolioRejectedTradeQuery] = useState('');
  const [portfolioWalletVenueFilter, setPortfolioWalletVenueFilter] = useState<'all' | 'spot' | 'futures'>('all');
  const [portfolioRejectedKind, setPortfolioRejectedKind] = useState<'all' | 'test' | 'live'>('all');
  const [chartTrade, setChartTrade] = useState<TradeChartTrade | null>(null);
  const [livePortfolioSummary, setLivePortfolioSummary] = useState<LivePortfolioSummaryResponse | null>(null);
  const [livePortfolioData, setLivePortfolioData] = useState<LivePortfolioLedgerResponse | null>(null);
  const [binanceSpotHistory, setBinanceSpotHistory] = useState<BinanceSpotHistoryResponse | null>(null);
  const [binanceFuturesHistory, setBinanceFuturesHistory] = useState<BinanceFuturesHistoryResponse | null>(null);
  const [tradeHistoryTab, setTradeHistoryTab] = useState<'binance' | 'bot-spot' | 'bot-futures' | 'futures'>('bot-spot');
  const [livePortfolioLoading, setLivePortfolioLoading] = useState(false);
  const liveRulesAutoSaveReadyRef = useRef(false);
  const liveRulesAutoSaveTimerRef = useRef<number | null>(null);
  const lastAutoSavedRulesKeyRef = useRef('');
  const [hideSmallBinanceAssets, setHideSmallBinanceAssets] = useState(() => readAutoTradeSetting('autoTrade.hideSmallBinanceAssets', 'false') === 'true');
  const [focusedPortfolioTradeId, setFocusedPortfolioTradeId] = useState<number | null>(null);
  const acceptedPortfolioSectionRef = useRef<HTMLDivElement | null>(null);
  const handledFocusedPortfolioTradeIdRef = useRef<number | null>(null);
  const [selectedShadowProfileId, setSelectedShadowProfileId] = useState('shadowA');
  const [editingShadowProfileId, setEditingShadowProfileId] = useState<string | null>(null);
  const [shadowRunSnapshots, setShadowRunSnapshots] = useState<ShadowRunSnapshot[]>(() => readShadowRunSnapshots());
  const [selectedShadowRunIndex, setSelectedShadowRunIndex] = useState(0);
  const baseShadowProfile = useMemo<ShadowRuleProfile>(() => ({
    enabled: true,
    replayMode: 'live-shadow',
    replayRange: '24h',
    startDate: toDateInput(Date.now()),
    endDate: toDateInput(Date.now()),
    liveStartAt: Date.now(),
    capital,
    riskPerTrade,
    maxTrades,
    dailyLoss,
    reserveRatio,
    executionSource,
    allocationMethod,
    maxStrategyExposure,
    minRiskReward,
    customRiskReward,
    allowedDirection
  }), [allocationMethod, allowedDirection, capital, customRiskReward, dailyLoss, executionSource, maxStrategyExposure, maxTrades, minRiskReward, reserveRatio, riskPerTrade]);
  const [shadowRuleProfiles, setShadowRuleProfiles] = useState<Record<string, ShadowRuleProfile>>(() => ({
    shadowA: readShadowRuleProfile('shadowA', buildDefaultShadowProfile('shadowA', baseShadowProfile)),
    shadowB: readShadowRuleProfile('shadowB', buildDefaultShadowProfile('shadowB', baseShadowProfile)),
    shadowC: readShadowRuleProfile('shadowC', buildDefaultShadowProfile('shadowC', baseShadowProfile)),
    shadowD: readShadowRuleProfile('shadowD', buildDefaultShadowProfile('shadowD', baseShadowProfile))
  }));

  const insightRows = useMemo(() => !workspaceActive ? [] : buildInsightRows(signals, strategies, tickers)
    .sort((a, b) => b.winRate - a.winRate || b.closed - a.closed || b.total - a.total), [workspaceActive, signals, strategies, tickers]);
  const lead = insightRows[0] ?? null;
  const [sessionUser, setSessionUser] = useState<AuthSessionUser | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const cropDragRef = useRef<{ pointerId: number; x: number; y: number; offsetX: number; offsetY: number } | null>(null);
  const [sidebarAvatar, setSidebarAvatar] = useState(() => localStorage.getItem('autoTrade.sidebarAvatar') ?? '');
  const [avatarCropImage, setAvatarCropImage] = useState('');
  const [avatarCropZoom, setAvatarCropZoom] = useState(1);
  const [avatarCropOffset, setAvatarCropOffset] = useState({ x: 0, y: 0 });
  const [memberName, setMemberName] = useState('Premium Member');
  const [adminName, setAdminName] = useState('Admin');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminEmail, setAdminEmail] = useState(() => readAutoTradeSetting('autoTrade.adminEmail', 'admin@local.test'));
  const [adminTelegram, setAdminTelegram] = useState(() => readAutoTradeSetting('autoTrade.adminTelegram', '@admin'));
  const [adminPhone, setAdminPhone] = useState(() => readAutoTradeSetting('autoTrade.adminPhone', '+966599204215'));
  const [binanceApiKey, setBinanceApiKey] = useState('');
  const [binanceSecretKey, setBinanceSecretKey] = useState('');
  const [binanceApiVisible, setBinanceApiVisible] = useState(false);
  const [binanceSecretVisible, setBinanceSecretVisible] = useState(false);
  const [binanceConnection, setBinanceConnection] = useState<BinanceConnection>(normalizeBinanceConnection());
  const [binanceWallet, setBinanceWallet] = useState<BinanceWalletSummary>({
    ok: false,
    connected: false,
    updatedAt: null,
    assetCount: 0,
    totalValueUsdt: 0,
    futuresTotalUsdt: 0,
    futuresAvailableUsdt: 0,
    pnl24hUsdt: 0,
    pnl24hPct: 0,
    balances: []
  });
  const [binanceEditorOpen, setBinanceEditorOpen] = useState(false);
  const [binanceMessage, setBinanceMessage] = useState('');
  const [joinName, setJoinName] = useState('');
  const [joinUsername, setJoinUsername] = useState('');
  const [joinPassword, setJoinPassword] = useState('');
  const [joinEmail, setJoinEmail] = useState('');
  const [joinTelegram, setJoinTelegram] = useState('');
  const [joinPhone, setJoinPhone] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginRole, setLoginRole] = useState<'user' | 'admin'>('user');
  const [rememberLogin, setRememberLogin] = useState(() => Boolean(localStorage.getItem(loginStorageKey('user'))));
  const [authMessage, setAuthMessage] = useState('');
  const [registerOpen, setRegisterOpen] = useState(false);
  const [passwordResetOpen, setPasswordResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetNewPassword, setResetNewPassword] = useState('');
  const [resetConfirmPassword, setResetConfirmPassword] = useState('');
  const [resetPasswordVisible, setResetPasswordVisible] = useState(false);
  const [loginPasswordVisible, setLoginPasswordVisible] = useState(false);
  const [registerPasswordVisible, setRegisterPasswordVisible] = useState(false);
  const [accessFilter, setAccessFilter] = useState<'all' | 'active' | 'pending' | 'pause'>('all');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'admin' | 'user'>('all');
  const [adminCredentialsOpen, setAdminCredentialsOpen] = useState(false);
  const [adminDraftUsername, setAdminDraftUsername] = useState(adminUsername);
  const [adminDraftEmail, setAdminDraftEmail] = useState(adminEmail);
  const [adminDraftTelegram, setAdminDraftTelegram] = useState(adminTelegram);
  const [adminDraftPhone, setAdminDraftPhone] = useState(adminPhone);
  const [adminCurrentPassword, setAdminCurrentPassword] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
  const [adminCurrentPasswordVisible, setAdminCurrentPasswordVisible] = useState(false);
  const [adminNewPasswordVisible, setAdminNewPasswordVisible] = useState(false);
  const [adminConfirmPasswordVisible, setAdminConfirmPasswordVisible] = useState(false);
  const [adminCredentialMessage, setAdminCredentialMessage] = useState('');
  const [userAccessOpen, setUserAccessOpen] = useState(false);
  const [userDraftUsername, setUserDraftUsername] = useState('');
  const [userDraftTelegram, setUserDraftTelegram] = useState('');
  const [userDraftPhone, setUserDraftPhone] = useState('');
  const [userCurrentPassword, setUserCurrentPassword] = useState('');
  const [userNewPassword, setUserNewPassword] = useState('');
  const [userConfirmPassword, setUserConfirmPassword] = useState('');
  const [userCurrentPasswordVisible, setUserCurrentPasswordVisible] = useState(false);
  const [userNewPasswordVisible, setUserNewPasswordVisible] = useState(false);
  const [userConfirmPasswordVisible, setUserConfirmPasswordVisible] = useState(false);
  const [userAccessMessage, setUserAccessMessage] = useState('');
  const [adminTelegramNotificationEnabled, setAdminTelegramNotificationEnabled] = useState(() => localStorage.getItem('autoTrade.adminTelegramNotificationEnabled') !== 'false');
  const [telegramSubscribers, setTelegramSubscribers] = useState<TelegramSubscriber[]>([]);
  const [telegramConfig, setTelegramConfig] = useState<TelegramConfig>({
    ok: true,
    publicChannelEnabled: true,
    publicChannelChatId: '@Autotradingbot71',
    publicChannelInviteUrl: 'https://t.me/+dUNDQCSrwpJjM2U0',
    publicBotUsername: 'Autotradingbot71',
    publicBotConfigured: true,
    privateBotUsername: PRIVATE_TELEGRAM_BOT_FALLBACK_USERNAME,
    privateBotConfigured: true
  });
  const [telegramActionMessage, setTelegramActionMessage] = useState('');
  const [telegramActionBusyId, setTelegramActionBusyId] = useState<string | null>(null);
  const [telegramActionLevel, setTelegramActionLevel] = useState<'info' | 'success' | 'warning'>('info');
  const [rulesSaveMessage, setRulesSaveMessage] = useState('');
  const [adminControlMessage, setAdminControlMessage] = useState('');
  const [dashboardResetConfirmOpen, setDashboardResetConfirmOpen] = useState(false);
  const [liveModeConfirmOpen, setLiveModeConfirmOpen] = useState(false);
  const [userSelectedStrategies, setUserSelectedStrategies] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('autoTrade.userSelectedStrategies') ?? '[]'));
    } catch {
      return new Set();
    }
  });
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);
  const activeName = portalView === 'admin' ? adminUsername : memberName;
  const adminPasswordProtected = sessionUser?.role === 'admin';
  useEffect(() => {
  }, [portfolioTradesStatusFilter,portfolioTradesSideFilter, portfolioTradesMarketFilter, portfolioTradesTimeframeFilter, portfolioTradesExecutionProfileFilter, portfolioTradeQuery, portfolioRejectedTradeQuery, portfolioRejectedKind, autoMode]);
  const greetingLine = useMemo(() => {
    const hour = new Date().getHours();
    const moment = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
    const lines = [
      `${activeName}, everything is ready for your success.`,
      `${activeName}, your setup is ready for progress.`,
      `${activeName}, your trading desk is ready.`,
      `${activeName}, everything is set for clear execution.`
    ];
    return lines[Math.floor(Date.now() / 60000) % lines.length];
  }, [activeName]);

  const saveAccessRequests = (next: typeof accessRequests) => {
    setAccessRequests(next);
  };

  const updateSidebarAvatar = (file?: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const next = typeof reader.result === 'string' ? reader.result : '';
      if (!next) return;
      setAvatarCropImage(next);
      setAvatarCropZoom(1);
      setAvatarCropOffset({ x: 0, y: 0 });
    };
    reader.readAsDataURL(file);
    if (avatarInputRef.current) avatarInputRef.current.value = '';
  };

  const closeAvatarCropper = () => {
    setAvatarCropImage('');
    setAvatarCropZoom(1);
    setAvatarCropOffset({ x: 0, y: 0 });
    cropDragRef.current = null;
  };

  const saveCroppedAvatar = async () => {
    if (!avatarCropImage) return;
    const image = new Image();
    image.onload = () => {
      const outputSize = 512;
      const frameSize = 320;
      const cropInset = 20;
      const cropSize = frameSize - cropInset * 2;
      const canvas = document.createElement('canvas');
      canvas.width = outputSize;
      canvas.height = outputSize;
      const context = canvas.getContext('2d');
      if (!context) return;
      const containScale = Math.min(frameSize / image.width, frameSize / image.height);
      const renderedWidth = image.width * containScale * avatarCropZoom;
      const renderedHeight = image.height * containScale * avatarCropZoom;
      const imageLeft = (frameSize - renderedWidth) / 2 + avatarCropOffset.x;
      const imageTop = (frameSize - renderedHeight) / 2 + avatarCropOffset.y;
      const outputScale = outputSize / cropSize;
      const drawWidth = renderedWidth * outputScale;
      const drawHeight = renderedHeight * outputScale;
      const drawX = (imageLeft - cropInset) * outputScale;
      const drawY = (imageTop - cropInset) * outputScale;
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.fillStyle = '#000';
      context.fillRect(0, 0, outputSize, outputSize);
      context.drawImage(image, drawX, drawY, drawWidth, drawHeight);
      const next = canvas.toDataURL('image/jpeg', 0.92);
      setSidebarAvatar(next);
      try {
        localStorage.setItem('autoTrade.sidebarAvatar', next);
      } catch {
        // Avatar upload remains optional if local storage is full or blocked.
      }
      closeAvatarCropper();
    };
    image.src = avatarCropImage;
  };

  const startAvatarDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    cropDragRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      offsetX: avatarCropOffset.x,
      offsetY: avatarCropOffset.y
    };
  };

  const moveAvatarDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = cropDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    setAvatarCropOffset({
      x: Math.max(-140, Math.min(140, drag.offsetX + event.clientX - drag.x)),
      y: Math.max(-140, Math.min(140, drag.offsetY + event.clientY - drag.y))
    });
  };

  const stopAvatarDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (cropDragRef.current?.pointerId === event.pointerId) cropDragRef.current = null;
  };

  const getNextUserId = (requests = accessRequests) => {
    const used = new Set(requests.map(request => request.userId));
    for (let index = 1; index < 10000; index += 1) {
      const userId = `USR-${String(index).padStart(4, '0')}`;
      if (!used.has(userId)) return userId;
    }
    return `USR-${Date.now()}`;
  };

  const submitAccessRequest = async () => {
    const username = joinUsername.trim();
    const password = joinPassword.trim();
    const email = joinEmail.trim().toLowerCase();
    const telegram = joinTelegram.trim() || '-';
    const phone = joinPhone.trim();
    if (!username || !password) {
      setAuthMessage('Username and password are required.');
      return;
    }
    const policyError = passwordPolicyError(password);
    if (policyError) {
      setAuthMessage(policyError);
      return;
    }
    try {
      const response = await api<{ ok: boolean; user: AuthSessionUser }>('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password, email, telegram, phone })
      });
      saveAccessRequests([toAccessRequest(response.user), ...accessRequests]);
      setJoinName('');
      setJoinUsername('');
      setJoinPassword('');
      setJoinEmail('');
      setJoinTelegram('');
      setJoinPhone('');
      setAuthMessage('Request sent. Waiting for admin approval.');
      setRegisterOpen(false);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Registration failed.');
    }
  };

  const updateAccessRequest = async (id: string, status: 'approved' | 'rejected') => {
    try {
      const response = await api<{ ok: boolean; users: AuthSessionUser[] }>(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status })
      });
      saveAccessRequests(response.users.map(toAccessRequest));
    } catch {
      setAdminControlMessage('User update failed.');
    }
  };

  const toggleMemberEnabled = async (id: string) => {
    const current = accessRequests.find(request => request.id === id);
    if (!current) return;
    try {
      const response = await api<{ ok: boolean; users: AuthSessionUser[] }>(`/api/admin/users/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !current.enabled })
      });
      saveAccessRequests(response.users.map(toAccessRequest));
    } catch {
      setAdminControlMessage('User update failed.');
    }
  };
  const removeAccessRequest = async (id: string) => {
    try {
      const response = await api<{ ok: boolean; users: AuthSessionUser[] }>(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
      saveAccessRequests(response.users.map(toAccessRequest));
    } catch {
      setAdminControlMessage('User delete failed.');
    }
  };

  const toggleAdminStrategy = (strategyId: string) => {
    const nextSelected = new Set(selected);
    if (nextSelected.has(strategyId)) nextSelected.delete(strategyId);
    else nextSelected.add(strategyId);
    saveSelection(nextSelected).catch(() => setAuthMessage('Strategy update failed.'));
  };
  const toggleAllPublicStrategies = (enabled: boolean) => {
    const nextSelected = new Set(selected);
    strategies.forEach(strategy => {
      if (enabled) nextSelected.add(strategy.id);
      else nextSelected.delete(strategy.id);
    });
    const nextTimeframes = enabled ? new Set(allTimeframes) : new Set<Timeframe>();
    saveSelection(nextSelected, nextTimeframes, undefined, 'all').then(() => {
      setAdminControlMessage(enabled ? 'All strategies, both venues, and all timeframes enabled.' : 'All strategies disabled and filters reset.');
    }).catch(() => setAdminControlMessage('Bulk strategy update failed.'));
  };
  // Strategies only produce trades on the selected timeframes. At least one must stay selected.
  const toggleAdminTimeframe = (timeframe: Timeframe) => {
    const nextTimeframes = new Set<Timeframe>(timeframes);
    if (nextTimeframes.has(timeframe)) {
      if (nextTimeframes.size === 1) return;
      nextTimeframes.delete(timeframe);
    } else {
      nextTimeframes.add(timeframe);
    }
    saveSelection(selected, nextTimeframes, undefined, strategyMarketScope).then(() => {
      setAdminControlMessage(`Timeframes updated: ${allTimeframes.filter(item => nextTimeframes.has(item)).join(' / ')}.`);
    }).catch(() => setAdminControlMessage('Timeframe update failed.'));
  };
  const updateStrategyMarketScope = (scope: StrategyMarketScope) => {
    saveSelection(selected, undefined, undefined, scope).then(() => {
      setAdminControlMessage(`Strategy market set to ${scope.toUpperCase()}.`);
    }).catch(() => setAdminControlMessage('Market scope update failed.'));
  };
  const resetDashboardData = async () => {
    try {
      await api('/api/dashboard/reset', { method: 'POST' });
      setAdminControlMessage('Dashboard data reset.');
      setDashboardResetConfirmOpen(false);
      window.location.reload();
    } catch {
      setAdminControlMessage('Dashboard reset failed.');
    }
  };
  const handlePasswordReset = () => {
    setAuthMessage('Email password recovery is not enabled yet in this local version.');
    setPasswordResetOpen(false);
  };
  const toggleUserStrategy = (strategyId: string) => {
    const next = new Set(userSelectedStrategies);
    if (next.has(strategyId)) next.delete(strategyId);
    else next.add(strategyId);
    setUserSelectedStrategies(next);
    localStorage.setItem('autoTrade.userSelectedStrategies', JSON.stringify([...next]));
  };
  const toggleAllUserStrategies = (enabled: boolean) => {
    const next = new Set(userSelectedStrategies);
    strategies.forEach(strategy => {
      if (enabled) next.add(strategy.id);
      else next.delete(strategy.id);
    });
    setUserSelectedStrategies(next);
    localStorage.setItem('autoTrade.userSelectedStrategies', JSON.stringify([...next]));
    const nextSelected = new Set(selected);
    strategies.forEach(strategy => {
      if (enabled) nextSelected.add(strategy.id);
      else nextSelected.delete(strategy.id);
    });
    const nextTimeframes = enabled ? new Set(allTimeframes) : new Set<Timeframe>();
    saveSelection(nextSelected, nextTimeframes, undefined, 'all').catch(() => undefined);
  };
  const toggleStrategyMarketScope = (scope: Exclude<StrategyMarketScope, 'all'>) => {
    const current = new Set<Exclude<StrategyMarketScope, 'all'>>();
    if (strategyMarketScope === 'all' || strategyMarketScope === 'spot') current.add('spot');
    if (strategyMarketScope === 'all' || strategyMarketScope === 'futures') current.add('futures');
    if (current.has(scope)) {
      if (current.size === 1) return;
      current.delete(scope);
    } else {
      current.add(scope);
    }
    const nextScope: StrategyMarketScope = current.size === 2 ? 'all' : current.has('spot') ? 'spot' : 'futures';
    updateStrategyMarketScope(nextScope);
  };
  const toggleUserTelegramDelivery = async () => {
    if (!activeUserRecord) return;
    try {
      const response = await api<{ ok: boolean; user: AuthSessionUser }>('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: activeUserRecord.username,
          telegramNotificationsEnabled: !activeUserRecord.telegramNotificationsEnabled
        })
      });
      setSessionUser(response.user);
      saveAccessRequests([toAccessRequest(response.user)]);
    } catch {
      setUserAccessMessage('Telegram preference update failed.');
    }
  };
  const toggleAdminTelegramNotification = () => {
    setAdminTelegramNotificationEnabled(value => {
      localStorage.setItem('autoTrade.adminTelegramNotificationEnabled', String(!value));
      return !value;
    });
  };
  const openBinanceEditor = () => {
    setBinanceApiKey('');
    setBinanceSecretKey('');
    setBinanceApiVisible(false);
    setBinanceSecretVisible(false);
    setBinanceMessage('');
    setBinanceEditorOpen(true);
  };
  const saveBinanceConnection = async () => {
    const apiKey = binanceApiKey.trim();
    const secretKey = binanceSecretKey.trim();
    if (!apiKey || !secretKey) {
      setBinanceMessage('API key and secret key are required.');
      return;
    }
    try {
      const next = await api<BinanceConnection & { ok: boolean; message?: string }>('/api/binance/connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey, secretKey })
      });
      setBinanceConnection(normalizeBinanceConnection(next));
      setBinanceApiKey('');
      setBinanceSecretKey('');
      setBinanceEditorOpen(false);
      setBinanceMessage(next.message ?? next.statusText);
    } catch {
      setBinanceMessage('Connection failed. Check Binance permissions and IP whitelist.');
    }
  };
  const disconnectBinanceConnection = async () => {
    try {
      const next = await api<BinanceConnection & { ok: boolean }>('/api/binance/connection', { method: 'DELETE' });
      setBinanceConnection(normalizeBinanceConnection(next));
      setBinanceEditorOpen(false);
      setBinanceApiKey('');
      setBinanceSecretKey('');
      setBinanceMessage('Disconnected.');
    } catch {
      setBinanceMessage('Disconnect failed.');
    }
  };

  const refreshBinanceWallet = async () => {
    try {
      const next = await api<BinanceWalletSummary>('/api/binance/wallet');
      setBinanceWallet(next);
      setBinanceMessage('Binance wallet refreshed.');
    } catch {
      setBinanceMessage('Wallet refresh failed.');
    }
  };

  // Close-all confirmation uses the site's own dialog, worded for the market being closed.
  const [closeAllPending, setCloseAllPending] = useState<ExecutionVenueMode | null>(null);
  const closeAllLabel = (venue: ExecutionVenueMode) => venue === 'both' ? 'Spot and Futures' : venue === 'spot' ? 'Spot' : 'Futures';
  const closeAllText = (venue: ExecutionVenueMode) => venue === 'spot'
    ? 'Every open Spot position will be sold at market price. This cannot be undone.'
    : venue === 'futures'
      ? 'Every open Futures position will be closed at market price. This cannot be undone.'
      : 'Every open Spot and Futures position will be closed at market price. This cannot be undone.';
  const closeAllVenuePositions = async (venue: ExecutionVenueMode) => {
    if (portalView !== 'admin') return;
    const venueLabel = closeAllLabel(venue);
    setRulesSaveMessage(`Closing all Binance ${venueLabel} positions...`);
    try {
      const response = await api<{ ok: boolean; closedCount: number; failedCount: number; message?: string }>(`/api/binance/${venue}/close-all`, {
        method: 'POST'
      });
      await refreshBinanceWallet();
      window.dispatchEvent(new CustomEvent(livePortfolioRefreshEvent));
      setRulesSaveMessage(`Close all sent. Closed: ${response.closedCount}. Failed: ${response.failedCount}. Strategies re-enabled.`);
    } catch {
      setRulesSaveMessage('Close all failed. Check Binance permissions and server logs.');
    }
  };

  const saveLiveRulesSettings = async () => {
    try {
      const resolvedMaxTrades = openTradeLimitUnlimited ? 999 : Math.max(1, Number(customOpenTradeLimit) || 6);
      const resolvedDailyLoss = Math.max(0, dailyLossUsesCustom ? (Number(customDailyLossLimit) || 0) : 3);
      const effectiveRuleToggles: LiveRulesPayload['ruleToggles'] = {
        tradingVenue: true,
        allowedDirection: venueMode !== 'spot',
        executionSource: false,
        openTradeLimit: !openTradeLimitUnlimited,
        minRiskReward: false,
        cashReserve: false,
        riskPerTrade: false,
        dailyLoss: true
      };
      const response = await api<{ ok: boolean; rules: LiveRulesPayload; profiles: Record<'spot' | 'futures', LiveProfilePayload> }>('/api/live-rules', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          venueMode,
          market: settingsMarket,
          executionMode: liveExecutionMode,
          killSwitch: false,
          ruleToggles: effectiveRuleToggles,
          liveActivationConfirmed: portalView === 'admin' && liveExecutionMode === 'live',
          riskPerTrade: Number(riskPerTrade),
          maxTrades: resolvedMaxTrades,
          dailyLoss: resolvedDailyLoss,
          reserveRatio: Number(reserveRatio),
          executionSource: 'top-4',
          allocationMethod: 'equal',
          minRiskReward,
          customRiskReward,
          allowedDirection: venueMode === 'spot' ? 'long-only' : allowedDirection,
          strategyScope: liveStrategyScope,
          strategyId: liveStrategyId,
          coinScope: liveCoinScope,
          coin: liveCoin,
          futuresLeverage: Number(futuresLeverage),
          futuresMarginMode,
          breakEvenEnabled,
          breakEvenTriggerPct: Number(breakEvenTriggerPct),
          trailingStopEnabled,
          trailingGapPct: Number(trailingGapPct),
          portfolioFloorEnabled,
          portfolioFloorTriggerPct: Number(portfolioFloorTriggerPct),
          portfolioFloorLockPct: Number(portfolioFloorLockPct)
        })
      });
      localStorage.setItem('autoTrade.capital', String(liveCapitalValue));
      localStorage.setItem('autoTrade.riskPerTrade', riskPerTrade);
      localStorage.setItem('autoTrade.maxTrades', String(resolvedMaxTrades));
      localStorage.setItem('autoTrade.dailyLoss', String(resolvedDailyLoss));
      localStorage.setItem('autoTrade.reserveRatio', reserveRatio);
      localStorage.setItem('autoTrade.futuresLeverage', futuresLeverage);
      localStorage.setItem('autoTrade.futuresMarginMode', futuresMarginMode);
      localStorage.setItem('autoTrade.breakEvenEnabled', String(breakEvenEnabled));
      localStorage.setItem('autoTrade.breakEvenTriggerPct', breakEvenTriggerPct);
      localStorage.setItem('autoTrade.trailingStopEnabled', String(trailingStopEnabled));
      localStorage.setItem('autoTrade.trailingGapPct', trailingGapPct);
      localStorage.setItem('autoTrade.portfolioFloorEnabled', String(portfolioFloorEnabled));
      localStorage.setItem('autoTrade.portfolioFloorTriggerPct', portfolioFloorTriggerPct);
      localStorage.setItem('autoTrade.portfolioFloorLockPct', portfolioFloorLockPct);
      localStorage.setItem('autoTrade.breakEvenEnabled', String(response.profiles[settingsMarket].breakEvenEnabled));
      localStorage.setItem('autoTrade.breakEvenTriggerPct', String(response.profiles[settingsMarket].breakEvenTriggerPct));
      localStorage.setItem('autoTrade.trailingStopEnabled', String(response.profiles[settingsMarket].trailingStopEnabled));
      localStorage.setItem('autoTrade.trailingGapPct', String(response.profiles[settingsMarket].trailingGapPct));
      localStorage.setItem('autoTrade.portfolioFloorEnabled', String(response.profiles[settingsMarket].portfolioFloorEnabled));
      localStorage.setItem('autoTrade.portfolioFloorTriggerPct', String(response.profiles[settingsMarket].portfolioFloorTriggerPct));
      localStorage.setItem('autoTrade.portfolioFloorLockPct', String(response.profiles[settingsMarket].portfolioFloorLockPct));
      setLiveProfiles(response.profiles);
      localStorage.setItem('autoTrade.liveExecutionMode', response.rules.executionMode);
      setLiveRuleToggles({ ...defaultLiveRuleToggles, ...(response.rules.ruleToggles ?? {}) });
      setMaxTrades(String(response.profiles[settingsMarket].maxTrades));
      setDailyLoss(String(response.profiles[settingsMarket].dailyLoss));
      setBreakEvenEnabled(response.profiles[settingsMarket].breakEvenEnabled);
      setBreakEvenTriggerPct(String(response.profiles[settingsMarket].breakEvenTriggerPct));
      setTrailingStopEnabled(response.profiles[settingsMarket].trailingStopEnabled);
      setTrailingGapPct(String(response.profiles[settingsMarket].trailingGapPct));
      setPortfolioFloorEnabled(response.profiles[settingsMarket].portfolioFloorEnabled);
      setPortfolioFloorTriggerPct(String(response.profiles[settingsMarket].portfolioFloorTriggerPct));
      setPortfolioFloorLockPct(String(response.profiles[settingsMarket].portfolioFloorLockPct));
      localStorage.setItem('autoTrade.executionSource', 'top-4');
      localStorage.setItem('autoTrade.allocationMethod', 'equal');
      localStorage.setItem('autoTrade.minRiskReward', minRiskReward);
      localStorage.setItem('autoTrade.customRiskReward', customRiskReward);
      localStorage.setItem('autoTrade.allowedDirection', venueMode === 'spot' ? 'long-only' : allowedDirection);
      localStorage.setItem('autoTrade.venueMode', venueMode);
      setRulesSaveMessage(`Settings auto-saved. Execution mode: ${response.rules.executionMode.toUpperCase()}.`);
    } catch {
      setRulesSaveMessage('Save failed.');
    }
  };

  const requestExecutionModeChange = (nextMode: 'test' | 'live') => {
    if (portalView !== 'admin') return;
    if (nextMode === 'live') {
      setLiveModeConfirmOpen(true);
      return;
    }
    setLiveExecutionMode('test');
  };

  useEffect(() => {
    if (autoMode !== 'live') {
      setLivePortfolioSummary(null);
      setLivePortfolioData(null);
      setLivePortfolioLoading(false);
      return;
    }
    const params = new URLSearchParams({
      range: 'all',
      status: portfolioTradesStatusFilter,
      side: portfolioTradesSideFilter,
      market: portfolioTradesMarketFilter,
      timeframe: portfolioTradesTimeframeFilter,
      mode: portfolioTradesExecutionProfileFilter,
      acceptedKind: 'all',
      rejectedKind: portfolioRejectedKind,
      acceptedQuery: portfolioTradeQuery,
      rejectedQuery: portfolioRejectedTradeQuery
    });
    let cancelled = false;
    let firstLoad = true;
    let ledgerRefreshTimeout = 0;
    const ledgerUrl = `/api/portfolio/live-ledger?${params.toString()}`;
    const fetchLivePortfolioLedger = () => {
      api<LivePortfolioLedgerResponse>(ledgerUrl)
        .then(response => {
          if (!cancelled) {
            setLivePortfolioData(response);
            setLivePortfolioSummary(response);
          }
        })
        .catch(() => {});
    };
    const fetchLivePortfolio = () => {
      if (firstLoad) setLivePortfolioLoading(true);
      api<LivePortfolioLedgerResponse>(ledgerUrl)
        .then(ledgerResponse => {
          if (!cancelled) {
            setLivePortfolioData(ledgerResponse);
            setLivePortfolioSummary(ledgerResponse);
          }
        })
        .catch(() => {
          if (!cancelled && firstLoad) {
            setLivePortfolioSummary(null);
            setLivePortfolioData(null);
          }
        })
        .finally(() => {
          if (!cancelled && firstLoad) {
            setLivePortfolioLoading(false);
            firstLoad = false;
          }
        });
    };
    const scheduleRefresh = () => {
      if (ledgerRefreshTimeout) window.clearTimeout(ledgerRefreshTimeout);
      ledgerRefreshTimeout = window.setTimeout(fetchLivePortfolioLedger, 120);
    };
    fetchLivePortfolio();
    window.addEventListener(livePortfolioRefreshEvent, scheduleRefresh);
    const ledgerRefresh = window.setInterval(fetchLivePortfolioLedger, 5000);
    return () => {
      cancelled = true;
      window.removeEventListener(livePortfolioRefreshEvent, scheduleRefresh);
      if (ledgerRefreshTimeout) window.clearTimeout(ledgerRefreshTimeout);
      window.clearInterval(ledgerRefresh);
    };
  }, [autoMode, portfolioTradeQuery, portfolioRejectedTradeQuery, portfolioRejectedKind, portfolioTradesExecutionProfileFilter, portfolioTradesMarketFilter, portfolioTradesSideFilter,portfolioTradesStatusFilter, portfolioTradesTimeframeFilter, venueMode]);

  const confirmLiveExecutionMode = () => {
    setLiveExecutionMode('live');
    setLiveModeConfirmOpen(false);
  };

  const handleAutoLogin = async () => {
    const username = loginUsername.trim();
    const password = loginPassword;
    if (!username || !password) {
      setAuthMessage('');
      return;
    }
    try {
      const response = await api<{ ok: boolean; user: AuthSessionUser }>('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      setSessionUser(response.user);
      onAuthChange?.(response.user);
      if (rememberLogin) localStorage.setItem(loginStorageKey(loginRole), JSON.stringify({ username }));
      else localStorage.removeItem(loginStorageKey(loginRole));
      setLoginPassword('');
      setAuthMessage('');
      if (response.user.role === 'admin') {
        setAdminName(response.user.name || response.user.username);
        setAdminUsername(response.user.username);
        setAdminEmail(response.user.email);
        setAdminTelegram(response.user.telegram);
        setAdminPhone(response.user.phone);
        setPortalView('admin');
        api<{ ok: boolean; users: AuthSessionUser[] }>('/api/admin/users')
          .then(next => saveAccessRequests(next.users.map(toAccessRequest)))
          .catch(() => undefined);
      } else {
        setMemberName(response.user.name || response.user.username);
        saveAccessRequests([toAccessRequest(response.user)]);
        setPortalView('user');
      }
      onLoginSuccess?.(response.user);
    } catch (error) {
      setAuthMessage(error instanceof Error ? error.message : 'Login failed.');
    }
  };


  const liveCapitalValue = venueMode === 'both'
    ? binanceWallet.totalValueUsdt + binanceWallet.futuresTotalUsdt
    : venueMode === 'spot'
      ? binanceWallet.totalValueUsdt
      : binanceWallet.futuresTotalUsdt;
  const binanceWalletTotalUsdt = binanceWallet.totalValueUsdt + binanceWallet.futuresTotalUsdt;
  const capitalValue = autoMode === 'live' ? liveCapitalValue : Number(capital) || 0;
  const visibleBinanceBalances = useMemo(
    () => hideSmallBinanceAssets ? binanceWallet.balances.filter(balance => balance.valueUsdt >= 1) : binanceWallet.balances,
    [binanceWallet.balances, hideSmallBinanceAssets]
  );
  const visibleBinanceWalletPanels = useMemo(
    () => ([
      {
        id: 'spot' as const,
        label: 'Spot Total',
        value: binanceWallet.totalValueUsdt
      },
      {
        id: 'futures' as const,
        label: 'Futures Total',
        value: binanceWallet.futuresTotalUsdt
      }
    ]).filter(panel => portfolioWalletVenueFilter === 'all' || panel.id === portfolioWalletVenueFilter),
    [binanceWallet.futuresTotalUsdt, binanceWallet.totalValueUsdt, portfolioWalletVenueFilter]
  );
  const hiddenBinanceBalanceCount = binanceWallet.balances.length - visibleBinanceBalances.length;
  const leverageValue = Math.max(1, Math.min(20, Number(futuresLeverage) || 1));
  const openTradeLimitUnlimited = Number(maxTrades) >= 999;
  const effectiveDailyLossLimit = Math.max(0, Number(dailyLoss) || 0);
  const dailyLossUsesCustom = effectiveDailyLossLimit !== 3;
  const leverageTone = leverageValue <= 5 ? 'low' : leverageValue <= 10 ? 'medium' : leverageValue <= 15 ? 'elevated' : 'high';
  const leverageLabel = leverageTone === 'low' ? 'Low Risk' : leverageTone === 'medium' ? 'Moderate' : leverageTone === 'elevated' ? 'Elevated' : 'High Risk';
  const riskValue = Number(riskPerTrade) || 0;
  const maxTradesValue = Math.max(1, Number(maxTrades) || 1);
  const dailyLossValue = effectiveDailyLossLimit;
  const reserveValue = Math.max(0, Math.min(100, Number(reserveRatio) || 0));
  const deployableCapital = capitalValue * (1 - reserveValue / 100);

  useEffect(() => {
    const autoSaveKey = JSON.stringify({
      venueMode,
      liveExecutionMode,
      liveStrategyScope,
      liveStrategyId,
      liveCoinScope,
      liveCoin,
      riskPerTrade,
      maxTrades,
      customOpenTradeLimit,
      dailyLoss,
      customDailyLossLimit,
      reserveRatio,
      minRiskReward,
      customRiskReward,
      allowedDirection,
      futuresLeverage,
      futuresMarginMode,
      breakEvenEnabled,
      breakEvenTriggerPct,
      trailingStopEnabled,
      trailingGapPct,
      portfolioFloorEnabled,
      portfolioFloorTriggerPct,
      portfolioFloorLockPct
    });
    if (!liveRulesAutoSaveReadyRef.current) {
      liveRulesAutoSaveReadyRef.current = true;
      lastAutoSavedRulesKeyRef.current = autoSaveKey;
      return;
    }
    if (lastAutoSavedRulesKeyRef.current === autoSaveKey) return;
    if (liveRulesAutoSaveTimerRef.current) window.clearTimeout(liveRulesAutoSaveTimerRef.current);
    liveRulesAutoSaveTimerRef.current = window.setTimeout(() => {
      lastAutoSavedRulesKeyRef.current = autoSaveKey;
      void saveLiveRulesSettings();
    }, 450);
    return () => {
      if (liveRulesAutoSaveTimerRef.current) window.clearTimeout(liveRulesAutoSaveTimerRef.current);
    };
  }, [venueMode, liveExecutionMode, riskPerTrade, maxTrades, customOpenTradeLimit, dailyLoss, customDailyLossLimit, reserveRatio, minRiskReward, customRiskReward, allowedDirection, futuresLeverage, futuresMarginMode, breakEvenEnabled, breakEvenTriggerPct, trailingStopEnabled, trailingGapPct, portfolioFloorEnabled, portfolioFloorTriggerPct, portfolioFloorLockPct]);
  const riskBudget = capitalValue * (riskValue / 100);
  const splitFour = deployableCapital / 4;
  const splitTwo = deployableCapital / 2;
  const perTradeCap = deployableCapital / maxTradesValue;
  const allInDrawdown = capitalValue * Math.min(0.18, (riskValue / 100) * 3.4 || 0);
  const splitFourDrawdown = Math.min(riskBudget * 2.1, deployableCapital * 0.12);
  const confidence = Math.min(96, 45 + (lead?.winRate ?? 0) * 0.35 + Math.min(18, (lead?.closed ?? 0) * 0.22));
  const priorityStack = insightRows.slice(0, Math.max(1, Math.min(4, maxTradesValue)));
  const trackedTrades = priorityStack.reduce((sum, row) => sum + row.total, 0);
  const weightedAveragePnl = priorityStack.length ? priorityStack.reduce((sum, row) => sum + row.avgPnl, 0) / priorityStack.length : 0;
  const shadowGrowthPct = Math.max(-18, Math.min(36, weightedAveragePnl * priorityStack.length * 1.4));
  const projectedBalance = capitalValue * (1 + shadowGrowthPct / 100);
  const reserveCash = capitalValue - deployableCapital;
  const losingStreakCut = Math.min(dailyLossValue, Math.max(riskValue * 2, 2));
  const modeSummary = autoMode === 'shadow'
    ? 'Tracks real site trades with simulated capital only so the user can verify auto behavior safely.'
    : 'Prepares the same ranked and risk-bounded plan for future live execution once broker wiring is enabled.';
  const exposurePct = capitalValue > 0 ? (deployableCapital / capitalValue) * 100 : 0;
  const strategyExposureValue = deployableCapital * ((Number(maxStrategyExposure) || 0) / 100);
  const strategyExposurePct = capitalValue > 0 ? (strategyExposureValue / capitalValue) * 100 : 0;
  const longExposurePct = priorityStack.length ? Math.round((priorityStack.filter(item => item.longCount >= item.shortCount).length / priorityStack.length) * 100) : 0;
  const shortExposurePct = Math.max(0, 100 - longExposurePct);
  const healthState = shadowGrowthPct >= 8 ? 'Strong' : shadowGrowthPct >= 0 ? 'Stable' : 'Defensive';
  const healthNote = healthState === 'Strong'
    ? 'Portfolio is compounding with healthy exposure and acceptable risk pressure.'
    : healthState === 'Stable'
      ? 'Portfolio remains controlled, but growth is moderate and should be monitored.'
      : 'Protection rules matter more right now because the portfolio is in a defensive state.';
  const strategyContribution = priorityStack.map((item, index) => {
    const allocationShare = index === 0 ? 0.4 : index === 1 ? 0.28 : index === 2 ? 0.2 : 0.12;
    return {
      ...item,
      capital: deployableCapital * allocationShare,
      contribution: shadowGrowthPct * allocationShare
    };
  });
  const portfolioSignals = signals;
  const emptyReplay = useMemo<ReplayResult>(() => ({
    tradeRows: [] as ReplayTradeRow[],
    closedPnl: 0,
    openPnl: 0,
    netPnl: 0,
    currentCapital: 0,
    changePct: 0,
    openCount: 0,
    closedCount: 0,
    rejectedCount: 0,
    rejectedTradeRows: [] as RejectedTradeRow[],
    strategyContribution: [] as Array<{ id: string; name: string; capital: number; contribution: number }>,
    rejectedReasons: {
      executionSource: 0,
      directionFilter: 0,
      duplicateSymbol: 0,
      maxTrades: 0,
      dailyLossLimit: 0,
      riskReward: 0,
      riskPerTrade: 0
    },
    startingCapital: 0
  }), []);
  const liveReplay = useMemo(() => !workspaceActive || autoMode === 'live' ? emptyReplay : simulatePortfolioReplay(portfolioSignals, tickers, futuresTickers, baseShadowProfile, venueMode), [workspaceActive, autoMode, baseShadowProfile, emptyReplay, futuresTickers, portfolioSignals, tickers, venueMode]);
  const portfolioTradeRows = liveReplay.tradeRows;
  const portfolioClosedPnl = liveReplay.closedPnl;
  const portfolioOpenPnl = liveReplay.openPnl;
  const portfolioNetPnl = liveReplay.netPnl;
  const portfolioCurrentCapital = liveReplay.currentCapital;
  const portfolioChangePct = liveReplay.changePct;
  const portfolioOpenCount = liveReplay.openCount;
  const portfolioClosedCount = liveReplay.closedCount;
  const portfolioRejectedCount = liveReplay.rejectedCount;
  const portfolioRejectedTradeRows = liveReplay.rejectedTradeRows;
  const shadowProfiles = useMemo(() => {
    if (autoMode !== 'shadow') return [] as Array<{
      id: string;
      name: string;
      summary: string;
      rules: ShadowRuleProfile;
      tradeRows: ReplayTradeRow[];
      closedPnl: number;
      openPnl: number;
      netPnl: number;
      currentCapital: number;
      changePct: number;
      openCount: number;
      closedCount: number;
      rejectedCount: number;
      rejectedTradeRows: RejectedTradeRow[];
      rejectedReasons: ReplayResult['rejectedReasons'];
      startingCapital: number;
    }>;
    const profileDefs = [
      {
        id: 'shadowA',
        name: 'Shadow A',
        summary: 'Profile A result for the selected shadow rules and time range.'
      },
      {
        id: 'shadowB',
        name: 'Shadow B',
        summary: 'Profile B result for the selected shadow rules and time range.'
      },
      {
        id: 'shadowC',
        name: 'Shadow C',
        summary: 'Profile C result for the selected shadow rules and time range.'
      },
      {
        id: 'shadowD',
        name: 'Shadow D',
        summary: 'Profile D result for the selected shadow rules and time range.'
      }
    ];
    return profileDefs.map(profile => {
      const rules = { ...(shadowRuleProfiles[profile.id] ?? baseShadowProfile), replayMode: 'live-shadow' as const };
      const replay = simulatePortfolioReplay(portfolioSignals, tickers, futuresTickers, rules, venueMode);
      return {
        ...profile,
        rules,
        ...replay
      };
    });
  }, [autoMode, baseShadowProfile, portfolioSignals, shadowRuleProfiles, tickers]);
  const selectedShadowProfile = shadowProfiles.find(profile => profile.id === selectedShadowProfileId) ?? shadowProfiles[0];
  const activePortfolioTradeRows = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.tradeRows : portfolioTradeRows;
  const activePortfolioClosedPnl = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.closedPnl : portfolioClosedPnl;
  const activePortfolioOpenPnl = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.openPnl : portfolioOpenPnl;
  const activePortfolioNetPnl = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.netPnl : portfolioNetPnl;
  const activePortfolioCurrentCapital = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.currentCapital : portfolioCurrentCapital;
  const activePortfolioChangePct = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.changePct : portfolioChangePct;
  const activePortfolioOpenCount = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.openCount : portfolioOpenCount;
  const activePortfolioClosedCount = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.closedCount : portfolioClosedCount;
  const activePortfolioRejectedCount = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.rejectedCount : portfolioRejectedCount;
  const activePortfolioRejectedReasons = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.rejectedReasons : liveReplay.rejectedReasons;
  const activeRejectedTradeRows = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.rejectedTradeRows : portfolioRejectedTradeRows;
  const activeStartingCapital = autoMode === 'shadow' && selectedShadowProfile ? selectedShadowProfile.startingCapital : capitalValue;
  // All-time: from the first bot trade to now (no time filter in the UI).
  const portfolioTradesRangeStart = 0;
  const portfolioTradesRangeEnd = Number.MAX_SAFE_INTEGER;
  const filteredPortfolioTradeRows = activePortfolioTradeRows.filter(row => {
    const stamp = signalTimestamp(row);
    const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
    const statusMatch = portfolioTradesStatusFilter === 'all'
      || (portfolioTradesStatusFilter === 'open' && row.isCurrentlyOpen)
      || (portfolioTradesStatusFilter === 'closed' && !row.isCurrentlyOpen)
      || (portfolioTradesStatusFilter === 'win' && row.status === 'WIN')
      || (portfolioTradesStatusFilter === 'loss' && row.status === 'LOSS');
    const sideMatch = portfolioTradesSideFilter === 'all'
      || (portfolioTradesSideFilter === 'long' && row.side === 'LONG')
      || (portfolioTradesSideFilter === 'short' && row.side === 'SHORT');
    return inRange && (venueMode === 'both' || row.market === venueMode) && statusMatch && sideMatch;
  });
  const normalizedPortfolioTradeQuery = portfolioTradeQuery.trim().toUpperCase();
  const normalizedPortfolioRejectedTradeQuery = portfolioRejectedTradeQuery.trim().toUpperCase();
  const privateAcceptedRows = useMemo<PortfolioAcceptedRow[]>(() => {
    if (autoMode === 'live') return [];
    if (autoMode === 'shadow') {
        return filteredPortfolioTradeRows.map(row => ({
          id: row.id,
          symbol: row.symbol,
          strategyName: row.strategyName,
          status: row.status,
          executionStatus: row.executionStatus,
          side: row.side,
          market: row.market,
        venueLabel: row.market === 'futures' ? `Futures x${Math.max(1, leverageValue)}` : 'Spot',
        exitMode: row.exitMode,
        timeframe: row.timeframe,
        openedAt: row.openedAt,
        closedAt: row.closedAt,
        entry: row.entry,
        marketPrice: row.marketPrice,
        liquidationPrice: row.liquidationPrice,
        expectedProfitPct: row.expectedProfitPct,
        riskPct: row.riskPct,
        pnl: row.pnl,
        pnlUsdt: row.pnlUsdt,
        roiPct: row.roiPct,
        pnlLabel: `${row.pnl >= 0 ? '+' : ''}${row.pnl.toFixed(2)}%`
      }));
    }
    return signals
      .filter(signal => {
        const stamp = signalTimestamp(signal);
        const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
        const accepted = acceptedBrokerStatuses.has(signal.executionStatus ?? 'pending');
        const marketMatch = venueMode === 'both' || signal.market === venueMode;
        const statusMatch = portfolioTradesStatusFilter === 'all'
          || (portfolioTradesStatusFilter === 'open' && signal.status === 'OPEN')
          || (portfolioTradesStatusFilter === 'closed' && signal.status !== 'OPEN')
          || (portfolioTradesStatusFilter === 'win' && signal.status === 'WIN')
          || (portfolioTradesStatusFilter === 'loss' && signal.status === 'LOSS');
        const sideMatch = portfolioTradesSideFilter === 'all'
          || (portfolioTradesSideFilter === 'long' && signal.side === 'LONG')
          || (portfolioTradesSideFilter === 'short' && signal.side === 'SHORT');
        return inRange && accepted && marketMatch && statusMatch && sideMatch;
      })
      .map(signal => {
        const marketPrice = signal.market === 'futures' ? futuresTickers.get(signal.symbol)?.price : tickers.get(signal.symbol)?.price;
        const pnl = getSignalPnl(signal, marketPrice);
        return {
          id: signal.id,
          symbol: signal.symbol,
          strategyName: signal.strategyName,
          status: signal.status,
          executionStatus: signal.executionStatus,
          side: signal.side,
          market: signal.market,
          venueLabel: formatPrivateVenueLabel(signal),
          exitMode: signal.exitMode,
          timeframe: signal.timeframe,
          openedAt: signal.openedAt,
          closedAt: signal.closedAt,
          entry: signal.entry,
          marketPrice,
          expectedProfitPct: signal.expectedProfitPct,
          riskPct: signal.riskPct,
          pnl,
          pnlLabel: `${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}%`
        };
      })
      .sort((a, b) => b.openedAt - a.openedAt);
  }, [autoMode, filteredPortfolioTradeRows, futuresTickers, leverageValue, portfolioTradesRangeEnd, portfolioTradesRangeStart, portfolioTradesSideFilter, portfolioTradesStatusFilter, signals, tickers, venueMode]);
  const privateRejectedRows = useMemo<PortfolioRejectedViewRow[]>(() => {
    if (autoMode === 'live') return [];
    if (autoMode === 'shadow') {
      return activeRejectedTradeRows
        .filter(row => {
          const stamp = signalTimestamp(row);
          const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
          const marketMatch = venueMode === 'both' || row.market === venueMode;
          const sideMatch = portfolioTradesSideFilter === 'all'
            || (portfolioTradesSideFilter === 'long' && row.side === 'LONG')
            || (portfolioTradesSideFilter === 'short' && row.side === 'SHORT');
          const timeframeMatch = portfolioTradesTimeframeFilter === 'all' || row.timeframe === portfolioTradesTimeframeFilter;
          const modeMatch = portfolioTradesExecutionProfileFilter === 'all' || row.exitMode === portfolioTradesExecutionProfileFilter;
          const tradeLabel = formatTradeLabel(row.id).toUpperCase();
            const queryMatches = !normalizedPortfolioRejectedTradeQuery
              || tradeLabel.includes(normalizedPortfolioRejectedTradeQuery)
              || String(row.id).includes(normalizedPortfolioRejectedTradeQuery.replace(/^T-?/, ''));
          return inRange && marketMatch && sideMatch && timeframeMatch && modeMatch && !isHiddenExecutionFailure(row.failedRules) && queryMatches;
        })
        .map(row => ({
          id: row.id,
          symbol: row.symbol,
          status: row.executionStatus ?? 'rejected',
          strategyName: row.strategyName,
          side: row.side,
          market: row.market,
          exitMode: row.exitMode,
          timeframe: row.timeframe,
          venueLabel: row.market === 'futures' ? `Futures x${Math.max(1, leverageValue)}` : 'Spot',
          openedAt: row.openedAt,
          closedAt: row.closedAt,
          entry: row.entry,
          marketPrice: row.market === 'futures' ? futuresTickers.get(row.symbol)?.price : tickers.get(row.symbol)?.price,
          expectedProfitPct: row.expectedProfitPct,
          riskPct: row.riskPct,
          failedRules: row.failedRules
        }));
    }
    return signals
      .filter(signal => {
        const stamp = signalTimestamp(signal);
        const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
        const rejected = signal.executionStatus === 'rejected' || signal.executionStatus === 'blocked' || signal.executionStatus === 'live_failed' || signal.executionStatus === 'test_failed';
        const marketMatch = venueMode === 'both' || signal.market === venueMode;
        const sideMatch = portfolioTradesSideFilter === 'all'
          || (portfolioTradesSideFilter === 'long' && signal.side === 'LONG')
          || (portfolioTradesSideFilter === 'short' && signal.side === 'SHORT');
        const timeframeMatch = portfolioTradesTimeframeFilter === 'all' || signal.timeframe === portfolioTradesTimeframeFilter;
        const modeMatch = portfolioTradesExecutionProfileFilter === 'all' || signal.exitMode === portfolioTradesExecutionProfileFilter;
        const tradeLabel = formatTradeLabel(signal.id).toUpperCase();
        const queryMatches = !normalizedPortfolioRejectedTradeQuery
          || tradeLabel.includes(normalizedPortfolioRejectedTradeQuery)
          || String(signal.id).includes(normalizedPortfolioRejectedTradeQuery.replace(/^T-?/, ''));
        return inRange && rejected && marketMatch && sideMatch && timeframeMatch && modeMatch && !isHiddenExecutionFailure(signal.executionNotes) && queryMatches;
      })
      .map(signal => ({
        id: signal.id,
        symbol: signal.symbol,
        status: signal.executionStatus ?? 'rejected',
        strategyName: signal.strategyName,
        side: signal.side,
        market: signal.market,
        exitMode: signal.exitMode,
        timeframe: signal.timeframe,
        venueLabel: formatPrivateVenueLabel(signal),
        openedAt: signal.openedAt,
        closedAt: signal.closedAt,
        entry: signal.entry,
        marketPrice: signal.market === 'futures' ? futuresTickers.get(signal.symbol)?.price : tickers.get(signal.symbol)?.price,
        expectedProfitPct: signal.expectedProfitPct,
        riskPct: signal.riskPct,
        failedRules: signal.executionNotes?.length ? signal.executionNotes : [signal.executionStatus ?? 'Rejected']
      }))
      .sort((a, b) => b.openedAt - a.openedAt);
  }, [activeRejectedTradeRows, autoMode, futuresTickers, leverageValue, normalizedPortfolioRejectedTradeQuery, portfolioTradesExecutionProfileFilter, portfolioTradesRangeEnd, portfolioTradesRangeStart, portfolioTradesSideFilter, portfolioTradesTimeframeFilter, signals, tickers, venueMode]);
  const portfolioLedgerBaseSignals = useMemo(() => {
    if (autoMode === 'live') return [];
    if (autoMode === 'shadow') {
      return activePortfolioTradeRows.filter(row => {
        const stamp = signalTimestamp(row);
        const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
        const marketMatch = venueMode === 'both' || row.market === venueMode;
        return inRange && marketMatch;
      });
    }
    return signals.filter(signal => {
      const stamp = signalTimestamp(signal);
      const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
      const accepted = acceptedBrokerStatuses.has(signal.executionStatus ?? 'pending');
      const marketMatch = venueMode === 'both' || signal.market === venueMode;
      return inRange && accepted && marketMatch;
    });
  }, [activePortfolioTradeRows, autoMode, portfolioTradesRangeEnd, portfolioTradesRangeStart, signals, venueMode]);
  const portfolioLedgerSignals = useMemo(() => portfolioLedgerBaseSignals.filter(signal => {
    const tradeLabel = formatTradeLabel(signal.id).toUpperCase();
    const queryMatches = !normalizedPortfolioTradeQuery
      || tradeLabel.includes(normalizedPortfolioTradeQuery)
      || String(signal.id).includes(normalizedPortfolioTradeQuery.replace(/^T-?/, ''));
    return statusMatches(signal, portfolioTradesStatusFilter)
      && sideMatches(signal, portfolioTradesSideFilter)
      && (portfolioTradesTimeframeFilter === 'all' || signal.timeframe === portfolioTradesTimeframeFilter)
      && (portfolioTradesExecutionProfileFilter === 'all' || signal.exitMode === portfolioTradesExecutionProfileFilter)
      && queryMatches;
  }), [normalizedPortfolioTradeQuery, portfolioLedgerBaseSignals, portfolioTradesExecutionProfileFilter, portfolioTradesSideFilter, portfolioTradesStatusFilter, portfolioTradesTimeframeFilter]);
  const portfolioLedgerRows = useMemo<SignalTradeRow[]>(() => portfolioLedgerSignals.map(signal => {
    const marketPrice = signal.market === 'futures' ? futuresTickers.get(signal.symbol)?.price : tickers.get(signal.symbol)?.price;
    const pnl = getSignalPnl(signal, marketPrice);
    const allocatedCapital = typeof (signal as Partial<ReplayTradeRow>).allocatedCapital === 'number'
      ? (signal as Partial<ReplayTradeRow>).allocatedCapital
      : undefined;
    const allocationPct = typeof allocatedCapital === 'number' && activeStartingCapital > 0
      ? (allocatedCapital / activeStartingCapital) * 100
      : undefined;
    return {
      ...signal,
      marketPrice,
      label: formatTradeLabel(signal.id),
      pnl,
      pnlLabel: `${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}%`,
      allocationAmount: allocatedCapital,
      allocationPct
    };
  }), [activeStartingCapital, portfolioLedgerSignals, futuresTickers, tickers]);
  const portfolioLedgerBestTrade = useMemo(() => portfolioLedgerRows.reduce<SignalTradeRow | null>((best, row) => !best || row.pnl > best.pnl ? row : best, null), [portfolioLedgerRows]);
  const portfolioLedgerWorstTrade = useMemo(() => portfolioLedgerRows.reduce<SignalTradeRow | null>((worst, row) => !worst || row.pnl < worst.pnl ? row : worst, null), [portfolioLedgerRows]);
  const portfolioLedgerStats = useMemo(() => ({
    winCount: portfolioLedgerRows.filter(row => row.status === 'WIN').length,
    lossCount: portfolioLedgerRows.filter(row => row.status === 'LOSS').length,
    openCount: portfolioLedgerRows.filter(row => row.status === 'OPEN').length,
    longCount: portfolioLedgerRows.filter(row => row.side === 'LONG').length,
    shortCount: portfolioLedgerRows.filter(row => row.side === 'SHORT').length,
    spotCount: portfolioLedgerRows.filter(row => row.market === 'spot').length,
    futuresCount: portfolioLedgerRows.filter(row => row.market === 'futures').length
  }), [portfolioLedgerRows]);
  const portfolioLedgerPnlCards = useMemo(() => {
    const openPnl = portfolioLedgerRows.filter(row => row.status === 'OPEN').reduce((sum, row) => sum + row.pnl, 0);
    const closedPnl = portfolioLedgerRows.filter(row => row.status !== 'OPEN').reduce((sum, row) => sum + row.pnl, 0);
    return { openPnl, closedPnl, netPnl: openPnl + closedPnl };
  }, [portfolioLedgerRows]);
  const portfolioBrokerStatusCounts = useMemo(() => {
    const source = autoMode === 'shadow'
      ? activePortfolioTradeRows
      : signals.filter(signal => {
        const stamp = signalTimestamp(signal);
        const inRange = stamp >= portfolioTradesRangeStart && stamp <= portfolioTradesRangeEnd;
        const marketMatch = venueMode === 'both' || signal.market === venueMode;
        return inRange && marketMatch;
      });
    return {
      liveAccepted: source.filter(signal => signal.executionStatus === 'live_accepted').length,
      testAccepted: source.filter(signal => signal.executionStatus === 'test_accepted').length,
      failed: source.filter(signal => signal.executionStatus === 'live_failed' || signal.executionStatus === 'test_failed').length
    };
  }, [activePortfolioTradeRows, autoMode, portfolioTradesRangeEnd, portfolioTradesRangeStart, signals, venueMode]);
  const portfolioLedgerFilterCounts = useMemo(
    () => getSignalFilterCounts(portfolioLedgerBaseSignals, portfolioTradesStatusFilter, portfolioTradesSideFilter),
    [portfolioLedgerBaseSignals, portfolioTradesSideFilter, portfolioTradesStatusFilter]
  );
  const activeUserRecord = sessionUser?.role === 'user'
    ? toAccessRequest(sessionUser)
    : accessRequests.find(request => request.status === 'approved' && request.name === memberName);
  const livePortfolioRows = useMemo(() => {
    if (!livePortfolioData) return [];
    return livePortfolioData.accepted.rows.map(row => {
      if (row.status !== 'OPEN') return row;
      const liveTicker = row.market === 'futures' ? futuresTickers.get(row.symbol) : tickers.get(row.symbol);
      const marketPrice = liveTicker?.price ?? row.marketPrice;
      if (!marketPrice) return row;
      const pnl = pnlFromPrice(row, marketPrice);
      const estimatedPnlUsdt = typeof row.allocationAmount === 'number' && Number.isFinite(row.allocationAmount)
        ? Math.abs(row.allocationAmount) * (pnl / 100)
        : row.pnlUsdt ?? null;
      const liveRoiPct = row.market === 'futures' && typeof row.executionLeverage === 'number'
        ? pnl * Math.max(1, row.executionLeverage)
        : pnl;
      return {
        ...row,
        marketPrice,
        pnl,
        pnlUsdt: estimatedPnlUsdt,
        roiPct: liveRoiPct,
        pnlSource: liveTicker ? null : row.pnlSource,
        pnlLabel: estimatedPnlUsdt == null
          ? `${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}%`
          : `${estimatedPnlUsdt >= 0 ? '+' : ''}${estimatedPnlUsdt.toFixed(2)} USDT\n${liveRoiPct >= 0 ? '+' : ''}${liveRoiPct.toFixed(2)}%`
      };
    });
  }, [futuresTickers, livePortfolioData, tickers]);
  const livePortfolioBestTrade = useMemo(() => livePortfolioRows.reduce<SignalTradeRow | null>((best, row) => !best || row.pnl > best.pnl ? row : best, null), [livePortfolioRows]);
  const livePortfolioWorstTrade = useMemo(() => livePortfolioRows.reduce<SignalTradeRow | null>((worst, row) => !worst || row.pnl < worst.pnl ? row : worst, null), [livePortfolioRows]);
  const effectivePortfolioBestTrade = autoMode === 'live' ? livePortfolioBestTrade : portfolioLedgerBestTrade;
  const effectivePortfolioWorstTrade = autoMode === 'live' ? livePortfolioWorstTrade : portfolioLedgerWorstTrade;
  const effectivePortfolioStats = autoMode === 'live' && livePortfolioSummary
      ? {
      winCount: livePortfolioSummary.filterCounts.win,
      lossCount: livePortfolioSummary.filterCounts.loss,
      openCount: livePortfolioSummary.summary.openCount,
      longCount: livePortfolioSummary.summary.longCount,
      shortCount: livePortfolioSummary.summary.shortCount,
      spotCount: livePortfolioSummary.summary.spotCount,
      futuresCount: livePortfolioSummary.summary.futuresCount
    }
    : portfolioLedgerStats;
  const effectivePortfolioPnlCards = useMemo(() => {
    if (autoMode !== 'live' || !livePortfolioData) return portfolioLedgerPnlCards;
    const openPnl = livePortfolioRows.filter(row => row.status === 'OPEN').reduce((sum, row) => sum + row.pnl, 0);
    const closedPnl = livePortfolioRows.filter(row => row.status !== 'OPEN').reduce((sum, row) => sum + row.pnl, 0);
    return { openPnl, closedPnl, netPnl: openPnl + closedPnl };
  }, [autoMode, livePortfolioData, livePortfolioRows, portfolioLedgerPnlCards]);
  const effectivePortfolioFilterCounts = autoMode === 'live' && livePortfolioSummary
    ? livePortfolioSummary.filterCounts
    : portfolioLedgerFilterCounts;
  const effectivePortfolioLedgerRows = autoMode === 'live' && livePortfolioData ? livePortfolioRows : portfolioLedgerRows;
  const portfolioTradeViews = useMemo(() => signalRowsToTradeViews(effectivePortfolioLedgerRows), [effectivePortfolioLedgerRows]);
  const effectivePrivateRejectedRows = autoMode === 'live' && livePortfolioData ? livePortfolioData.rejected.rows : privateRejectedRows;
  const effectiveStartingCapital = autoMode === 'live' && livePortfolioSummary ? livePortfolioSummary.summary.startingBalance : activeStartingCapital;
  const effectiveCurrentCapital = autoMode === 'live' && livePortfolioSummary ? livePortfolioSummary.summary.currentCapital : activePortfolioCurrentCapital;
  const effectiveAcceptedTotal = autoMode === 'live' && livePortfolioData ? livePortfolioData.accepted.total : effectivePortfolioLedgerRows.length;
  const effectiveRejectedTotal = autoMode === 'live' && livePortfolioData ? livePortfolioData.rejected.total : effectivePrivateRejectedRows.length;
  const effectiveGeneratedTotal = autoMode === 'live' && livePortfolioSummary ? livePortfolioSummary.summary.generatedCount : effectiveAcceptedTotal + effectiveRejectedTotal;
  const jumpToAcceptedTrade = (tradeId?: number | null) => {
    if (!tradeId) return;
    setPortfolioTradesStatusFilter('all');
    setPortfolioTradesSideFilter('all');
    setPortfolioTradesMarketFilter('all');
    setPortfolioTradesTimeframeFilter('all');
    setPortfolioTradesExecutionProfileFilter('all');
    setPortfolioTradeQuery('');
    handledFocusedPortfolioTradeIdRef.current = null;
    setFocusedPortfolioTradeId(tradeId);
  };
  const cyclePortfolioStatusFilter = () => {
    setPortfolioTradesStatusFilter(prev => prev === 'all' ? 'win' : prev === 'win' ? 'loss' : 'all');
  };
  const cyclePortfolioSideFilter = () => {
    if (venueMode === 'spot' || allowedDirection === 'long-only') {
      setPortfolioTradesSideFilter(prev => prev === 'long' ? 'all' : 'long');
      return;
    }
    if (allowedDirection === 'short-only') {
      setPortfolioTradesSideFilter(prev => prev === 'short' ? 'all' : 'short');
      return;
    }
    setPortfolioTradesSideFilter(prev => prev === 'all' ? 'long' : prev === 'long' ? 'short' : 'all');
  };
  const cyclePortfolioMarketFilter = () => {
    setPortfolioTradesMarketFilter(prev => prev === 'all' ? 'spot' : prev === 'spot' ? 'futures' : 'all');
  };
  const cyclePortfolioModeFilter = () => {
    setPortfolioTradesExecutionProfileFilter(prev => {
      const options = activeExitModeOptions;
      const index = options.indexOf(prev);
      return options[(index + 1) % options.length] ?? 'all';
    });
  };
  const cyclePortfolioTimeframeFilter = () => {
    setPortfolioTradesTimeframeFilter(prev => {
      const options: ('all' | Timeframe)[] = ['all', ...allTimeframes];
      const index = options.indexOf(prev);
      return options[(index + 1) % options.length] ?? 'all';
    });
  };
  const activeUserTelegramSubscriber = activeUserRecord ? telegramSubscribers.find(item => item.accountId === activeUserRecord.userId) : null;
  const adminTelegramSubscriber = telegramSubscribers.find(item => item.accountId === 'ADMIN');
  const activeUserTelegramMeta = getTelegramStatusMeta(activeUserTelegramSubscriber, activeUserRecord?.telegram);
  const adminTelegramMeta = getTelegramStatusMeta(adminTelegramSubscriber, adminTelegram);
  const pendingRequests = accessRequests.filter(request => request.status === 'pending');
  const rejectedRequests = accessRequests.filter(request => request.status === 'rejected');
  const activeUsers = accessRequests.filter(request => request.status === 'approved');
  const pausedUsers = activeUsers.filter(request => !request.enabled);
  const accessDirectory = accessRequests.filter(request => {
    if (userRoleFilter === 'admin' && request.role !== 'admin') return false;
    if (userRoleFilter === 'user' && request.role === 'admin') return false;
    if (accessFilter === 'active') return request.status === 'approved' && request.enabled;
    if (accessFilter === 'pending') return request.status === 'pending';
    if (accessFilter === 'pause') return request.status === 'approved' && !request.enabled;
    return true;
  });
  const updateActiveMember = (patch: Partial<{ name: string; password: string; telegram: string; phone: string }>) => {
    if (!activeUserRecord) return;
    saveAccessRequests(accessRequests.map(request => request.id === activeUserRecord.id ? { ...request, ...patch, username: patch.name ?? request.username } : request));
    if (patch.name) setMemberName(patch.name);
  };
  const openUserAccessEditor = () => {
    setUserDraftUsername(activeUserRecord?.username ?? memberName);
    setUserDraftTelegram(activeUserRecord?.telegram ?? '');
    setUserDraftPhone(activeUserRecord?.phone ?? '');
    setUserCurrentPassword('');
    setUserNewPassword('');
    setUserConfirmPassword('');
    setUserAccessMessage('');
    setUserAccessOpen(true);
  };
  const closeUserAccessEditor = () => {
    setUserAccessOpen(false);
    setUserAccessMessage('');
  };
  const openAdminCredentialsEditor = () => {
    setAdminDraftUsername(adminUsername);
    setAdminDraftEmail(adminEmail);
    setAdminDraftTelegram(adminTelegram);
    setAdminDraftPhone(adminPhone);
    setAdminCurrentPassword('');
    setAdminNewPassword('');
    setAdminConfirmPassword('');
    setAdminCredentialMessage('');
    setAdminCredentialsOpen(true);
  };
  const closeAdminCredentialsEditor = () => {
    setAdminCredentialsOpen(false);
    setAdminCredentialMessage('');
  };
  const passwordPolicyError = (password: string) => {
    if (password.length < 8) return 'Password must be at least 8 characters.';
    if (!/[A-Z]/.test(password)) return 'Password needs one uppercase letter.';
    if (!/[a-z]/.test(password)) return 'Password needs one lowercase letter.';
    if (!/\d/.test(password)) return 'Password needs one number.';
    if (!/[^A-Za-z0-9]/.test(password)) return 'Password needs one special character.';
    return '';
  };
  const saveAdminCredentials = async () => {
    const nextUsername = adminDraftUsername.trim();
    const nextEmail = adminDraftEmail.trim().toLowerCase();
    const nextTelegram = adminDraftTelegram.trim();
    const nextPhone = adminDraftPhone.trim();
    const wantsPasswordChange = adminCurrentPassword || adminNewPassword || adminConfirmPassword;
    if (!nextUsername) {
      setAdminCredentialMessage('Username is required.');
      return;
    }
    if (wantsPasswordChange) {
      const policyError = passwordPolicyError(adminNewPassword);
      if (policyError) {
        setAdminCredentialMessage(policyError);
        return;
      }
      if (adminNewPassword !== adminConfirmPassword) {
        setAdminCredentialMessage('New password confirmation does not match.');
        return;
      }
    }
    try {
      const response = await api<{ ok: boolean; user: AuthSessionUser }>('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: nextUsername,
          email: nextEmail,
          telegram: nextTelegram,
          phone: nextPhone,
          currentPassword: adminCurrentPassword,
          newPassword: adminNewPassword
        })
      });
      setSessionUser(response.user);
      setAdminUsername(response.user.username);
      setAdminName(response.user.name || response.user.username);
      setAdminEmail(response.user.email);
      setAdminTelegram(response.user.telegram);
      setAdminPhone(response.user.phone);
      setAdminCurrentPassword('');
      setAdminNewPassword('');
      setAdminConfirmPassword('');
      setAdminCredentialMessage('Saved.');
      setAdminCredentialsOpen(false);
    } catch (error) {
      setAdminCredentialMessage(error instanceof Error ? error.message : 'Save failed.');
    }
  };
  const saveUserAccess = async () => {
    if (!activeUserRecord) return;
    const nextUsername = userDraftUsername.trim();
    const nextTelegram = userDraftTelegram.trim();
    const nextPhone = userDraftPhone.trim();
    const wantsPasswordChange = userCurrentPassword || userNewPassword || userConfirmPassword;
    if (!nextUsername) {
      setUserAccessMessage('Username is required.');
      return;
    }
    const patch: Partial<typeof activeUserRecord> = { username: nextUsername, name: nextUsername, telegram: nextTelegram, phone: nextPhone };
    if (wantsPasswordChange) {
      const policyError = passwordPolicyError(userNewPassword);
      if (policyError) {
        setUserAccessMessage(policyError);
        return;
      }
      if (userNewPassword !== userConfirmPassword) {
        setUserAccessMessage('New password confirmation does not match.');
        return;
      }
    }
    try {
      const response = await api<{ ok: boolean; user: AuthSessionUser }>('/api/auth/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: nextUsername,
          telegram: nextTelegram,
          phone: nextPhone,
          currentPassword: userCurrentPassword,
          newPassword: userNewPassword
        })
      });
      setSessionUser(response.user);
      const nextRecord = toAccessRequest(response.user);
      saveAccessRequests(accessRequests.map(request => request.id === activeUserRecord.id ? { ...request, ...nextRecord } : request));
      setMemberName(nextUsername);
      setUserAccessOpen(false);
      setUserAccessMessage('Saved.');
    } catch (error) {
      setUserAccessMessage(error instanceof Error ? error.message : 'Save failed.');
    }
  };

  useEffect(() => {
    setSelectedShadowRunIndex(prev => {
      if (shadowRunSnapshots.length === 0) return 0;
      return Math.min(prev, shadowRunSnapshots.length - 1);
    });
  }, [shadowRunSnapshots.length]);

  useEffect(() => {
    if (adminCredentialMessage !== 'Saved.') return;
    const timeout = window.setTimeout(() => setAdminCredentialMessage(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [adminCredentialMessage]);

  useEffect(() => {
    if (userAccessMessage !== 'Saved.') return;
    const timeout = window.setTimeout(() => setUserAccessMessage(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [userAccessMessage]);

  useEffect(() => {
    try {
      localStorage.removeItem('autoTrade.adminPassword');
      localStorage.removeItem('autoTrade.binanceApiKey');
      localStorage.removeItem('autoTrade.binanceSecretKey');
      localStorage.removeItem('autoTrade.accessRequests');
      localStorage.removeItem('autoTrade.accessCleanSeed.v1');
    } catch {
      // Ignore storage cleanup issues.
    }
  }, []);

  useEffect(() => {
    api<{ ok: boolean; user: AuthSessionUser | null }>('/api/auth/session')
      .then(response => {
        onAuthChange?.(response.user);
        if (!response.user) return;
        setSessionUser(response.user);
        if (response.user.role === 'admin') {
          setAdminName(response.user.name || response.user.username);
          setAdminUsername(response.user.username);
          setAdminEmail(response.user.email);
          setAdminTelegram(response.user.telegram);
          setAdminPhone(response.user.phone);
          setPortalView('admin');
          api<{ ok: boolean; users: AuthSessionUser[] }>('/api/admin/users')
            .then(next => saveAccessRequests(next.users.map(toAccessRequest)))
            .catch(() => undefined);
        } else {
          setMemberName(response.user.name || response.user.username);
          saveAccessRequests([toAccessRequest(response.user)]);
          setPortalView('user');
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (portalView !== 'user' && portalView !== 'admin') return;
    api<BinanceConnection>('/api/binance/connection')
      .then(next => setBinanceConnection(normalizeBinanceConnection(next)))
      .catch(() => {
        setBinanceConnection(normalizeBinanceConnection());
      });
  }, [portalView]);

  useEffect(() => {
    if (portalView !== 'user' && portalView !== 'admin') return;
    api<BinanceWalletSummary>('/api/binance/wallet')
      .then(setBinanceWallet)
      .catch(() => setBinanceWallet({ ok: false, connected: false, updatedAt: null, assetCount: 0, totalValueUsdt: 0, futuresTotalUsdt: 0, futuresAvailableUsdt: 0, pnl24hUsdt: 0, pnl24hPct: 0, balances: [] }));
  }, [portalView, binanceConnection.saved, binanceConnection.verifiedAt]);

  useEffect(() => {
    if (portalView !== 'user' && portalView !== 'admin') return;
    if (autoMode !== 'live' || portfolioWorkspaceTab !== 'ledger' || !binanceConnection.saved || tradeHistoryTab !== 'futures') return;
    let cancelled = false;
    const load = () => {
      api<BinanceFuturesHistoryResponse>('/api/binance/futures-history')
        .then(response => { if (!cancelled) setBinanceFuturesHistory(response); })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [autoMode, portfolioWorkspaceTab, binanceConnection.saved, portalView, tradeHistoryTab]);
  useEffect(() => {
    if (portalView !== 'user' && portalView !== 'admin') return;
    if (autoMode !== 'live' || portfolioWorkspaceTab !== 'ledger' || !binanceConnection.saved) return;
    let cancelled = false;
    const load = () => {
      api<BinanceSpotHistoryResponse>('/api/binance/spot-history')
        .then(response => { if (!cancelled) setBinanceSpotHistory(response); })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 20000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [portalView, autoMode, portfolioWorkspaceTab, binanceConnection.saved]);

  useEffect(() => {
    if (portalView !== 'user' && portalView !== 'admin') return;
    api<{ ok: boolean; rules: LiveRulesPayload; profiles: Record<'spot' | 'futures', LiveProfilePayload> }>('/api/live-rules')
      .then(({ rules, profiles }) => {
        setVenueMode('spot');
        setLiveExecutionMode(rules.executionMode === 'live' ? 'live' : 'test');
        setLiveRuleToggles({ ...defaultLiveRuleToggles, ...(rules.ruleToggles ?? {}) });
        setLiveStrategyScope(rules.strategyScope === 'single' ? 'single' : 'all');
        setLiveStrategyId(rules.strategyId ?? '');
        setLiveCoinScope(rules.coinScope === 'single' ? 'single' : 'all');
        setLiveCoin(rules.coin || 'BTCUSDT');
        setLiveProfiles(profiles);
      })
      .catch(() => undefined);
  }, [portalView]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(loginStorageKey(loginRole));
      if (!saved) {
        setRememberLogin(false);
        setLoginUsername('');
        setLoginPassword('');
        return;
      }
      const parsed = JSON.parse(saved) as { username?: string; password?: string };
      setRememberLogin(true);
      setLoginUsername(parsed.username ?? '');
      setLoginPassword('');
      if (parsed.password) localStorage.setItem(loginStorageKey(loginRole), JSON.stringify({ username: parsed.username ?? '' }));
    } catch {
      setRememberLogin(false);
      setLoginUsername('');
      setLoginPassword('');
    }
  }, [loginRole]);

  useEffect(() => {
    setLoginPasswordVisible(false);
    setRegisterPasswordVisible(false);
    setResetPasswordVisible(false);
    setAdminCurrentPasswordVisible(false);
    setAdminNewPasswordVisible(false);
    setAdminConfirmPasswordVisible(false);
    setUserCurrentPasswordVisible(false);
    setUserNewPasswordVisible(false);
    setUserConfirmPasswordVisible(false);
  }, [portalView, loginRole, registerOpen, adminCredentialsOpen, passwordResetOpen, userAccessOpen]);

  useEffect(() => {
    if (logoutSignal <= 0) return;
    setSessionUser(null);
    setPortalView('login');
    setLoginPassword('');
    setAuthMessage('');
    setLoginPasswordVisible(false);
    setRegisterPasswordVisible(false);
  }, [logoutSignal]);

  useEffect(() => {
    try {
      localStorage.setItem('autoTrade.portalView', portalView);
      localStorage.setItem('autoTrade.memberName', memberName);
      localStorage.setItem('autoTrade.capital', capital);
      localStorage.setItem('autoTrade.venueMode', venueMode);
      localStorage.setItem('autoTrade.riskPerTrade', riskPerTrade);
      localStorage.setItem('autoTrade.maxTrades', maxTrades);
      localStorage.setItem('autoTrade.dailyLoss', dailyLoss);
      localStorage.setItem('autoTrade.reserveRatio', reserveRatio);
      localStorage.setItem('autoTrade.futuresLeverage', futuresLeverage);
      localStorage.setItem('autoTrade.futuresMarginMode', futuresMarginMode);
      localStorage.setItem('autoTrade.liveExecutionMode', liveExecutionMode);
      localStorage.setItem('autoTrade.executionSource', executionSource);
      localStorage.setItem('autoTrade.allocationMethod', allocationMethod);
      localStorage.setItem('autoTrade.allowedDirection', allowedDirection);
      localStorage.setItem('autoTrade.maxStrategyExposure', maxStrategyExposure);
      localStorage.setItem('autoTrade.maxLossStreak', maxLossStreak);
      localStorage.setItem('autoTrade.drawdownPause', drawdownPause);
      localStorage.setItem('autoTrade.minRiskReward', minRiskReward);
      localStorage.setItem('autoTrade.customRiskReward', customRiskReward);
    } catch {
      // Ignore storage issues and keep the in-memory state working.
    }
  }, [allocationMethod, allowedDirection, autoMode, breakEvenEnabled, breakEvenTriggerPct, capital, customRiskReward, dailyLoss, drawdownPause, executionSource, futuresLeverage, futuresMarginMode, liveExecutionMode, maxLossStreak, maxStrategyExposure, maxTrades, memberName, minRiskReward, portfolioFloorEnabled, portfolioFloorLockPct, portfolioFloorTriggerPct, portalView, reserveRatio, riskPerTrade, trailingGapPct, trailingStopEnabled, venueMode]);

  useEffect(() => {
    if (!rulesSaveMessage) return;
    const timeout = window.setTimeout(() => setRulesSaveMessage(''), 2200);
    return () => window.clearTimeout(timeout);
  }, [rulesSaveMessage]);

  useEffect(() => {
    try {
      localStorage.setItem('autoTrade.hideSmallBinanceAssets', String(hideSmallBinanceAssets));
    } catch {
      // Keep the in-memory toggle working if storage is unavailable.
    }
  }, [hideSmallBinanceAssets]);

  useEffect(() => {
    if (settingsMarket === 'spot' && allowedDirection !== 'long-only') setAllowedDirection('long-only');
  }, [allowedDirection, settingsMarket]);

  useEffect(() => {
    setPortfolioTradesMarketFilter(venueMode === 'both' ? 'all' : venueMode);
    setPortfolioTradesSideFilter(current => {
      if (venueMode === 'spot') return current === 'short' ? 'all' : current;
      if (allowedDirection === 'long-only') return current === 'short' ? 'all' : current;
      if (allowedDirection === 'short-only') return current === 'long' ? 'all' : current;
      return current;
    });
  }, [allowedDirection, venueMode]);

  useEffect(() => {
    if (focusedPortfolioTradeId == null) return;
    const timeout = window.setTimeout(() => {
      setFocusedPortfolioTradeId(current => current === focusedPortfolioTradeId ? null : current);
    }, 15000);
    return () => window.clearTimeout(timeout);
  }, [focusedPortfolioTradeId]);

  useEffect(() => {
    if (focusedPortfolioTradeId == null) return;
    if (handledFocusedPortfolioTradeIdRef.current === focusedPortfolioTradeId) return;
    if (!effectivePortfolioLedgerRows.some(row => row.id === focusedPortfolioTradeId)) return;
    handledFocusedPortfolioTradeIdRef.current = focusedPortfolioTradeId;
    let frameId = 0;
    let attempt = 0;
    const alignPortfolioRow = () => {
      const row = document.getElementById(`portfolio-trade-row-${focusedPortfolioTradeId}`);
      if (!row) {
        if (attempt < 8) {
          attempt += 1;
          frameId = window.requestAnimationFrame(alignPortfolioRow);
        }
        return;
      }
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    acceptedPortfolioSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    frameId = window.requestAnimationFrame(alignPortfolioRow);
    return () => window.cancelAnimationFrame(frameId);
  }, [effectivePortfolioLedgerRows, focusedPortfolioTradeId]);

  useEffect(() => {
    if (!adminControlMessage) return;
    const timeout = window.setTimeout(() => setAdminControlMessage(''), 2600);
    return () => window.clearTimeout(timeout);
  }, [adminControlMessage]);

  useEffect(() => {
    const selectedMarkets: MarketMode[] = strategyMarketScope === 'all'
      ? ['spot', 'futures']
      : [strategyMarketScope];
    const subscribers = [
      {
        accountId: 'ADMIN',
        role: 'admin' as const,
        displayName: adminUsername || adminName || 'Admin',
        telegramUsername: adminTelegram,
        notificationsEnabled: adminTelegramNotificationEnabled,
        enabled: true,
        selectedStrategies: [...selected],
        selectedTimeframes: [...timeframes],
        selectedMarkets,
        acceptedLive: true,
        acceptedShadow: true
      },
      ...accessRequests
        .filter(request => request.status === 'approved')
        .map(request => ({
          accountId: request.userId,
          role: 'user' as const,
          displayName: request.username || request.name,
          telegramUsername: request.telegram,
          notificationsEnabled: request.telegramNotificationsEnabled !== false,
          enabled: request.enabled,
          selectedStrategies: [...userSelectedStrategies],
          selectedTimeframes: [...timeframes],
          selectedMarkets,
          acceptedLive: true,
          acceptedShadow: true
        }))
    ];
    api<{ ok: boolean; subscribers: TelegramSubscriber[] }>('/api/telegram/subscribers/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscribers })
    }).then(response => {
      setTelegramSubscribers(response.subscribers);
    }).catch(() => undefined);
  }, [accessRequests, adminName, adminTelegram, adminTelegramNotificationEnabled, adminUsername, selected, strategyMarketScope, timeframes, userSelectedStrategies]);

  useEffect(() => {
    api<TelegramConfig>('/api/telegram/config')
      .then(response => setTelegramConfig(response))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    api<{ ok: boolean; subscribers: TelegramSubscriber[] }>('/api/telegram/subscribers')
      .then(response => setTelegramSubscribers(response.subscribers))
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!telegramActionMessage) return undefined;
    const timeout = window.setTimeout(() => setTelegramActionMessage(''), 3200);
    return () => window.clearTimeout(timeout);
  }, [telegramActionMessage]);

  const pushTelegramActionMessage = (message: string, level: 'info' | 'success' | 'warning' = 'info') => {
    setTelegramActionLevel(level);
    setTelegramActionMessage(message);
  };

  const togglePublicTelegramChannel = async () => {
    try {
      const response = await api<{ ok: boolean; publicChannelEnabled: boolean; delivery?: { ok: boolean; message: string } }>('/api/telegram/public-channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled: !telegramConfig.publicChannelEnabled })
      });
      setTelegramConfig(prev => ({ ...prev, publicChannelEnabled: response.publicChannelEnabled }));
      setAdminControlMessage(response.publicChannelEnabled
        ? response.delivery?.ok ? 'Public Telegram channel alerts enabled and test delivered.' : `Public alerts enabled, but Telegram test failed: ${response.delivery?.message ?? 'unknown error'}`
        : 'Public Telegram channel alerts disabled.');
    } catch {
      setAdminControlMessage('Public Telegram channel toggle failed.');
    }
  };

  const refreshTelegramSubscribers = async () => {
    const response = await api<{ ok: boolean; subscribers: TelegramSubscriber[] }>('/api/telegram/subscribers/refresh', {
      method: 'POST'
    });
    setTelegramSubscribers(response.subscribers);
    return response.subscribers;
  };

  const runTelegramLinkTest = async (accountId: string, displayName: string, telegramUsername?: string) => {
    setTelegramActionBusyId(accountId);
    try {
      const subscribers = await refreshTelegramSubscribers();
      const subscriber = subscribers.find(item => item.accountId === accountId);
      if (!subscriber?.linked) {
        const target = (telegramUsername || subscriber?.telegramUsername || '').trim();
        pushTelegramActionMessage(target && target !== '-'
          ? `${displayName} is not linked yet. Open the private bot, send one message, then press Link/Test Telegram again.`
          : `${displayName} has no Telegram username saved yet. Add the username first, then open the bot to complete linking.`, 'warning');
        return;
      }
      const response = await api<{ ok: boolean; message: string }>('/api/telegram/test/private', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId })
      });
      pushTelegramActionMessage(response.message, 'success');
    } catch {
      pushTelegramActionMessage(`Telegram test failed for ${displayName}.`, 'warning');
    } finally {
      setTelegramActionBusyId(null);
    }
  };

  const openTelegramBot = (telegramUsername?: string) => {
    const target = (telegramUsername ?? '').trim();
    const effectivePrivateBotUsername = telegramConfig.privateBotUsername || PRIVATE_TELEGRAM_BOT_FALLBACK_USERNAME;
    window.open(`https://t.me/${effectivePrivateBotUsername}`, '_blank', 'noopener,noreferrer');
    pushTelegramActionMessage(
      target && target !== '-'
        ? `Private bot opened. Send one message from ${target}, then return and press Link/Test Telegram.`
        : `Private bot opened. Save the Telegram username first if you want this account to be matched automatically.`,
      'info'
    );
  };

  function getTelegramStatusMeta(subscriber: TelegramSubscriber | null | undefined, telegramUsername?: string) {
    const effectivePrivateBotUsername = telegramConfig.privateBotUsername || PRIVATE_TELEGRAM_BOT_FALLBACK_USERNAME;
    const hasTelegramUsername = Boolean(telegramUsername && telegramUsername.trim() && telegramUsername.trim() !== '-');
    if (subscriber?.linked) {
      return {
        badge: 'Linked',
        badgeClass: 'linked',
        summary: 'Private accepted-trade alerts are armed for this account.',
        helper: 'Link/Test Telegram will send a live private verification message to the linked chat.',
        actionLabel: 'Send Private Test',
        action: 'test' as const
      };
    }
    if (hasTelegramUsername) {
      return {
        badge: 'Awaiting Bot Handshake',
        badgeClass: 'pending',
        summary: 'Username saved. Telegram is still waiting for the first inbound message from this account.',
        helper: `Open @${effectivePrivateBotUsername}, send one message, then run Link/Test Telegram again.`,
        actionLabel: 'Open Bot',
        action: 'open' as const
      };
    }
    return {
      badge: 'Username Missing',
      badgeClass: 'missing',
      summary: 'No Telegram username is stored for this account yet.',
      helper: 'Add the Telegram username in credentials first, then open the bot to finish linking.',
      actionLabel: 'Open Bot',
      action: 'open' as const
    };
  }

  const executionWorkspaceTabs = [
    { id: 'portfolio', label: 'Portfolio', summary: 'Capital, wallet, and ledgers' },
    { id: 'strategies', label: 'Strategies', summary: 'Public broadcast and strategy visibility' },
    { id: 'users', label: 'Users', summary: 'Member access and approvals' },
    { id: 'settings', label: 'Settings', summary: 'Binance, Telegram, and admin access' }
  ] as const;
  const visibleExecutionTabs = portalView === 'admin'
    ? executionWorkspaceTabs
    : executionWorkspaceTabs.filter(tab => tab.id !== 'users');
  const publicStrategies = strategies;
  const allPublicStrategiesActive = publicStrategies.length > 0 && publicStrategies.every(strategy => selected.has(strategy.id));
  const selectExecutionTab = (tabId: 'portfolio' | 'strategies' | 'users' | 'settings') => {
    setAnalysisView(null);
    setAdminWorkspaceTab(tabId);
    setSidebarSectionOpen(prev => ({ ...prev, [tabId]: true }));
    if (portalView === 'user' && tabId === 'settings') setSettingsWorkspaceTab('access');
    if (portalView === 'user' && tabId === 'strategies') setStrategyWorkspaceTab('strategies');
  };
  const adminStrategyMetrics = useMemo(() => {
    const metrics = new Map<string, { total: number; closed: number; wins: number; winRate: number; netPct: number }>();
    for (const strategy of strategies) {
      const own = signals.filter(signal => signal.strategyId === strategy.id);
      const closed = own.filter(signal => signal.status !== 'OPEN').sort((a, b) => a.openedAt - b.openedAt);
      const wins = own.filter(signal => signal.status === 'WIN').length;
      const winRate = closed.length ? Math.round((wins / closed.length) * 100) : 0;
      // Account of 100 USDT: each closed trade compounds by its planned result (WIN = TP %, LOSS = -risk %).
      const balance = closed.reduce((value, signal) => value * (1 + (signal.status === 'WIN' ? signal.expectedProfitPct : -signal.riskPct) / 100), 100);
      metrics.set(strategy.id, { total: own.length, closed: closed.length, wins, winRate, netPct: balance - 100 });
    }
    return metrics;
  }, [signals, strategies]);

  const updateShadowRuleProfile = (profileId: string, patch: Partial<ShadowRuleProfile>) => {
    setShadowRuleProfiles(prev => {
      const currentProfile = prev[profileId] ?? baseShadowProfile;
      const nextProfile = {
        ...currentProfile,
        ...patch,
        liveStartAt: patch.replayMode === 'live-shadow' && currentProfile.replayMode !== 'live-shadow'
          ? Date.now()
          : patch.liveStartAt ?? currentProfile.liveStartAt
      };
      try {
        localStorage.setItem(`autoTrade.shadowProfile.${profileId}`, JSON.stringify(nextProfile));
      } catch {
        // Ignore storage issues in UI-only mode.
      }
      return {
        ...prev,
        [profileId]: nextProfile
      };
    });
  };

  const saveShadowRuleProfile = (profileId: string) => {
    const profile = shadowRuleProfiles[profileId];
    if (!profile) return;
    try {
      localStorage.setItem(`autoTrade.shadowProfile.${profileId}`, JSON.stringify(profile));
    } catch {
      // Ignore storage issues in UI-only mode.
    }
    setEditingShadowProfileId(null);
  };

  const resetShadowRuleProfile = (profileId: string) => {
    const defaultProfile = buildClearedShadowProfile(profileId, baseShadowProfile);
    setShadowRuleProfiles(prev => ({
      ...prev,
      [profileId]: defaultProfile
    }));
    try {
      localStorage.setItem(`autoTrade.shadowProfile.${profileId}`, JSON.stringify(defaultProfile));
    } catch {
      // Ignore storage issues in UI-only mode.
    }
    setEditingShadowProfileId(null);
  };

  const saveAndClearShadowRuleProfile = (profileId: string) => {
    const profile = shadowProfiles.find(item => item.id === profileId);
    if (!profile) return;
    const rules = profile.rules;
    const startTime = rules.liveStartAt;
    const endTime = Date.now();
    const snapshot: ShadowRunSnapshot = {
      id: `${profileId}-${Date.now()}`,
      profileId,
      profileName: profile.name,
      savedAt: Date.now(),
      startTime,
      endTime,
      durationLabel: formatDuration(startTime, endTime),
      startingCapital: profile.startingCapital,
      currentCapital: profile.currentCapital,
      closedPnl: profile.closedPnl,
      openPnl: profile.openPnl,
      netPnl: profile.netPnl,
      changePct: profile.changePct,
      rejectedCount: profile.rejectedCount,
      checkedSignalsCount: profile.tradeRows.length + profile.rejectedTradeRows.length,
      rejectedReasonItems: buildRejectedReasonItems(profile.rules, profile.rejectedReasons)
    };
    setShadowRunSnapshots(prev => {
      const next = [snapshot, ...prev].slice(0, 24);
      try {
        localStorage.setItem('autoTrade.shadowSnapshots', JSON.stringify(next));
      } catch {
        // Ignore storage issues in UI-only mode.
      }
      return next;
    });
    const clearedProfile = buildClearedShadowProfile(profileId, baseShadowProfile);
    setShadowRuleProfiles(prev => ({
      ...prev,
      [profileId]: clearedProfile
    }));
    try {
      localStorage.setItem(`autoTrade.shadowProfile.${profileId}`, JSON.stringify(clearedProfile));
    } catch {
      // Ignore storage issues in UI-only mode.
    }
    setEditingShadowProfileId(null);
  };

  if (portalView === 'login') {
    return <section className="auto-trade-page">
      <div className="auto-auth-shell">
        <div className="auto-auth-marketing">
          <img className="auth-logo-watermark" src={brandLogoSrc} alt="" aria-hidden="true" />
          <div className="auth-market-graph" aria-hidden="true">
            <span></span><span></span><span></span><span></span><span></span>
          </div>
          <div className="product-identity-lockup auth-product-lockup">
            <div>
              <h1>One Platform. All Markets.</h1>
            </div>
          </div>
          <h2>Trade Crypto, US Stocks, and Saudi Stocks with confidence.</h2>
          <div className="auth-value-stack" aria-label="Platform advantages">
            <strong><ShieldAlert size={18} /> Secure & Private</strong>
            <strong><BarChart3 size={18} /> Smart & Reliable</strong>
            <strong><TrendingUp size={18} /> All Markets. One System.</strong>
          </div>
        </div>
        <div className="auto-auth-card">
          <form className="auth-login-form" onSubmit={event => { event.preventDefault(); handleAutoLogin(); }}>
            <div className="auto-auth-head">
              <img src={brandLogoSrc} alt="" aria-hidden="true" />
              <span>Secure trading access</span>
              <h1>Login to Your Account</h1>
            </div>
            <div className="auto-auth-form">
              <label className="auth-input-shell">
                <UserCog size={18} />
                <input value={loginUsername} onChange={event => setLoginUsername(event.target.value)} placeholder="Email/Username" autoComplete="username" />
              </label>
              <div className="password-field auth-input-shell">
                <KeyRound size={18} />
                <input value={loginPassword} onChange={event => setLoginPassword(event.target.value)} placeholder="Password" type={loginPasswordVisible ? 'text' : 'password'} autoComplete="current-password" />
                <button type="button" className="auth-password-eye" onClick={() => setLoginPasswordVisible(value => !value)} aria-label={loginPasswordVisible ? 'Hide password' : 'Show password'}>
                  {loginPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <div className="auth-form-row">
                <label className="remember-login">
                  <input type="checkbox" checked={rememberLogin} onChange={event => setRememberLogin(event.target.checked)} />
                  <span>Remember me</span>
                </label>
                <button type="button" className="inline-link auth-text-link" onClick={() => { setPasswordResetOpen(true); setRegisterOpen(false); }}>Forgot password?</button>
              </div>
              {loginPassword && <small className="password-policy-note">Use 8+ characters with uppercase, lowercase, number, and special character.</small>}
              <div className="auth-action-stack">
                <button type="submit"><LogIn size={18} /> Login</button>
                {loginRole === 'user' && <button type="button" className="auth-trial-button" onClick={() => { setRegisterOpen(true); setPasswordResetOpen(false); }}>
                  Start 14 days free
                </button>}
                {loginRole === 'user' && <div className="auth-secondary-actions">
                  <button type="button" onClick={() => { setRegisterOpen(true); setPasswordResetOpen(false); }}>Request access</button>
                  <a href="https://wa.me/966599204215" target="_blank" rel="noopener noreferrer">Contact admin</a>
                </div>}
              </div>
            </div>
            {authMessage && <p className="auth-message">{authMessage}</p>}
          </form>
        </div>
        {passwordResetOpen && <div className="auth-modal-backdrop" role="presentation" onClick={() => setPasswordResetOpen(false)}>
          <div className="register-panel auth-modal auth-recovery-modal" onClick={event => event.stopPropagation()}>
            <div className="register-panel-head">
              <strong>Recover access</strong>
              <button type="button" className="auth-close-button" onClick={() => setPasswordResetOpen(false)} aria-label="Close recovery dialog">x</button>
            </div>
            <p>Fastest path: contact admin and include your username. No email setup or extra account linking needed.</p>
            <div className="recovery-actions">
              <a href={`https://wa.me/966599204215?text=${encodeURIComponent(`Hi, I need to recover my Auto Trading access. Username: ${loginUsername || 'not sure'}`)}`} target="_blank" rel="noopener noreferrer">
                <Send size={16} /> WhatsApp admin
              </a>
              <button type="button" onClick={() => setPasswordResetOpen(false)}>Back to login</button>
            </div>
          </div>
        </div>}
        {loginRole === 'user' && registerOpen && <div className="auth-modal-backdrop" role="presentation" onClick={() => setRegisterOpen(false)}>
          <form className="register-panel auth-modal" onClick={event => event.stopPropagation()} onSubmit={event => { event.preventDefault(); submitAccessRequest(); }}>
            <div className="register-panel-head">
              <strong>New access request</strong>
              <button type="button" className="auth-close-button" onClick={() => setRegisterOpen(false)} aria-label="Close registration form">x</button>
            </div>
            <input required value={joinUsername} onChange={event => setJoinUsername(event.target.value)} placeholder="Username" autoComplete="username" />
            <div className="password-field">
              <input value={joinPassword} onChange={event => setJoinPassword(event.target.value)} placeholder="Password" type={registerPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
              <button type="button" className="auth-password-eye" onClick={() => setRegisterPasswordVisible(value => !value)} aria-label={registerPasswordVisible ? 'Hide password' : 'Show password'}>
                {registerPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            <small className="password-policy-note">8+ characters, uppercase, lowercase, number, and special character.</small>
            <input value={joinTelegram} onChange={event => setJoinTelegram(event.target.value)} placeholder="Telegram account or link" />
            <input value={joinPhone} onChange={event => setJoinPhone(event.target.value)} placeholder="Phone number" />
            <button type="submit">Submit Request</button>
          </form>
        </div>}
      </div>
    </section>;
  }

  return <section className="auto-trade-page">
    <div className="premium-workspace-grid">
      <aside className="execution-sidebar" aria-label="Spot and futures workspace navigation">
        <div className="execution-sidebar-brand">
          <div>
            <strong>Spot &amp; Futures</strong>
            <span>{portalView === 'admin' ? 'Admin console' : 'Trading workspace'}</span>
          </div>
        </div>
        <div className="execution-sidebar-section">
          <span>Markets</span>
          <button type="button" className="execution-sidebar-main market-context" onClick={() => onMarketHome?.()}>
            <span className="execution-sidebar-copy"><strong>{marketLabel}</strong></span>
          </button>
        </div>
        <div className="execution-sidebar-section">
          <span>Workspace</span>
          <button type="button" className="execution-sidebar-main active">
            <span className="execution-sidebar-icon" aria-hidden="true"><Gauge size={16} /></span>
            <span className="execution-sidebar-copy"><strong>Spot &amp; Futures</strong></span>
          </button>
          <button type="button" className="execution-sidebar-main" onClick={() => onDashboard?.()}>
            <span className="execution-sidebar-icon" aria-hidden="true"><BarChart3 size={16} /></span>
            <span className="execution-sidebar-copy"><strong>Demo Trading</strong></span>
          </button>
        </div>
        <div className="execution-sidebar-section management-section">
          <span>Management</span>
        </div>
        {visibleExecutionTabs.map(tab => <div key={tab.id} className={!analysisView && adminWorkspaceTab === tab.id ? 'execution-sidebar-group active' : 'execution-sidebar-group'}>
          <button
            type="button"
            className="execution-sidebar-main"
            onClick={() => {
              if (adminWorkspaceTab === tab.id && sidebarSectionOpen[tab.id]) {
                setSidebarSectionOpen(prev => ({ ...prev, [tab.id]: false }));
                return;
              }
              selectExecutionTab(tab.id);
            }}
            aria-expanded={sidebarSectionOpen[tab.id]}
          >
            <span className="execution-sidebar-icon" aria-hidden="true">
              {tab.id === 'portfolio' ? <Wallet size={16} /> : tab.id === 'strategies' ? <Target size={16} /> : tab.id === 'users' ? <Users size={16} /> : <KeyRound size={16} />}
            </span>
            <span className="execution-sidebar-copy">
              <strong>{tab.label}</strong>
            </span>
            <span className="execution-sidebar-chevron" aria-hidden="true">
              {sidebarSectionOpen[tab.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </span>
          </button>
          {tab.id === 'portfolio' && sidebarSectionOpen.portfolio && <div className="execution-sidebar-subnav">
            {([
              ['summary', 'Overview'],
              ['rules', 'Auto-Trade Settings'],
              ['ledger', 'Trade History']
            ] as const).map(([id, label]) => <button key={id} type="button" className={!analysisView && adminWorkspaceTab === 'portfolio' && portfolioWorkspaceTab === id ? 'active' : ''} onClick={() => { setAnalysisView(null); setAdminWorkspaceTab('portfolio'); setPortfolioWorkspaceTab(id); }}>
              {label}
            </button>)}
          </div>}
          {tab.id === 'strategies' && sidebarSectionOpen.strategies && <div className="execution-sidebar-subnav">
            {(portalView === 'admin' ? [
              ['strategies', 'Strategies'],
              ['broadcast', 'Signal Channel']
            ] as const : [
              ['strategies', 'Strategies']
            ] as const).map(([id, label]) => <button key={id} type="button" className={!analysisView && adminWorkspaceTab === 'strategies' && strategyWorkspaceTab === id ? 'active' : ''} onClick={() => { setAnalysisView(null); setAdminWorkspaceTab('strategies'); setStrategyWorkspaceTab(id); }}>
              {label}
            </button>)}
          </div>}
          {tab.id === 'settings' && sidebarSectionOpen.settings && <div className="execution-sidebar-subnav">
            {(portalView === 'admin' ? [
              ['binance', 'Binance'],
              ['access', 'Access']
            ] as const : [
              ['access', 'Access']
            ] as const).map(([id, label]) => <button key={id} type="button" className={!analysisView && adminWorkspaceTab === 'settings' && settingsWorkspaceTab === id ? 'active' : ''} onClick={() => { setAnalysisView(null); setAdminWorkspaceTab('settings'); setSettingsWorkspaceTab(id); }}>
              {label}
            </button>)}
          </div>}
        </div>)}
        <div className={analysisView ? 'execution-sidebar-group active' : 'execution-sidebar-group'}>
          <button type="button" className="execution-sidebar-main" onClick={() => setAnalysisView(prev => (prev ? null : 'backtest'))} aria-expanded={analysisView !== null}>
            <span className="execution-sidebar-icon" aria-hidden="true"><Activity size={16} /></span>
            <span className="execution-sidebar-copy"><strong>Analysis</strong></span>
          </button>
          <div className="execution-sidebar-subnav">
            <button type="button" className={analysisView === 'notifications' ? 'active' : ''} onClick={() => setAnalysisView('notifications')}>Notifications</button>
            <button type="button" className={analysisView === 'backtest' ? 'active' : ''} onClick={() => setAnalysisView('backtest')}>Backtest</button>
          </div>
        </div>
        <div className="execution-sidebar-footer">
          <button type="button" className="execution-profile-button" onClick={() => avatarInputRef.current?.click()}>
            <span className="execution-profile-avatar">
              {sidebarAvatar ? <img src={sidebarAvatar} alt="" /> : <UserCog size={18} />}
            </span>
            <span>
              <strong>{activeName}</strong>
              <small>{portalView === 'admin' ? 'Admin' : 'User'}</small>
            </span>
          </button>
          <input ref={avatarInputRef} type="file" accept="image/*" className="execution-avatar-input" onChange={event => updateSidebarAvatar(event.target.files?.[0])} />
          {onLogout && <button type="button" className="execution-sidebar-logout" onClick={onLogout} disabled={logoutBusy}>
            <LogOut size={16} />
            <span>{logoutBusy ? 'Logging out' : 'Logout'}</span>
          </button>}
        </div>
      </aside>

      <main className="execution-workspace-main">
        {analysisView ? <AnalysisPanel view={analysisView} stats={analysisStats} signals={signals} tickers={tickers} futuresTickers={futuresTickers} notifications={analysisNotifications} selected={selected} /> : (<>
      <SidebarAvatarCropper editor={{ avatarInputRef, sidebarAvatar, avatarCropImage, avatarCropZoom, avatarCropOffset, updateSidebarAvatar, closeAvatarCropper, saveCroppedAvatar, startAvatarDrag, moveAvatarDrag, stopAvatarDrag, setAvatarCropZoom, setAvatarCropOffset }} />

      <div className="auto-trade-headbar execution-content-header">
        <div className="execution-content-title">
          <span>Spot &amp; Futures Console</span>
          <h1>{`Ready for today, ${activeName}`}</h1>
        </div>
      </div>

      {portalView === 'user' && adminWorkspaceTab === 'settings' && <section className="admin-split-panel user-access-panel">
        <div className="admin-split-head">
          <div>
            <span>User Access</span>
            <h3>{activeUserRecord?.username ?? memberName}</h3>
          </div>
          <div className="admin-split-actions">
            {userAccessMessage && <small className={userAccessMessage === 'Saved.' ? 'admin-credential-message good' : 'admin-credential-message'}>{userAccessMessage}</small>}
            <button type="button" onClick={userAccessOpen ? closeUserAccessEditor : openUserAccessEditor}>{userAccessOpen ? 'Close Editor' : 'Edit Access'}</button>
          </div>
        </div>
        <div className="admin-split-body">
          <div className="admin-split-section login">
            <span>Login Credentials</span>
            <div><small>User ID</small><b>{activeUserRecord?.userId ?? 'USR-0001'}</b></div>
            <div><small>Username</small><b>{activeUserRecord?.username ?? memberName}</b></div>
            <div><small>Password Status</small><b className="protected-status">Protected</b></div>
          </div>
          <i aria-hidden="true" />
          <div className="admin-split-section recovery">
            <span>Contact Info</span>
            <div><small>Telegram</small><b>{activeUserRecord?.telegram || '-'}</b></div>
            <div><small>Phone</small><b>{activeUserRecord?.phone || '-'}</b></div>
          </div>
        </div>
        {userAccessOpen && <form className="admin-credentials-editor" onSubmit={event => { event.preventDefault(); saveUserAccess(); }}>
          <label className="required-field">
            <span>Username <b>Required</b></span>
            <input required value={userDraftUsername} onChange={event => setUserDraftUsername(event.target.value)} placeholder="Username" />
          </label>
          <label>
            <span>Telegram</span>
            <input value={userDraftTelegram} onChange={event => setUserDraftTelegram(event.target.value)} placeholder="Telegram account" />
          </label>
          <label>
            <span>Phone</span>
            <input value={userDraftPhone} onChange={event => setUserDraftPhone(event.target.value)} placeholder="Phone number" />
          </label>
          <div className="admin-password-editor">
            <span>Change Password</span>
            <label className="password-field">
              <input value={userCurrentPassword} onChange={event => setUserCurrentPassword(event.target.value)} placeholder="Current password" type={userCurrentPasswordVisible ? 'text' : 'password'} autoComplete="current-password" />
              <button type="button" onClick={() => setUserCurrentPasswordVisible(visible => !visible)} aria-label={userCurrentPasswordVisible ? 'Hide current password' : 'Show current password'}>{userCurrentPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </label>
            <label className="password-field">
              <input value={userNewPassword} onChange={event => setUserNewPassword(event.target.value)} placeholder="New password" type={userNewPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
              <button type="button" onClick={() => setUserNewPasswordVisible(visible => !visible)} aria-label={userNewPasswordVisible ? 'Hide new password' : 'Show new password'}>{userNewPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </label>
            <label className="password-field">
              <input value={userConfirmPassword} onChange={event => setUserConfirmPassword(event.target.value)} placeholder="Confirm new password" type={userConfirmPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
              <button type="button" onClick={() => setUserConfirmPasswordVisible(visible => !visible)} aria-label={userConfirmPasswordVisible ? 'Hide password confirmation' : 'Show password confirmation'}>{userConfirmPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
            </label>
            <small>8+ characters, uppercase, lowercase, number, and special character.</small>
          </div>
          <div className="admin-editor-actions">
            <button type="submit">Save Changes</button>
            <button type="button" className="ghost" onClick={closeUserAccessEditor}>Cancel</button>
          </div>
        </form>}
      </section>}

      {portalView === 'user' && adminWorkspaceTab === 'strategies' && <section className="admin-strategy-control user-strategy-control">
        <div className="portfolio-card-head">
          <strong>Strategies</strong>
          <span>{`${[...userSelectedStrategies].length}/${strategies.length} active`}</span>
        </div>
        <div className="admin-strategy-toolbar">
          <div className="admin-strategy-toolbar-row">
            <div className="access-filter-pills">
              {([
                ['spot', 'Spot'],
                ['futures', 'Futures']
              ] as const).map(([value, label]) => <button key={value} className={marketScopeButtonActive(strategyMarketScope, value) ? 'active' : ''} onClick={() => toggleStrategyMarketScope(value)}>
                {label}
              </button>)}
            </div>
            <div className="access-filter-pills">
              <button type="button" className="active">{allTimeframes.filter(timeframe => timeframes.has(timeframe)).join(' / ')}</button>
            </div>
          </div>
          <div className="admin-split-actions">
            <button type="button" onClick={() => toggleAllUserStrategies(true)}>Enable All</button>
            <button type="button" className="ghost" onClick={() => toggleAllUserStrategies(false)}>Disable All</button>
          </div>
        </div>
        <div className="admin-strategy-grid">
          {publicStrategies.map(strategy => {
            const isActive = userSelectedStrategies.has(strategy.id);
            return <button key={strategy.id} type="button" className={isActive ? 'admin-strategy-card active' : 'admin-strategy-card'} onClick={() => toggleUserStrategy(strategy.id)}>
              <div>
                <strong>{strategy.name}</strong>
                <span>{strategyMarketLabel(strategy)} • {strategy.risk === 'high' ? 'High risk' : 'Medium risk'} • {allTimeframes.filter(timeframe => timeframes.has(timeframe)).join(' / ')}</span>
              </div>
              <b>{isActive ? 'ON' : 'OFF'}</b>
            </button>;
          })}
        </div>
      </section>}

      {portalView === 'user' && adminWorkspaceTab === 'settings' && <section className="telegram-delivery-panel">
        <div>
          <span>Telegram Notifications</span>
          <strong>{activeUserRecord?.telegram && activeUserRecord.telegram !== '-' ? activeUserRecord.telegram : 'No Telegram account'}</strong>
          <p className={`telegram-status-pill ${activeUserTelegramMeta.badgeClass}`}>{activeUserTelegramMeta.badge}</p>
          <small>{activeUserTelegramMeta.summary}</small>
          <small>{activeUserTelegramMeta.helper}</small>
          {telegramActionMessage && <small className={`telegram-inline-message ${telegramActionLevel}`}>{telegramActionMessage}</small>}
        </div>
        <div className="telegram-delivery-actions">
          <button type="button" className={activeUserRecord?.telegramNotificationsEnabled !== false ? 'active' : ''} onClick={toggleUserTelegramDelivery}>
            {activeUserRecord?.telegramNotificationsEnabled !== false ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => activeUserRecord && (activeUserTelegramMeta.action === 'test'
              ? runTelegramLinkTest(activeUserRecord.userId, activeUserRecord.username || activeUserRecord.name, activeUserRecord.telegram)
              : openTelegramBot(activeUserRecord.telegram))}
            disabled={!activeUserRecord || telegramActionBusyId === activeUserRecord.userId}
          >
            {telegramActionBusyId === activeUserRecord?.userId ? 'Checking...' : activeUserTelegramMeta.actionLabel}
          </button>
          <button
            type="button"
            onClick={() => activeUserRecord && runTelegramLinkTest(activeUserRecord.userId, activeUserRecord.username || activeUserRecord.name, activeUserRecord.telegram)}
            disabled={!activeUserRecord || telegramActionBusyId === activeUserRecord.userId}
          >
            {telegramActionBusyId === activeUserRecord?.userId ? 'Checking...' : 'Link/Test Telegram'}
          </button>
        </div>
      </section>}

      {adminWorkspaceTab === 'portfolio' && <section className="workspace-panel portfolio-workspace-panel execution-flat-workspace">
        <div className="execution-workspace-title">
          <div>
            <span>Portfolio</span>
            <h2>{portfolioWorkspaceTab === 'summary' ? 'Overview' : portfolioWorkspaceTab === 'rules' ? 'Auto-Trade Settings' : 'Trade History'}</h2>
          </div>
          <span className="nav-badge subtle">{portfolioWorkspaceTab === 'summary' ? 'Members' : portfolioWorkspaceTab === 'rules' ? 'Rules' : 'Ledger'}</span>
        </div>
          {portfolioWorkspaceTab === 'summary' && autoMode === 'shadow' && <section className="portfolio-card">
            <div className="shadow-profile-grid">
              {shadowProfiles.map(profile => <article key={profile.id} className={selectedShadowProfileId === profile.id ? 'shadow-profile-card active' : 'shadow-profile-card'}>
                <div className="shadow-profile-topline">
                  <button type="button" className="shadow-profile-select" onClick={() => {
                    setSelectedShadowProfileId(profile.id);
                    setEditingShadowProfileId(current => current === profile.id ? null : profile.id);
                  }}>
                    <strong>{profile.name}</strong>
                    <small className={profile.netPnl >= 0 ? 'good' : 'bad'}>{`${profile.netPnl >= 0 ? '+' : ''}${profile.netPnl.toFixed(2)}%`}</small>
                  </button>
                  <div className="shadow-profile-actions">
                    <button type="button" className={profile.rules.enabled ? 'shadow-profile-toggle active' : 'shadow-profile-toggle'} onClick={() => updateShadowRuleProfile(profile.id, { enabled: !profile.rules.enabled })}>
                      {profile.rules.enabled ? 'ON' : 'OFF'}
                    </button>
                  </div>
                </div>
                <button type="button" className="shadow-profile-select" onClick={() => {
                  setSelectedShadowProfileId(profile.id);
                  setEditingShadowProfileId(current => current === profile.id ? null : profile.id);
                }}>
                  <div className="shadow-profile-metrics">
                    <span>Starting <b>{`$${fmt(profile.startingCapital)}`}</b></span>
                    <span>Current <b>{`$${fmt(profile.currentCapital)}`}</b></span>
                    <span>Closed trades <b>{profile.closedCount}</b></span>
                  </div>
                  <small>{profile.summary}</small>
                </button>
              </article>)}
            </div>
            <div className="portfolio-card-head">
              <strong>{selectedShadowProfile?.name ?? 'Shadow Portfolio'}</strong>
              <span>Shadow snapshot</span>
            </div>
            <div className="binance-wallet-summary">
              <div>
                <span>Starting Capital</span>
                <strong>{`$${fmt(selectedShadowProfile?.startingCapital || 0)}`}</strong>
                <small>Shadow profile capital remains simulated only.</small>
              </div>
              <div>
                <span>Current Capital</span>
                <strong className={activePortfolioCurrentCapital >= 0 ? 'good' : 'bad'}>{`$${fmt(activePortfolioCurrentCapital || 0)}`}</strong>
                <small>{`${activePortfolioChangePct >= 0 ? '+' : ''}${activePortfolioChangePct.toFixed(2)}% total`}</small>
              </div>
            </div>
            {editingShadowProfileId === selectedShadowProfileId && <>
            <div className="portfolio-card-head">
              <strong>{`${selectedShadowProfile?.name ?? 'Shadow'} Rules`}</strong>
              <span>Shadow Spot / Futures</span>
            </div>
            <div className="venue-switch-panel">
              <div className="venue-switch-head">
                <strong>Trading Venue</strong>
                <span>{venueMode === 'spot' ? 'Shadow Spot' : venueMode === 'futures' ? 'Shadow Futures' : 'Shadow Spot + Futures'}</span>
              </div>
              <div className="venue-switch">
                <button type="button" className={venueMode === 'spot' ? 'active' : ''} onClick={() => setVenueMode('spot')}>Spot</button>
                <button type="button" className={venueMode === 'futures' ? 'active' : ''} onClick={() => setVenueMode('futures')}>Futures</button>
                <button type="button" className={venueMode === 'both' ? 'active' : ''} onClick={() => setVenueMode('both')}>Both</button>
              </div>
            </div>
            {settingsMarket === 'spot' && <div className="portfolio-card-head">
              <strong>Spot Settings</strong>
              <span>Long only, full capital per trade</span>
            </div>}
            {settingsMarket === 'spot' && <div className="shadow-rule-pill-groups">
              <div className="selection-control-card">
                <span className="field-label-inline"><FieldHint label="Direction" hint="Spot can only buy and sell the coin, so only long trades are opened." /><small className="field-priority">Spot</small></span>
                <div className="selection-pill-row">
                  <button className="active" disabled>Long only</button>
                </div>
                <small className="selection-footnote">Spot trades are never short.</small>
              </div>
            </div>}
            {settingsMarket === 'futures' && <div className="portfolio-card-head">
              <strong>Futures Settings</strong>
              <span>Leverage and margin mode</span>
            </div>}
            {settingsMarket === 'futures' && <div className="shadow-rule-pill-groups">
              <div className="selection-control-card">
                <span className="field-label-inline"><FieldHint label="Leverage" hint="Set the futures leverage for this shadow venue." /><small className="field-priority">Futures</small></span>
                <div className={`leverage-meter ${leverageTone}`}>
                  <div className="leverage-meter-topline">
                    <strong>{`${leverageValue}x`}</strong>
                    <span>{leverageLabel}</span>
                  </div>
                  <input type="range" min="1" max="20" step="1" value={leverageValue} onChange={event => setFuturesLeverage(event.target.value)} />
                  <div className="leverage-meter-scale">
                    <small>1x</small>
                    <small>10x</small>
                    <small>20x</small>
                  </div>
                </div>
              </div>
              <div className="selection-control-card">
                <span className="field-label-inline"><FieldHint label="Margin Mode" hint="Choose whether futures margin is isolated per position or shared across positions." /><small className="field-priority">Futures</small></span>
                <div className="selection-pill-row">
                  {([
                    ['isolated', 'Isolated'],
                    ['cross', 'Cross']
                  ] as const).map(([value, label]) => <button key={value} className={futuresMarginMode === value ? 'active' : ''} onClick={() => setFuturesMarginMode(value)}>
                    {value === 'isolated' ? <>{label} <em>Recommended</em></> : label}
                  </button>)}
                </div>
              </div>
            </div>}
            <div className="shadow-rule-pill-groups">
              <div className="selection-control-card">
                <span className="field-label-inline"><FieldHint label="Execution Mode" hint="Test mode submits Binance test orders only. Live mode submits real orders after server-side rule checks." /><small className="field-priority">Safety</small></span>
                <div className="selection-pill-row">
                  {([
                    ['test', 'Test'],
                    ['live', 'Live']
                  ] as const).map(([value, label]) => <button
                    key={value}
                    className={liveExecutionMode === value ? 'active' : ''}
                    onClick={() => setLiveExecutionMode(value)}
                    disabled={portalView !== 'admin'}
                  >
                    {label}
                  </button>)}
                </div>
                <small className="selection-footnote">{portalView === 'admin' ? 'Live orders require an explicit save from the admin.' : 'Only admin can switch between test and live execution.'}</small>
              </div>
            </div>
            <div className="shadow-rule-grid">
              <label>
                <span className="field-label-inline"><FieldHint label="Portfolio Capital" hint="Simulated capital for the selected shadow profile and venue." /><small className="field-priority">Shadow</small></span>
                <div className="selection-pill-row">
                  {['100', '500', '1000'].map(option => <button key={option} className={String(selectedShadowProfile?.rules.capital ?? capital) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { capital: option })}>
                    {option === '100' ? <>{`$${option}`} <em>Recommended</em></> : `$${option}`}
                  </button>)}
                </div>
              </label>
              <label>
                <span className="field-label-inline"><FieldHint label="Risk Per Trade %" hint="The percentage of shadow capital risked on one test trade." /><small className="field-priority">Core</small></span>
                <div className="selection-pill-row">
                  {['0.5', '1', '1.5'].map(option => <button key={option} className={String(selectedShadowProfile?.rules.riskPerTrade ?? riskPerTrade) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { riskPerTrade: option })}>
                    {option === '1' ? <>{option}% <em>Recommended</em></> : `${option}%`}
                  </button>)}
                </div>
              </label>
              <label>
                <span className="field-label-inline"><FieldHint label="Max Open Positions" hint="The maximum number of shadow trades open at one time." /><small className="field-priority">Core</small></span>
                <div className="selection-pill-row">
                  {['2', '4', '6'].map(option => <button key={option} className={String(selectedShadowProfile?.rules.maxTrades ?? maxTrades) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { maxTrades: option })}>
                    {option === '4' ? <>{option} <em>Recommended</em></> : option}
                  </button>)}
                </div>
              </label>
              <label>
                <FieldHint label="Daily Loss Limit %" hint="If total daily loss reaches this percentage, shadow auto stops taking more trades." />
                <div className="selection-pill-row">
                  {['3', '5', '8'].map(option => <button key={option} className={String(selectedShadowProfile?.rules.dailyLoss ?? dailyLoss) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { dailyLoss: option })}>
                    {option === '5' ? <>{option}% <em>Recommended</em></> : `${option}%`}
                  </button>)}
                </div>
              </label>
              <label>
                <FieldHint label="Cash Reserve %" hint="The percentage of shadow capital held back instead of being deployed into test trades." />
                <div className="selection-pill-row">
                  {['0', '10', '25'].map(option => <button key={option} className={String(selectedShadowProfile?.rules.reserveRatio ?? reserveRatio) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { reserveRatio: option })}>
                    {option === '25' ? <>{option}% <em>Recommended</em></> : `${option}%`}
                  </button>)}
                </div>
              </label>
            </div>
            <div className="shadow-rule-pill-groups">
              <div className="selection-control-card">
                <span className="field-label-inline"><FieldHint label="Execution Source" hint="Choose where shadow auto sources trades from." /><small className="field-priority">Core</small></span>
                <div className="selection-pill-row">
                  {(['best-single', 'top-2', 'top-4', 'custom'] as const).map(option => <button key={option} className={String(selectedShadowProfile?.rules.executionSource ?? executionSource) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { executionSource: option })}>
                    {option === 'best-single' ? <>Best Single Strategy <em>Recommended</em></> : option === 'top-2' ? 'Top 2 Strategies' : option === 'top-4' ? 'All Strategies' : 'Custom Strategy Selection'}
                  </button>)}
                </div>
              </div>
              <div className="selection-control-card">
                <span className="field-label-inline"><FieldHint label="Position Sizing" hint="Choose how shadow capital is allocated across accepted trades." /><small className="field-priority">Core</small></span>
                <div className="selection-pill-row">
                  {(['equal', 'risk'] as const).map(option => <button key={option} className={String(selectedShadowProfile?.rules.allocationMethod ?? allocationMethod) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { allocationMethod: option })}>
                    {option === 'equal' ? 'Equal Split' : <>Risk-Based <em>Recommended</em></>}
                  </button>)}
                </div>
              </div>
              <div className="selection-control-card">
                <FieldHint label="Minimum Risk/Reward" hint="Minimum reward threshold required for shadow setups." />
                <div className="selection-pill-row rr-pill-row">
                  {(['1:1', '1:2', '1:3', '1:4', 'custom'] as const).map(option => <button key={option} className={String(selectedShadowProfile?.rules.minRiskReward ?? minRiskReward) === option ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { minRiskReward: option })}>
                    {option === '1:2' ? <>{option} <em>Recommended</em></> : option === 'custom' ? 'Custom RR' : option}
                  </button>)}
                </div>
                {String(selectedShadowProfile?.rules.minRiskReward ?? minRiskReward) === 'custom' && <label className="selection-inline-input">
                  <span>Custom RR</span>
                  <input value={selectedShadowProfile?.rules.customRiskReward ?? customRiskReward} onChange={event => updateShadowRuleProfile(selectedShadowProfileId, { customRiskReward: event.target.value })} />
                </label>}
              </div>
              <div className="selection-control-card">
                <FieldHint label="Allowed Direction" hint="Choose whether shadow auto accepts both sides, long-only trades, or short-only trades." />
                <div className="selection-pill-row rr-pill-row">
                  {(venueMode === 'spot'
                    ? [['long-only', 'Long']] as const
                    : [
                      ['both', 'Both'],
                      ['long-only', 'Long'],
                      ['short-only', 'Short']
                    ] as const).map(([value, label]) => <button key={value} className={String(selectedShadowProfile?.rules.allowedDirection ?? allowedDirection) === value ? 'active' : ''} onClick={() => updateShadowRuleProfile(selectedShadowProfileId, { allowedDirection: value })}>
                    {label}
                  </button>)}
                </div>
                {venueMode === 'spot' && <small className="selection-footnote">Spot uses long-only execution.</small>}
              </div>
            </div>
            <div className="shadow-rule-actions">
              <button type="button" className="secondary" onClick={() => resetShadowRuleProfile(selectedShadowProfileId)}>Clear</button>
              <button type="button" className="secondary" onClick={() => saveAndClearShadowRuleProfile(selectedShadowProfileId)}>Save & Clear</button>
              <button type="button" onClick={() => saveShadowRuleProfile(selectedShadowProfileId)}>Save Settings</button>
            </div>
            </>}
          </section>}
          {portfolioWorkspaceTab === 'rules' && autoMode === 'live' && <section className="portfolio-card live-rules-shell open">
            <div className="live-rules-sheet-head">
              <div>
                <span className="live-rules-eyebrow">Portfolio · Auto-Trade Settings</span>
                <strong>Live Auto Rules</strong>
              </div>
              <div className="live-rules-badge-row">
                <span className="nav-badge subtle">Spot</span>
                <span className={`nav-badge ${liveExecutionMode === 'live' ? 'glow' : 'subtle'}`}>{liveExecutionMode === 'live' ? 'Live' : 'Test'}</span>
                <span className="nav-badge subtle">{openTradeLimitUnlimited ? 'Unlimited' : `${Math.max(1, Number(customOpenTradeLimit) || 6)} max`}</span>
              </div>
            </div>
            <div className="live-rules-sheet">
              <div className="ar-master">
                <div>
                  <b>Auto trading: {liveExecutionMode === 'live' ? 'On' : 'Off'}</b>
                  <small>{liveExecutionMode === 'live' ? 'Sends buy orders to Binance on signals' : 'Signals are recorded only, no orders are sent'}</small>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={liveExecutionMode === 'live'}
                  aria-label="Auto trading"
                  className={`ar-switch ${liveExecutionMode === 'live' ? 'on' : ''}`}
                  disabled={portalView !== 'admin' || (liveExecutionMode !== 'live' && !binanceConnection.connected)}
                  onClick={() => setLiveExecutionMode(liveExecutionMode === 'live' ? 'test' : 'live')}
                >
                  <i />
                </button>
              </div>
              <div className="live-rules-group">
                <div className="live-rules-market-switch">
                  <span>Settings for</span>
                  <div className="th-tabs">
                    <button type="button" className={settingsMarket === 'spot' ? 'on' : ''} onClick={() => setSettingsMarket('spot')}>Spot</button>
                    <button type="button" className={settingsMarket === 'futures' ? 'on' : ''} onClick={() => setSettingsMarket('futures')}>Futures</button>
                  </div>
                </div>
                <h3>Market</h3>
                <div className="live-rules-row">
                  <div className="live-rules-name">Market Type<small>Which markets the system trades</small></div>
                  <div className="live-rules-control">
                    <AutoTradeOptionDropdown<ExecutionVenueMode> label="Market Type" value={venueMode} options={[{ value: 'spot', label: 'Spot' }, { value: 'futures', label: 'Futures' }, { value: 'both', label: 'Spot + Futures' }]} onChange={setVenueMode} />
                  </div>
                  <div className="live-rules-value">{venueMode === 'spot' ? 'Spot' : venueMode === 'futures' ? 'Futures' : 'Spot + Futures'}</div>
                </div>
                <div className="live-rules-row">
                  <div className="live-rules-name">Direction<small>{venueMode === 'spot' ? 'Spot accepts long-only buy orders' : venueMode === 'futures' ? 'Futures accepts long and short orders' : 'Spot long only, futures long and short'}</small></div>
                  <div className="live-rules-control"><span className="live-rules-fixed">{venueMode === 'spot' ? 'Long only' : 'Long & Short'}</span></div>
                  <div className="live-rules-value">{venueMode === 'spot' ? 'Long only' : 'Long & Short'}</div>
                </div>
                {settingsMarket === 'futures' && <div className="live-rules-row">
                  <div className="live-rules-name">Leverage<small>Futures leverage for this venue</small></div>
                  <div className="live-rules-control">
                    <AutoTradeOptionDropdown<string> label="Leverage" value={String(leverageValue)} options={[1, 2, 3, 5, 10, 15, 20].map(value => ({ value: String(value), label: `${value}x` }))} onChange={value => setFuturesLeverage(value)} />
                  </div>
                  <div className="live-rules-value">{`${leverageValue}x`}</div>
                </div>}
                {settingsMarket === 'futures' && <div className="live-rules-row">
                  <div className="live-rules-name">Margin mode<small>Isolated keeps each position's margin separate</small></div>
                  <div className="live-rules-control">
                    <AutoTradeOptionDropdown<'isolated' | 'cross'> label="Margin mode" value={futuresMarginMode} options={[{ value: 'isolated', label: 'Isolated' }, { value: 'cross', label: 'Cross' }]} onChange={setFuturesMarginMode} />
                  </div>
                  <div className="live-rules-value">{futuresMarginMode === 'isolated' ? 'Isolated' : 'Cross'}</div>
                </div>}
              </div>

              <div className="live-rules-group">
                <h3>Strategy and coins</h3>
                <div className="live-rules-row">
                  <div className="live-rules-name">Strategy<small>One strategy or all enabled</small></div>
                  <div className="live-rules-control ar-strategy-control">
                    <AutoTradeOptionDropdown<string>
                      label="Strategy"
                      value={liveStrategyScope === 'single' ? liveStrategyId : 'all'}
                      options={[
                        ...liveStrategyOptions.filter(option => option.value === liveStrategyId),
                        ...liveStrategyOptions.filter(option => option.value !== liveStrategyId),
                        { value: 'all', label: 'All strategies' }
                      ]}
                      onChange={value => {
                        if (value === 'all') { setLiveStrategyScope('all'); return; }
                        setLiveStrategyScope('single');
                        setLiveStrategyId(value);
                      }}
                    />
                  </div>
                  <div className="live-rules-value">{liveStrategyScope === 'single' ? 'One strategy' : 'All enabled'}</div>
                </div>
                <div className="live-rules-row">
                  <div className="live-rules-name">Coins<small>One coin or all coins</small></div>
                  <div className="live-rules-control ar-coin-control">
                    <AutoTradeOptionDropdown<'single' | 'all'>
                      label="Coins"
                      value={liveCoinScope}
                      options={[{ value: 'single', label: 'One coin' }, { value: 'all', label: 'All coins' }]}
                      onChange={setLiveCoinScope}
                    />
                    {liveCoinScope === 'single'
                      ? <BacktestSymbolPicker value={liveCoin} options={[liveCoin, ...liveCoinOptions.filter(symbol => symbol !== liveCoin)]} onChange={setLiveCoin} />
                      : <div className="backtest-coins-field"><span className="backtest-select-label">Coins in this run</span><BacktestCoinsPicker coins={liveUniverse} /></div>}
                  </div>
                  <div className="live-rules-value">{liveCoinScope === 'single' ? liveCoin : 'All coins'}</div>
                </div>
              </div>

              <div className="live-rules-group">
                <h3>Positions</h3>
                <div className="live-rules-row">
                  <div className="live-rules-name">Max open positions<small>Trades open at the same time</small></div>
                  <div className="live-rules-control">
                    <div className="selection-pill-row">
                      <button type="button" className={openTradeLimitUnlimited ? 'active' : ''} onClick={() => setMaxTrades('999')}>Unlimited</button>
                      <button type="button" className={!openTradeLimitUnlimited ? 'active' : ''} onClick={() => setMaxTrades(customOpenTradeLimit || '6')}>Custom</button>
                    </div>
                    <label className="selection-inline-input live-rule-input">
                      <span>Max positions</span>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        disabled={openTradeLimitUnlimited}
                        value={openTradeLimitUnlimited ? '' : customOpenTradeLimit}
                        placeholder={openTradeLimitUnlimited ? 'No limit' : '6'}
                        onChange={event => {
                          const next = event.target.value.replace(/[^\d]/g, '');
                          setCustomOpenTradeLimit(next);
                          setMaxTrades(next || '6');
                        }}
                      />
                    </label>
                  </div>
                  <div className="live-rules-value">{openTradeLimitUnlimited ? 'Unlimited' : Math.max(1, Number(customOpenTradeLimit) || 6)}</div>
                </div>
                <div className="live-rules-row">
                  <div className="live-rules-name">Position sizing<small>Share of capital per trade</small></div>
                  <div className="live-rules-control">
                    <span className="live-rules-fixed">Equal split</span>
                  </div>
                  <div className="live-rules-value">Equal split<small>locked</small></div>
                </div>
              </div>

              <div className="live-rules-group">
                <h3>Risk</h3>
                <div className="live-rules-row">
                  <div className="live-rules-name">Daily loss limit<small>Stop taking trades for the day</small></div>
                  <div className="live-rules-control">
                    <div className="selection-pill-row">
                      <button type="button" className={!dailyLossUsesCustom ? 'active' : ''} onClick={() => setDailyLoss('3')}>3%</button>
                      <button type="button" className={dailyLossUsesCustom ? 'active' : ''} onClick={() => setDailyLoss(customDailyLossLimit || '5')}>Custom</button>
                    </div>
                    <label className="selection-inline-input live-rule-input">
                      <span>Loss limit %</span>
                      <input
                        type="number"
                        min="0"
                        step="0.1"
                        disabled={!dailyLossUsesCustom}
                        value={dailyLossUsesCustom ? customDailyLossLimit : '3'}
                        placeholder={dailyLossUsesCustom ? '5' : '3'}
                        onChange={event => {
                          const next = event.target.value.replace(/[^\d.]/g, '');
                          setCustomDailyLossLimit(next);
                          setDailyLoss(next);
                        }}
                      />
                    </label>
                  </div>
                  <div className="live-rules-value">{dailyLossUsesCustom ? (customDailyLossLimit ? `${customDailyLossLimit}%` : 'Not set') : '3%'}</div>
                </div>
              </div>
              <div className="ar-danger">
                <div>
                  <b>{`Close all ${closeAllLabel(venueMode)} positions`}</b>
                  <small>{closeAllText(venueMode)}</small>
                </div>
                <button type="button" className="danger-action-button" onClick={() => setCloseAllPending(venueMode)} disabled={portalView !== 'admin' || !binanceConnection.connected}>{`Close all ${closeAllLabel(venueMode)}`}</button>
              </div>
            </div>
            {closeAllPending && createPortal(<div className="confirm-overlay" role="dialog" aria-modal="true">
              <div className="theme-modal confirm-modal">
                <header>
                  <div>
                    <span className="eyebrow">Sensitive Action</span>
                    <h3>{`Close all ${closeAllLabel(closeAllPending)} positions?`}</h3>
                  </div>
                  <button type="button" onClick={() => setCloseAllPending(null)}>Close</button>
                </header>
                <p>{closeAllText(closeAllPending)}</p>
                <div className="confirm-modal-actions">
                  <button type="button" className="ghost" onClick={() => setCloseAllPending(null)}>Cancel</button>
                  <button type="button" className="danger" onClick={() => { const venue = closeAllPending; setCloseAllPending(null); void closeAllVenuePositions(venue); }}>{`Close all ${closeAllLabel(closeAllPending)}`}</button>
                </div>
              </div>
            </div>, document.body)}
            <div className="shadow-rule-actions live-rules-actions">
              {rulesSaveMessage && <small className="admin-credential-message good">{rulesSaveMessage}</small>}
            </div>
          </section>}
          {portfolioWorkspaceTab === 'summary' && <section className="portfolio-card workspace-summary-panel">
            <div className="portfolio-card-head">
              <strong>Portfolio Summary</strong>
              <span>{autoMode === 'live'
                ? (livePortfolioData?.source === 'binance' && livePortfolioData.lastSyncAt ? `Binance · synced ${entryTime(livePortfolioData.lastSyncAt)}` : 'Live capital snapshot')
                : selectedShadowProfile?.name ?? 'Shadow snapshot'}</span>
            </div>
            <div className="trade-extremes-row trade-extremes-row-top">
              {autoMode !== 'live' && <button type="button" className="trade-extreme-card">
                <span>Starting Capital</span>
                <strong>{`$${fmt(effectiveStartingCapital || 0)}`}</strong>
                <small>Saved starting capital</small>
              </button>}
              <button type="button" className="trade-extreme-card">
                <span>{autoMode === 'live' ? 'Live Capital' : 'Current Capital'}</span>
                <strong className={effectiveCurrentCapital >= effectiveStartingCapital ? 'good' : 'bad'}>{autoMode === 'live' ? `$${(effectiveCurrentCapital || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$${fmt(effectiveCurrentCapital || 0)}`}</strong>
                <small>{`${activePortfolioChangePct >= 0 ? '+' : ''}${activePortfolioChangePct.toFixed(2)}% total`}</small>
              </button>
            </div>
            {autoMode === 'live' && <div className="trade-extremes-row">
              {visibleBinanceWalletPanels.map(panel => <button type="button" className="trade-extreme-card" key={panel.id}>
                <span>{panel.label}</span>
                <strong>{`$${fmt(panel.value || 0)}`}</strong>
                <small>Binance wallet</small>
              </button>)}
            </div>}
          </section>}
          {portfolioWorkspaceTab === 'summary' && autoMode === 'live' && binanceConnection.saved && <section className="portfolio-card binance-holdings-section">
            <div className="portfolio-card-head">
              <strong>Holdings</strong>
              <div className="binance-holdings-controls">
                <span>{binanceWallet.updatedAt ? `Binance · ${entryTime(binanceWallet.updatedAt)}` : 'Reading Binance'}</span>
                {hideSmallBinanceAssets && hiddenBinanceBalanceCount > 0 && <span className="binance-holdings-hidden">{`${hiddenBinanceBalanceCount} hidden`}</span>}
                <button type="button" className={`binance-holdings-toggle ${hideSmallBinanceAssets ? 'active' : ''}`} onClick={() => setHideSmallBinanceAssets(value => !value)}>Hide assets &lt;1 USD</button>
              </div>
            </div>
            {visibleBinanceBalances.length > 0
              ? <div className="binance-holdings-list">
                <div className="binance-holdings-row head"><span>Asset</span><span>Amount</span><span>Value (USDT)</span><span>24h</span></div>
                {visibleBinanceBalances.map(balance => <div key={balance.asset} className="binance-holdings-row">
                  <strong>{balance.asset}</strong>
                  <span>{fmt(balance.total)}</span>
                  <span>{fmtMoney(balance.valueUsdt)}</span>
                  <span className={balance.change24hPct >= 0 ? 'good' : 'bad'}>{`${balance.change24hPct >= 0 ? '+' : ''}${balance.change24hPct.toFixed(2)}%`}</span>
                </div>)}
              </div>
              : <p className="binance-holdings-empty">{binanceWallet.ok ? 'No assets above 1 USD.' : 'Binance wallet is not readable right now.'}</p>}
          </section>}
          {portfolioWorkspaceTab === 'summary' && autoMode === 'live' && binanceConnection.saved && <section className="portfolio-card binance-holdings-section">
            <div className="portfolio-card-head">
              <strong>Futures Holdings</strong>
              <div className="binance-holdings-controls">
                <span>{binanceWallet.updatedAt ? `Binance · ${entryTime(binanceWallet.updatedAt)}` : 'Reading Binance'}</span>
              </div>
            </div>
            {(binanceWallet.futuresBalances ?? []).length > 0
              ? <div className="binance-holdings-list">
                <div className="binance-holdings-row head"><span>Asset</span><span>Amount</span><span>Value (USDT)</span><span>24h</span></div>
                {(binanceWallet.futuresBalances ?? []).map(balance => <div key={balance.asset} className="binance-holdings-row">
                  <strong>{balance.asset}</strong>
                  <span>{fmt(balance.total)}</span>
                  <span>{fmtMoney(balance.valueUsdt)}</span>
                  <span className={balance.change24hPct >= 0 ? 'good' : 'bad'}>{`${balance.change24hPct >= 0 ? '+' : ''}${balance.change24hPct.toFixed(2)}%`}</span>
                </div>)}
              </div>
              : <p className="binance-holdings-empty">{binanceWallet.ok ? 'No futures margin balance.' : 'Binance wallet is not readable right now.'}</p>}
          </section>}
          {portfolioWorkspaceTab === 'ledger' && autoMode === 'live' && binanceConnection.saved && <div className="th-tabs">
            <button type="button" className={tradeHistoryTab === 'bot-spot' ? 'on' : ''} onClick={() => { setTradeHistoryTab('bot-spot'); setPortfolioTradesMarketFilter('spot'); }}>Bot spot</button>
            <button type="button" className={tradeHistoryTab === 'bot-futures' ? 'on' : ''} onClick={() => { setTradeHistoryTab('bot-futures'); setPortfolioTradesMarketFilter('futures'); }}>Bot futures</button>
            <button type="button" className={tradeHistoryTab === 'binance' ? 'on' : ''} onClick={() => setTradeHistoryTab('binance')}>Binance spot</button>
            <button type="button" className={tradeHistoryTab === 'futures' ? 'on' : ''} onClick={() => setTradeHistoryTab('futures')}>Binance futures</button>
          </div>}
          {portfolioWorkspaceTab === 'ledger' && autoMode === 'live' && binanceConnection.saved && tradeHistoryTab === 'binance' && <section className="portfolio-card binance-spot-history">
            <div className="portfolio-card-head">
              <strong>Binance spot trades</strong>
              <span>{binanceSpotHistory?.syncing ? 'Syncing…' : binanceSpotHistory?.lastSyncAt ? `Synced ${entryTime(binanceSpotHistory.lastSyncAt)}` : 'Not synced yet'}</span>
            </div>
            {binanceSpotHistory?.lastError && <small className="binance-holdings-empty">{binanceSpotHistory.lastError}</small>}
            {binanceSpotHistory && binanceSpotHistory.trades.length > 0
              ? <div className="binance-spot-table">
                <div className="binance-spot-row head"><span>Time</span><span>Pair</span><span>Side</span><span>Qty</span><span>Price</span><span>Total USDT</span><span>Fee</span></div>
                {binanceSpotHistory.trades.map(trade => <div key={trade.key} className="binance-spot-row">
                  <span>{entryTime(trade.time)}</span>
                  <span>{trade.symbol}</span>
                  <span className={trade.side === 'BUY' ? 'good' : 'bad'}>{trade.side}</span>
                  <span>{fmt(trade.qty)}</span>
                  <span>{fmt(trade.price)}</span>
                  <span>{fmtMoney(trade.quoteQty)}</span>
                  <span>{`${fmt(trade.commission)} ${trade.commissionAsset}`}</span>
                </div>)}
              </div>
              : <p className="binance-holdings-empty">No spot trades synced yet.</p>}
          </section>}
          {portfolioWorkspaceTab === 'ledger' && autoMode === 'live' && binanceConnection.saved && tradeHistoryTab === 'futures' && <section className="portfolio-card binance-spot-history">
            <div className="portfolio-card-head">
              <strong>Binance futures trades</strong>
              <span>{binanceFuturesHistory?.syncing ? 'Syncing…' : binanceFuturesHistory?.lastSyncAt ? `Synced ${entryTime(binanceFuturesHistory.lastSyncAt)}` : 'Not synced yet'}</span>
            </div>
            {binanceFuturesHistory?.lastError && <small className="binance-holdings-empty">{binanceFuturesHistory.lastError}</small>}
            {binanceFuturesHistory && binanceFuturesHistory.trades.length > 0
              ? <div className="binance-spot-table">
                <div className="binance-spot-row head"><span>Time</span><span>Pair</span><span>Side</span><span>Qty</span><span>Price</span><span>Total USDT</span><span>Realized PnL</span><span>Fee</span></div>
                {binanceFuturesHistory.trades.map(trade => <div key={trade.key} className="binance-spot-row">
                  <span>{entryTime(trade.time)}</span>
                  <span>{trade.symbol}</span>
                  <span className={trade.side === 'BUY' ? 'good' : 'bad'}>{trade.side}</span>
                  <span>{fmt(trade.qty)}</span>
                  <span>{fmt(trade.price)}</span>
                  <span>{fmtMoney(trade.quoteQty)}</span>
                  <span className={trade.realizedPnl >= 0 ? 'good' : 'bad'}>{fmtMoney(trade.realizedPnl)}</span>
                  <span>{`${fmt(trade.commission)} ${trade.commissionAsset}`}</span>
                </div>)}
              </div>
              : <p className="binance-holdings-empty">No futures trades synced yet.</p>}
          </section>}
          {portfolioWorkspaceTab === 'ledger' && (autoMode !== 'live' || !binanceConnection.saved || tradeHistoryTab === 'bot-spot' || tradeHistoryTab === 'bot-futures') && <section className="portfolio-card portfolio-ledger-section">
            <div className="portfolio-card-head">
              <strong>{autoMode === 'live' ? (tradeHistoryTab === 'bot-futures' ? 'Bot futures trades' : 'Bot spot trades') : 'Trade History'}</strong>
            </div>
            <div className="trade-extremes">
              <div className="trade-extremes-row trade-extremes-row-top">
                <button type="button" className="trade-extreme-card">
                  <span>{autoMode === 'shadow' ? 'Current Shadow Capital' : 'Current Live Capital'}</span>
                  <strong className={effectiveCurrentCapital >= effectiveStartingCapital ? 'good' : 'bad'}>{autoMode === 'live' ? `$${(effectiveCurrentCapital || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `$${fmt(effectiveCurrentCapital || 0)}`}</strong>
                  <small>{`${activePortfolioChangePct >= 0 ? '+' : ''}${activePortfolioChangePct.toFixed(2)}% total`}</small>
                </button>
                <button type="button" className="trade-extreme-card">
                  <span>Best Trade</span>
                  <strong className="good">{effectivePortfolioBestTrade ? `${effectivePortfolioBestTrade.pnl >= 0 ? '+' : ''}${effectivePortfolioBestTrade.pnl.toFixed(2)}%` : 'N/A'}</strong>
                  <small>{effectivePortfolioBestTrade ? `${effectivePortfolioBestTrade.symbol} | ${effectivePortfolioBestTrade.strategyName}` : 'No portfolio trades yet'}</small>
                </button>
                <button type="button" className="trade-extreme-card">
                  <span>Worst Trade</span>
                  <strong className="bad">{effectivePortfolioWorstTrade ? `${effectivePortfolioWorstTrade.pnl >= 0 ? '+' : ''}${effectivePortfolioWorstTrade.pnl.toFixed(2)}%` : 'N/A'}</strong>
                  <small>{effectivePortfolioWorstTrade ? `${effectivePortfolioWorstTrade.symbol} | ${effectivePortfolioWorstTrade.strategyName}` : 'No portfolio trades yet'}</small>
                </button>
                <button type="button" className="trade-extreme-card">
                  <span>Wins / Losses</span>
                  <strong><b className="good">{effectivePortfolioStats.winCount}</b> / <b className="bad">{effectivePortfolioStats.lossCount}</b></strong>
                  <small>{effectivePortfolioStats.openCount} portfolio trades still open</small>
                </button>
              </div>
              <div className="trade-extremes-row trade-extremes-row-bottom">
                <button type="button" className="trade-extreme-card">
                  <span>Open PnL</span>
                  <strong className={effectivePortfolioPnlCards.openPnl >= 0 ? 'good' : 'bad'}>{`${effectivePortfolioPnlCards.openPnl >= 0 ? '+' : ''}${effectivePortfolioPnlCards.openPnl.toFixed(2)}%`}</strong>
                  <small>Aggregate unrealized portfolio performance</small>
                </button>
                <button type="button" className="trade-extreme-card">
                  <span>Closed PnL</span>
                  <strong className={effectivePortfolioPnlCards.closedPnl >= 0 ? 'good' : 'bad'}>{`${effectivePortfolioPnlCards.closedPnl >= 0 ? '+' : ''}${effectivePortfolioPnlCards.closedPnl.toFixed(2)}%`}</strong>
                  <small>{`${activePortfolioClosedCount} closed trades inside this range`}</small>
                </button>
                <button type="button" className="trade-extreme-card">
                  <span>Net PnL</span>
                  <strong className={effectivePortfolioPnlCards.netPnl >= 0 ? 'good' : 'bad'}>{`${effectivePortfolioPnlCards.netPnl >= 0 ? '+' : ''}${effectivePortfolioPnlCards.netPnl.toFixed(2)}%`}</strong>
                  <small>Net portfolio result across open and closed trades</small>
                </button>
                <button type="button" className="trade-extreme-card">
                  <span>Trades</span>
                  <strong>{effectivePortfolioStats.winCount + effectivePortfolioStats.lossCount + effectivePortfolioStats.openCount}</strong>
                  <small>All portfolio trades in this range</small>
                </button>
              </div>
            </div>
            {livePortfolioLoading && autoMode === 'live' && <p className="empty">Loading live portfolio ledger...</p>}
            {!livePortfolioLoading && <BacktestTradesDetail
              trades={portfolioTradeViews}
              total={portfolioTradeViews.length}
              loading={false}
              error=""
              stepMs={1}
              base={effectiveStartingCapital || 100}
              onChart={trade => { const row = effectivePortfolioLedgerRows.find(item => String(item.id) === trade.key); if (row) setChartTrade(row); }}
              onExport={list => downloadTradeCsv(list, 1, effectiveStartingCapital || 100)}
            />}
          </section>}
      </section>}

      {portalView === 'admin' && adminWorkspaceTab === 'strategies' && <section className="premium-panel public-ops-panel open">
        <div className="public-ops-toggle">
          <div>
            <h2>Public Controls</h2>
            <span>{telegramConfig.publicChannelEnabled ? 'Broadcast ON' : 'Broadcast OFF'} | {publicStrategies.length} strategies | {[...selected].length} active</span>
          </div>
          <div className="live-rules-badge-row">
            <span className={`nav-badge ${telegramConfig.publicChannelEnabled ? 'glow' : 'subtle'}`}>Public</span>
          </div>
        </div>
        <div className="public-ops-body">
          {strategyWorkspaceTab === 'strategies' && <section className="public-strategies-card">
            <div className="public-strategies-head">
              <div>
                <span>Strategy Visibility</span>
                <strong>Strategies</strong>
              </div>
              <div className="public-card-actions">
                <button type="button" className={allPublicStrategiesActive ? 'ghost' : ''} onClick={() => toggleAllPublicStrategies(!allPublicStrategiesActive)}>
                  {allPublicStrategiesActive ? 'Disable all' : 'Enable all'}
                </button>
              </div>
            </div>
            <div className="public-strategy-grid strategy-catalog-grid">
              {strategyCatalog.length === 0 && <p className="empty">No strategies yet.</p>}
              {strategyCatalog.map(item => {
                const isActive = item.enabled && selected.has(item.id);
                const metrics = adminStrategyMetrics.get(item.id);
                return <button key={item.id} type="button" disabled={!item.enabled} className={isActive ? 'public-strategy-card active' : item.enabled ? 'public-strategy-card' : 'public-strategy-card locked'} onClick={() => toggleAdminStrategy(item.id)}>
                  <strong>{item.name}</strong>
                  <small>Spot</small>
                  <b>{item.enabled ? (isActive ? 'ON' : 'OFF') : 'LOCKED'}</b>
                </button>;
              })}
            </div>
          </section>}
          {strategyWorkspaceTab === 'broadcast' && <div className="public-ops-bottomline">
            <section className="public-broadcast-card">
              <div className="public-card-copy">
                <span>Signal Channel</span>
                <strong>{telegramConfig.publicChannelChatId || 'No public channel'}</strong>
                <small>{telegramConfig.publicBotUsername ? `Bot: @${telegramConfig.publicBotUsername}` : 'Bot not configured'}</small>
                {adminControlMessage && <small className={adminControlMessage.includes('failed') ? 'telegram-inline-message warning' : 'telegram-inline-message success'}>{adminControlMessage}</small>}
              </div>
              <div className="public-card-actions">
                <button type="button" className={telegramConfig.publicChannelEnabled ? 'active' : ''} onClick={togglePublicTelegramChannel}>
                  {telegramConfig.publicChannelEnabled ? 'ON' : 'OFF'}
                </button>
                <button type="button" className="ghost" onClick={() => window.open(telegramConfig.publicChannelInviteUrl || `https://t.me/${(telegramConfig.publicChannelChatId || '').replace(/^@/, '')}`, '_blank', 'noopener,noreferrer')} disabled={!telegramConfig.publicChannelInviteUrl && !telegramConfig.publicChannelChatId}>
                  Open Channel
                </button>
              </div>
              <SignalChannelTokenForm configured={Boolean(telegramConfig.publicBotConfigured)} onSaved={() => window.location.reload()} />
            </section>
          </div>}
        </div>
      </section>}

      {portalView === 'admin' && (adminWorkspaceTab === 'users' || adminWorkspaceTab === 'settings') && <section className={`premium-panel admin-panel open ${adminWorkspaceTab === 'users' ? 'users-workspace-panel' : 'settings-workspace-panel'}`}>
        <div className="admin-control-toggle">
          <div>
            <h2>Admin Control</h2>
            <span>{binanceConnection.connected ? 'Binance verified' : binanceConnection.saved ? 'Binance saved' : 'Binance disconnected'} | {activeUsers.filter(request => request.enabled).length} active users</span>
          </div>
          <div className="live-rules-badge-row">
            <span className="nav-badge glow">Admin</span>
          </div>
        </div>
        <>
        {adminWorkspaceTab === 'settings' && settingsWorkspaceTab === 'binance' && autoMode === 'live' && <section className="binance-connect-panel admin-binance-panel bx-panel">
          <div className="bx-head">
            <div>
              <span className="bx-eyebrow">Settings · Binance</span>
              <h2>Binance Connection</h2>
              <p>{binanceConnection.connected ? 'Verified with Binance' : binanceConnection.saved ? 'Keys saved, not verified yet' : 'No Binance account connected'}</p>
            </div>
            <span className={`nav-badge ${binanceConnection.connected ? 'glow' : 'subtle'}`}>{binanceConnection.connected ? 'Verified' : binanceConnection.saved ? 'Save Only' : 'Disconnected'}</span>
          </div>
          <div className="bx-layout">
            <aside className="bx-steps">
              <h3>Setup steps</h3>
              <div className={`bx-step ${binanceConnection.saved || binanceConnection.connected ? 'done' : 'now'}`}>
                <span className="bx-num">{binanceConnection.saved || binanceConnection.connected ? '✓' : '1'}</span>
                <div><strong>Create API key</strong><small>In Binance API Management</small></div>
              </div>
              <div className={`bx-step ${binanceEditorOpen ? 'now' : binanceConnection.saved || binanceConnection.connected ? 'done' : ''}`}>
                <span className="bx-num">{!binanceEditorOpen && (binanceConnection.saved || binanceConnection.connected) ? '✓' : '2'}</span>
                <div><strong>Paste keys</strong><small>API key and secret, then save</small></div>
              </div>
              <div className={`bx-step ${binanceConnection.connected ? 'done' : binanceConnection.saved ? 'now' : ''}`}>
                <span className="bx-num">{binanceConnection.connected ? '✓' : '3'}</span>
                <div><strong>Verify</strong><small>Keys are checked with Binance</small></div>
              </div>
            </aside>
            <div className="bx-main">
              {!binanceEditorOpen && <>
                <h3>Current keys</h3>
                <div className="bx-stats">
                  <article><span>Fingerprint</span><strong>{binanceConnection.keyFingerprint ?? '-'}</strong></article>
                  <article><span>Last verified</span><strong>{binanceConnection.verifiedAt ? entryTime(binanceConnection.verifiedAt) : '-'}</strong></article>
                  <article><span>State</span><strong>{binanceConnection.connected ? 'Verified' : binanceConnection.saved ? 'Save Only' : 'No Keys'}</strong></article>
                </div>
                <div className="bx-actions">
                  {binanceConnection.saved && <button type="button" className="ghost" onClick={disconnectBinanceConnection}>Disconnect</button>}
                  <button type="button" onClick={openBinanceEditor}>{binanceConnection.saved ? 'Replace Keys' : 'Connect Binance'}</button>
                </div>
              </>}
              {binanceEditorOpen && <form onSubmit={event => { event.preventDefault(); saveBinanceConnection(); }}>
                <h3>Enter your keys</h3>
                <div className="bx-fields">
                  <label>
                    <span>API Key</span>
                    <div className="password-field">
                      <input value={binanceApiKey} onChange={event => setBinanceApiKey(event.target.value)} placeholder="Binance API key" type={binanceApiVisible ? 'text' : 'password'} autoComplete="off" />
                      <button type="button" onClick={() => setBinanceApiVisible(value => !value)} aria-label={binanceApiVisible ? 'Hide API key' : 'Show API key'}>
                        {binanceApiVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>
                  <label>
                    <span>Secret Key</span>
                    <div className="password-field">
                      <input value={binanceSecretKey} onChange={event => setBinanceSecretKey(event.target.value)} placeholder="Binance secret key" type={binanceSecretVisible ? 'text' : 'password'} autoComplete="off" />
                      <button type="button" onClick={() => setBinanceSecretVisible(value => !value)} aria-label={binanceSecretVisible ? 'Hide secret key' : 'Show secret key'}>
                        {binanceSecretVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </label>
                </div>
                <div className="bx-chips">
                  <span className="bx-chip">Reading</span>
                  <span className="bx-chip">Spot &amp; Margin Trading</span>
                  <span className="bx-chip off">Withdrawals must be off</span>
                </div>
                <div className="bx-actions">
                  <small className="bx-note">Verified = checked with Binance · Save only = stored, not checked</small>
                  <div className="bx-buttons">
                    <button type="button" className="ghost" onClick={() => setBinanceEditorOpen(false)}>Cancel</button>
                    <button type="submit">Save</button>
                  </div>
                </div>
              </form>}
              <small className="bx-note bx-links">
                Create keys from <a href="https://www.binance.com/en/my/settings/api-management" target="_blank" rel="noopener noreferrer">Binance API Management</a>. Enable Reading and Spot &amp; Margin Trading, and keep Withdrawals disabled.
              </small>
              {binanceMessage && <small className="binance-connect-note">{binanceMessage}</small>}
            </div>
          </div>
        </section>}
        {false && <section className="telegram-delivery-panel">
          <div>
            <span>Telegram Notifications</span>
            <strong>{adminTelegram || 'No Telegram account'}</strong>
            <p className={`telegram-status-pill ${adminTelegramMeta.badgeClass}`}>{adminTelegramMeta.badge}</p>
            <small>{adminTelegramMeta.summary}</small>
            <small>{adminTelegramMeta.helper}</small>
            {telegramActionMessage && <small className={`telegram-inline-message ${telegramActionLevel}`}>{telegramActionMessage}</small>}
          </div>
          <div className="telegram-delivery-actions">
            <button type="button" className={adminTelegramNotificationEnabled ? 'active' : ''} onClick={toggleAdminTelegramNotification}>
              {adminTelegramNotificationEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => (adminTelegramMeta.action === 'test'
                ? runTelegramLinkTest('ADMIN', adminUsername || adminName || 'Admin', adminTelegram)
                : openTelegramBot(adminTelegram))}
              disabled={telegramActionBusyId === 'ADMIN'}
            >
              {telegramActionBusyId === 'ADMIN' ? 'Checking...' : adminTelegramMeta.actionLabel}
            </button>
            <button
              type="button"
              onClick={() => runTelegramLinkTest('ADMIN', adminUsername || adminName || 'Admin', adminTelegram)}
              disabled={telegramActionBusyId === 'ADMIN'}
            >
              {telegramActionBusyId === 'ADMIN' ? 'Checking...' : 'Link/Test Telegram'}
            </button>
          </div>
        </section>}
        {adminWorkspaceTab === 'users' && <div className="admin-control-grid">
          <div className="users-board">
            <CreateAccountPanel />
            <section className="users-board-card">
              <header className="users-board-head">
                <div><h2>Accounts</h2><p>Every login on this system: sub-admins and users.</p></div>
                <span className="users-count">{accessRequests.length} total</span>
              </header>
              <div className="users-stats">
                <div><span>Sub-admins</span><b>{accessRequests.filter(request => request.role === 'admin').length}</b></div>
                <div><span>Users</span><b>{accessRequests.filter(request => request.role !== 'admin').length}</b></div>
                <div><span>Active</span><b>{activeUsers.filter(request => request.enabled).length}</b></div>
                <div><span>Pending</span><b>{pendingRequests.length}</b></div>
                <div><span>Paused</span><b>{pausedUsers.length}</b></div>
              </div>
              <div className="users-filters">
                <div className="access-filter-pills">
                  {(['all', 'admin', 'user'] as const).map(filter => <button key={filter} className={userRoleFilter === filter ? 'active' : ''} onClick={() => setUserRoleFilter(filter)}>
                    {filter === 'all' ? 'Everyone' : filter === 'admin' ? 'Sub-admins' : 'Users'}
                  </button>)}
                </div>
                <div className="access-filter-pills">
                  {(['all', 'active', 'pending', 'pause'] as const).map(filter => <button key={filter} className={accessFilter === filter ? 'active' : ''} onClick={() => setAccessFilter(filter)}>
                    {filter === 'all' ? 'Any status' : filter === 'active' ? 'Active' : filter === 'pending' ? 'Pending' : 'Paused'}
                  </button>)}
                </div>
              </div>
              <div className="users-grid">
                {accessDirectory.length === 0 && <p className="empty">No accounts match these filters.</p>}
                {accessDirectory.map(request => {
                  const statusLabel = request.status === 'pending' ? 'Pending' : request.status === 'rejected' ? 'Rejected' : request.enabled ? 'Active' : 'Paused';
                  const statusClass = request.status === 'pending' ? 'pending' : request.status === 'rejected' ? 'rejected' : request.enabled ? 'approved' : 'paused';
                  const isSelf = request.username === adminUsername;
                  return <article key={request.id} className={`user-card ${statusClass}`}>
                    <div className="user-card-top">
                      <span className="user-avatar" aria-hidden="true">{(request.username || '?').slice(0, 1).toUpperCase()}</span>
                      <div className="user-card-name">
                        <strong>{request.username || '-'}</strong>
                        <small>{request.userId}</small>
                      </div>
                      <span className={`user-role-badge ${request.role === 'admin' ? 'admin' : 'user'}`}>{request.role === 'admin' ? 'Sub-admin' : 'User'}</span>
                    </div>
                    <div className="user-card-status">
                      <span className={`user-status ${statusClass}`}>{statusLabel}</span>
                      {isSelf && <span className="user-you">You</span>}
                    </div>
                    <dl className="user-card-meta">
                      <div><dt>Telegram</dt><dd>{request.telegram || '-'}</dd></div>
                      <div><dt>Phone</dt><dd>{request.phone || '-'}</dd></div>
                      <div><dt>Joined</dt><dd>{request.approvedAt ? entryTime(request.approvedAt) : '-'}</dd></div>
                      <div><dt>Time active</dt><dd>{request.approvedAt ? formatDuration(request.approvedAt) : '-'}</dd></div>
                    </dl>
                    {!isSelf && <div className="user-card-actions">
                      {request.status === 'pending' && <button onClick={() => updateAccessRequest(request.id, 'approved')}>Approve</button>}
                      {request.status === 'pending' && <button className="danger" onClick={() => updateAccessRequest(request.id, 'rejected')}>Reject</button>}
                      {request.status === 'approved' && <button onClick={() => toggleMemberEnabled(request.id)}>{request.enabled ? 'Pause' : 'Activate'}</button>}
                      {request.status === 'approved' && <button onClick={() => runTelegramLinkTest(request.userId, request.username || request.name, request.telegram)} disabled={telegramActionBusyId === request.userId}>{telegramActionBusyId === request.userId ? 'Checking...' : 'Telegram test'}</button>}
                      {request.status === 'approved' && <button className="danger" onClick={() => removeAccessRequest(request.id)}>Remove</button>}
                      {request.status === 'rejected' && <button onClick={() => updateAccessRequest(request.id, 'approved')}>Restore</button>}
                    </div>}
                  </article>;
                })}
              </div>
            </section>
          </div>
          {false && <section className="admin-split-panel">
            <div className="admin-split-head">
              <div>
                <span>Admin Access</span>
                <h3>{adminUsername || 'admin'}</h3>
              </div>
              <div className="admin-split-actions">
                {adminCredentialMessage && <small className={adminCredentialMessage === 'Saved.' ? 'admin-credential-message good' : 'admin-credential-message'}>{adminCredentialMessage}</small>}
                <button type="button" onClick={adminCredentialsOpen ? closeAdminCredentialsEditor : openAdminCredentialsEditor}>{adminCredentialsOpen ? 'Close Editor' : 'Edit Credentials'}</button>
              </div>
            </div>
            <div className="admin-split-body">
              <div className="admin-split-section login">
                <span>Login Credentials</span>
                <div><small>Admin ID</small><b>ADM-0001</b></div>
                <div><small>Username</small><b>{adminUsername || '-'}</b></div>
                <div><small>Password Status</small><b className={adminPasswordProtected ? 'protected-status' : 'unset-status'}>{adminPasswordProtected ? 'Protected' : 'Not set'}</b></div>
              </div>
              <i aria-hidden="true" />
              <div className="admin-split-section recovery">
                <span>Contact Info</span>
                <div><small>Telegram</small><b>{adminTelegram || '-'}</b></div>
                <div><small>Phone</small><b>{adminPhone || '-'}</b></div>
              </div>
            </div>
            {adminCredentialsOpen && <form className="admin-credentials-editor" onSubmit={event => { event.preventDefault(); saveAdminCredentials(); }}>
              <label className="required-field">
                <span>Username <b>Required</b></span>
                <input required value={adminDraftUsername} onChange={event => setAdminDraftUsername(event.target.value)} placeholder="Admin username" />
              </label>
              <label>
                <span>Telegram</span>
                <input value={adminDraftTelegram} onChange={event => setAdminDraftTelegram(event.target.value)} placeholder="Telegram account" />
              </label>
              <label>
                <span>Phone</span>
                <input value={adminDraftPhone} onChange={event => setAdminDraftPhone(event.target.value)} placeholder="Phone number" />
              </label>
              <div className="admin-password-editor">
                <span>Change Password</span>
                {adminPasswordProtected && <label className="password-field">
                  <input value={adminCurrentPassword} onChange={event => setAdminCurrentPassword(event.target.value)} placeholder="Current password" type={adminCurrentPasswordVisible ? 'text' : 'password'} autoComplete="current-password" />
                  <button type="button" onClick={() => setAdminCurrentPasswordVisible(visible => !visible)}>{adminCurrentPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </label>}
                <label className="password-field">
                  <input value={adminNewPassword} onChange={event => setAdminNewPassword(event.target.value)} placeholder="New password" type={adminNewPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
                  <button type="button" onClick={() => setAdminNewPasswordVisible(visible => !visible)}>{adminNewPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </label>
                <label className="password-field">
                  <input value={adminConfirmPassword} onChange={event => setAdminConfirmPassword(event.target.value)} placeholder="Confirm new password" type={adminConfirmPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
                  <button type="button" onClick={() => setAdminConfirmPasswordVisible(visible => !visible)}>{adminConfirmPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                </label>
                <small>8+ characters, uppercase, lowercase, number, and special character.</small>
              </div>
              <div className="admin-editor-actions">
                <button type="submit">Save Changes</button>
                <button type="button" className="ghost" onClick={closeAdminCredentialsEditor}>Cancel</button>
              </div>
            </form>}
          </section>}
        </div>}
        {adminWorkspaceTab === 'settings' && settingsWorkspaceTab === 'access' && <section className="admin-personal-panel open access-v2">
          <div className="access-v2-head">
            <div>
              <span className="access-v2-eyebrow">Settings · Access</span>
              <h2>Admin Access</h2>
            </div>
            <span className="access-v2-who">Signed in as <b>{adminUsername || 'admin'}</b></span>
          </div>
          <div className="access-v2-summary">
            <article><span>Password</span><strong className={adminPasswordProtected ? 'good' : 'warn'}>{adminPasswordProtected ? 'Protected' : 'Not set'}</strong></article>
            <article><span>Telegram</span><strong className={adminTelegram ? 'good' : 'warn'}>{adminTelegram ? 'Linked' : 'Not linked'}</strong></article>
            <article><span>Notifications</span><strong className={adminTelegramNotificationEnabled ? 'good' : 'muted'}>{adminTelegramNotificationEnabled ? 'On' : 'Off'}</strong></article>
            <article><span>Phone</span><strong className={adminPhone ? 'good' : 'warn'}>{adminPhone ? 'Added' : 'Missing'}</strong></article>
          </div>
          <div className="access-v2-grid">
            <section className="access-v2-card">
              <div className="access-v2-card-head"><h3>Telegram</h3><b className={adminTelegramMeta.badgeClass}>{adminTelegramMeta.badge}</b></div>
              <div className="access-v2-kv"><span>Account</span><strong>{adminTelegram || 'No Telegram account'}</strong></div>
              <div className="access-v2-kv"><span>Trade alerts</span>
                <button type="button" className={adminTelegramNotificationEnabled ? 'access-v2-switch on' : 'access-v2-switch'} onClick={toggleAdminTelegramNotification} aria-label="Trade alerts">
                  <span>{adminTelegramNotificationEnabled ? 'ON' : 'OFF'}</span><i />
                </button>
              </div>
              <div className="access-v2-actions">
                <button
                  type="button"
                  className="access-v2-btn"
                  onClick={() => (adminTelegramMeta.action === 'test'
                    ? runTelegramLinkTest('ADMIN', adminUsername || adminName || 'Admin', adminTelegram)
                    : openTelegramBot(adminTelegram))}
                  disabled={telegramActionBusyId === 'ADMIN'}
                >
                  {telegramActionBusyId === 'ADMIN' ? 'Checking...' : adminTelegramMeta.actionLabel}
                </button>
                <button
                  type="button"
                  className="access-v2-btn primary"
                  onClick={() => runTelegramLinkTest('ADMIN', adminUsername || adminName || 'Admin', adminTelegram)}
                  disabled={telegramActionBusyId === 'ADMIN'}
                >
                  {telegramActionBusyId === 'ADMIN' ? 'Checking...' : 'Link/Test'}
                </button>
              </div>
              {telegramActionMessage && <small className={`telegram-inline-message ${telegramActionLevel}`}>{telegramActionMessage}</small>}
            </section>

            <section className="access-v2-card">
              <div className="access-v2-card-head">
                <h3>Profile</h3>
                <button type="button" className="ghost" onClick={adminCredentialsOpen ? closeAdminCredentialsEditor : openAdminCredentialsEditor}>{adminCredentialsOpen ? 'Close' : 'Edit'}</button>
              </div>
              <div className="access-v2-kv"><span>Username</span><strong>{adminUsername || 'admin'}</strong></div>
              <div className="access-v2-kv"><span>Telegram</span><strong>{adminTelegram || '-'}</strong></div>
              <div className="access-v2-kv"><span>Phone</span><strong>{adminPhone || '-'}</strong></div>
              {adminCredentialMessage && <small className={adminCredentialMessage === 'Saved.' ? 'admin-credential-message good' : 'admin-credential-message'}>{adminCredentialMessage}</small>}
              {adminCredentialsOpen && <form className="admin-credentials-editor personal" onSubmit={event => { event.preventDefault(); saveAdminCredentials(); }}>
                <label className="required-field">
                  <span>Username <b>Required</b></span>
                  <input required value={adminDraftUsername} onChange={event => setAdminDraftUsername(event.target.value)} placeholder="Admin username" />
                </label>
                <label>
                  <span>Telegram</span>
                  <input value={adminDraftTelegram} onChange={event => setAdminDraftTelegram(event.target.value)} placeholder="Telegram account" />
                </label>
                <label>
                  <span>Phone</span>
                  <input value={adminDraftPhone} onChange={event => setAdminDraftPhone(event.target.value)} placeholder="Phone number" />
                </label>
                <div className="admin-password-editor">
                  <span>Change Password</span>
                  {adminPasswordProtected && <label className="password-field">
                    <input value={adminCurrentPassword} onChange={event => setAdminCurrentPassword(event.target.value)} placeholder="Current password" type={adminCurrentPasswordVisible ? 'text' : 'password'} autoComplete="current-password" />
                    <button type="button" onClick={() => setAdminCurrentPasswordVisible(visible => !visible)}>{adminCurrentPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </label>}
                  <label className="password-field">
                    <input value={adminNewPassword} onChange={event => setAdminNewPassword(event.target.value)} placeholder="New password" type={adminNewPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
                    <button type="button" onClick={() => setAdminNewPasswordVisible(visible => !visible)}>{adminNewPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </label>
                  <label className="password-field">
                    <input value={adminConfirmPassword} onChange={event => setAdminConfirmPassword(event.target.value)} placeholder="Confirm new password" type={adminConfirmPasswordVisible ? 'text' : 'password'} autoComplete="new-password" />
                    <button type="button" onClick={() => setAdminConfirmPasswordVisible(visible => !visible)}>{adminConfirmPasswordVisible ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                  </label>
                  <small>8+ characters with uppercase, lowercase, number, and symbol.</small>
                </div>
                <div className="admin-editor-actions">
                  <button type="submit">Save Changes</button>
                  <button type="button" className="ghost" onClick={closeAdminCredentialsEditor}>Cancel</button>
                </div>
              </form>}
            </section>

            <section className="access-v2-card access-v2-wide">
              <div className="access-v2-card-head"><h3>Binance keys</h3><b className={binanceConnection.connected ? 'good' : 'muted'}>{binanceConnection.connected ? 'Verified' : binanceConnection.saved ? 'Save only' : 'Not connected'}</b></div>
              <div className="access-v2-kv"><span>Key fingerprint</span><strong>{binanceConnection.keyFingerprint ?? '-'}</strong></div>
              <div className="access-v2-kv"><span>Last verified</span><strong>{binanceConnection.verifiedAt ? entryTime(binanceConnection.verifiedAt) : '-'}</strong></div>
            </section>
          </div>
        </section>}
        </>
      </section>}
      {dashboardResetConfirmOpen && <div className="theme-overlay" role="dialog" aria-modal="true">
        <div className="theme-modal confirm-modal">
          <header>
            <div>
              <span className="eyebrow">Sensitive Action</span>
              <h3>Reset Dashboard Data?</h3>
            </div>
            <button type="button" onClick={() => setDashboardResetConfirmOpen(false)}>Close</button>
          </header>
          <p>This will clear signals, notifications, and dashboard totals. Strategies will remain visible with zero values.</p>
          <div className="confirm-modal-actions">
            <button type="button" className="ghost" onClick={() => setDashboardResetConfirmOpen(false)}>Cancel</button>
            <button type="button" className="danger" onClick={resetDashboardData}>Yes, Reset</button>
          </div>
        </div>
      </div>}
      {liveModeConfirmOpen && <div className="theme-overlay" role="dialog" aria-modal="true">
        <div className="theme-modal confirm-modal">
          <header>
            <div>
              <span className="eyebrow">Sensitive Action</span>
              <h3>Enable Live Execution?</h3>
            </div>
            <button type="button" onClick={() => setLiveModeConfirmOpen(false)}>Close</button>
          </header>
          <p>Live mode sends real Binance orders after every server-side rule passes. Continue only if you are ready for real execution.</p>
          <div className="confirm-modal-actions">
            <button type="button" className="ghost" onClick={() => setLiveModeConfirmOpen(false)}>Cancel</button>
            <button type="button" className="danger" onClick={confirmLiveExecutionMode}>Yes, Enable Live</button>
          </div>
        </div>
      </div>}
      </>)}
      </main>
    </div>
    <TradeChartModal trade={chartTrade} latestTicker={chartTrade ? (chartTrade.market === 'futures' ? futuresTickers.get(chartTrade.symbol) : tickers.get(chartTrade.symbol)) : undefined} onClose={() => setChartTrade(null)} />
  </section>;
}

function DashboardPage({
  stats,
  signals,
  tickers,
  futuresTickers,
  notifications,
  selected,
  dashboard,
  activeName,
  roleLabel,
  marketLabel,
  onMarketHome,
  onExecution,
  onLogout,
  logoutBusy
}: {
  stats: Stat[];
  signals: Signal[];
  tickers: Map<string, Ticker>;
  futuresTickers: Map<string, Ticker>;
  notifications: Notification[];
  selected: Set<string>;
  dashboard: DashboardPayload;
  activeName: string;
  roleLabel: string;
  marketLabel: string;
  onMarketHome: () => void;
  onExecution: () => void;
  onLogout: () => void;
  logoutBusy: boolean;
}) {
  const [commandRange, setCommandRange] = useState<PerformanceRange>('all');
  const [commandCustomFrom, setCommandCustomFrom] = useState(() => toDateInput(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const [commandCustomTo, setCommandCustomTo] = useState(() => toDateInput(Date.now()));
  const [dashboardWorkspaceTab, setDashboardWorkspaceTab] = useState<'ledger' | 'compare' | 'options' | 'routing' | 'performance' | 'notifications'>('compare');
  const [activeSimulationLedgerId, setActiveSimulationLedgerId] = useState<SimulationLedgerId>('all-strategies');
  const [demoPageMarket, setDemoPageMarket] = useState<'spot' | 'futures'>('spot');
  const [demoSettings, setDemoSettings] = useState<DemoSettingsMap>(loadDemoSettings);
  useEffect(() => { localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(demoSettings)); }, [demoSettings]);
  const updateDemoProfile = (id: SimulationExperimentId, next: DemoProfileSettings) => setDemoSettings(prev => ({ ...prev, [id]: next }));
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountView[]>([]);
  useEffect(() => {
    let active = true;
    const load = () => {
      api<{ accounts: DemoAccountView[] }>('/api/demo/accounts')
        .then(data => { if (active) setDemoAccounts(data.accounts ?? []); })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 3000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  // One demo page per enabled strategy: Demo Trading 1..N.
  const demoExperiments = useMemo(() => stats.flatMap((_, index) => [{ id: `demo-${index + 1}`, name: `Demo Trading ${index + 1}` }, { id: `demo-f${index + 1}`, name: `Demo Trading ${index + 1}` }]), [stats]);
  const demoPages = useMemo(() => stats.map((_, index) => ({ id: `demo-${index + 1}`, name: `Demo Trading ${index + 1}` })), [stats]);
  const simulationNavItems = useMemo<{ id: SimulationViewId; name: string }[]>(() => [{ id: 'compare', name: 'Overview' }, ...demoPages], [demoPages]);
  // Pushes each demo page's settings to the server, so its paper account trades what the page shows.
  const demoSettingsSentRef = useRef<Record<string, string>>({});
  useEffect(() => {
    for (const experiment of demoExperiments) {
      const config = demoSettingsFor(demoSettings, experiment.id);
      const body = JSON.stringify({
        scope: config.scope,
        coins: config.coins,
        timeframes: [],
        strategyIds: config.strategyIds,
        running: config.runs.length > 0 && config.runs[config.runs.length - 1].to === undefined,
        venue: config.venue,
        leverage: config.leverage
      });
      if (demoSettingsSentRef.current[experiment.id] === body) continue;
      demoSettingsSentRef.current[experiment.id] = body;
      api<unknown>(`/api/demo/accounts/${encodeURIComponent(experiment.id)}/settings`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body
      }).catch(() => { delete demoSettingsSentRef.current[experiment.id]; });
    }
  }, [demoSettings, demoExperiments]);
  const [dashboardSidebarOpen, setDashboardSidebarOpen] = useState({ profiles: true, analysis: true });
  const avatarEditor = useSidebarAvatarEditor();
  const selectDashboardTab = (tab: typeof dashboardWorkspaceTab) => {
    setDashboardWorkspaceTab(tab);
    if (tab === 'ledger' || tab === 'compare' || tab === 'options' || tab === 'routing') setDashboardSidebarOpen(prev => ({ ...prev, profiles: true }));
    if (tab === 'performance' || tab === 'notifications') setDashboardSidebarOpen(prev => ({ ...prev, analysis: true }));
  };
  const openDemoProfile = (id: string) => {
    setActiveSimulationLedgerId(demoPageIdOf(id));
    setDemoPageMarket(demoMarketOf(id));
    selectDashboardTab('ledger');
  };
  // Reset Spot / Futures: every page of that market is cleared and its settings go back to default. The app stays where it is.
  const resetDemoMarket = async (market: 'spot' | 'futures'): Promise<string | null> => {
    const pages = demoExperiments.filter(experiment => demoMarketOf(experiment.id) === market);
    try {
      for (const page of pages) {
        await api<{ ok: boolean }>(`/api/demo/accounts/${encodeURIComponent(page.id)}/reset`, { method: 'POST' });
      }
    } catch (error) {
      return error instanceof Error ? error.message : 'Reset failed.';
    }
    setDemoSettings(prev => {
      const next = { ...prev };
      for (const page of pages) next[page.id] = { ...defaultDemoProfileSettings, venue: market, leverage: market === 'futures' ? 3 : 1 };
      return next;
    });
    api<{ accounts: DemoAccountView[] }>('/api/demo/accounts').then(data => setDemoAccounts(data.accounts ?? [])).catch(() => undefined);
    return null;
  };
  // Start all / Stop all: every demo page starts (All coins, All strategies) or stops together.
  const toggleAllDemo = (on: boolean, market?: 'spot' | 'futures') => {
    const now = Date.now();
    setDemoSettings(prev => {
      const next = { ...prev };
      // A market's button only touches that market's pages.
      const scoped = demoExperiments.filter(experiment => !market || demoMarketOf(experiment.id) === market);
      for (const [index, experiment] of scoped.entries()) {
        const cfg = demoSettingsFor(prev, experiment.id);
        const last = cfg.runs[cfg.runs.length - 1];
        const isRunning = !!last && last.to === undefined;
        const runs = on
          ? (isRunning ? cfg.runs : [...cfg.runs, { from: now }])
          : (isRunning ? [...cfg.runs.slice(0, -1), { ...last, to: now }] : cfg.runs);
        next[experiment.id] = {
          ...cfg,
          scope: 'all',
          coins: [],
          timeframes: [],
          // Start distributes one strategy per page, in order; Stop keeps each page's strategy.
          strategyIds: on && stats.length ? [stats[index % stats.length].strategyId] : cfg.strategyIds,
          runs
        };
      }
      return next;
    });
  };
  return <section className="auto-trade-page dashboard-execution-page">
    <div className="premium-workspace-grid">
      <aside className="execution-sidebar" aria-label="Dashboard workspace navigation">
        <div className="execution-sidebar-brand">
          <div>
            <strong>Demo Trading</strong>
            <span>Paper trading console</span>
          </div>
        </div>
        <div className="execution-sidebar-section">
          <span>Markets</span>
          <button type="button" className="execution-sidebar-main market-context" onClick={onMarketHome}>
            <span className="execution-sidebar-copy"><strong>{marketLabel}</strong></span>
          </button>
        </div>
        <div className="execution-sidebar-section">
          <span>Workspace</span>
          <button type="button" className="execution-sidebar-main" onClick={onExecution}>
            <span className="execution-sidebar-icon" aria-hidden="true"><Gauge size={16} /></span>
            <span className="execution-sidebar-copy"><strong>Spot &amp; Futures</strong></span>
          </button>
          <button type="button" className="execution-sidebar-main active">
            <span className="execution-sidebar-icon" aria-hidden="true"><BarChart3 size={16} /></span>
            <span className="execution-sidebar-copy"><strong>Demo Trading</strong></span>
          </button>
        </div>
        <div className="execution-sidebar-section management-section">
          <span>Demo Trading</span>
        </div>
        <div className={['ledger', 'compare', 'options', 'routing'].includes(dashboardWorkspaceTab) ? 'execution-sidebar-group active' : 'execution-sidebar-group'}>
          <button
            type="button"
            className="execution-sidebar-main"
            onClick={() => setDashboardSidebarOpen(prev => ({ ...prev, profiles: !prev.profiles }))}
            aria-expanded={dashboardSidebarOpen.profiles}
          >
            <span className="execution-sidebar-icon" aria-hidden="true"><FlaskConical size={16} /></span>
            <span className="execution-sidebar-copy"><strong>Demo Trading</strong></span>
            <span className="execution-sidebar-chevron" aria-hidden="true">{dashboardSidebarOpen.profiles ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
          </button>
          {dashboardSidebarOpen.profiles && <div className="execution-sidebar-subnav">
            {simulationNavItems.map(item => <button
              key={item.id}
              type="button"
              className={(item.id === 'compare' ? dashboardWorkspaceTab === 'compare' : dashboardWorkspaceTab === 'ledger' && activeSimulationLedgerId === item.id) ? 'active' : ''}
              onClick={() => {
                if (item.id === 'compare') {
                  selectDashboardTab('compare');
                  return;
                }
                setActiveSimulationLedgerId(item.id);
                selectDashboardTab('ledger');
              }}
            >
              {item.name}
            </button>)}
          </div>}
        </div>
        <div className="execution-sidebar-footer">
          <button type="button" className="execution-profile-button" onClick={() => avatarEditor.avatarInputRef.current?.click()}>
            <span className="execution-profile-avatar">
              {avatarEditor.sidebarAvatar ? <img src={avatarEditor.sidebarAvatar} alt="" /> : <UserCog size={18} />}
            </span>
            <span>
              <strong>{activeName}</strong>
              <small>{roleLabel}</small>
            </span>
          </button>
          <input ref={avatarEditor.avatarInputRef} type="file" accept="image/*" className="execution-avatar-input" onChange={event => avatarEditor.updateSidebarAvatar(event.target.files?.[0])} />
          <button type="button" className="execution-sidebar-logout" onClick={onLogout} disabled={logoutBusy}>
            <LogOut size={16} />
            <span>{logoutBusy ? 'Logging out' : 'Logout'}</span>
          </button>
        </div>
      </aside>

      <main className="execution-workspace-main">
        <SidebarAvatarCropper editor={avatarEditor} />
        <div id="dashboard-overview" className="auto-trade-headbar execution-content-header">
          <div className="execution-content-title">
            <span>Demo Trading</span>
            <h1>{`Ready for today, ${activeName}`}</h1>
          </div>
        </div>
        {dashboardWorkspaceTab === 'options' && <SimulationProfiles stats={stats} signals={signals} dashboard={dashboard} selected={selected} />}
        {dashboardWorkspaceTab === 'routing' && <SignalRoutingPreview signals={signals} stats={stats} />}
        {dashboardWorkspaceTab === 'compare' && <SimulationCompare demoAccounts={demoAccounts} demoSettings={demoSettings} experiments={demoExperiments} stats={stats} onOpen={openDemoProfile} onToggleAll={toggleAllDemo} onResetMarket={resetDemoMarket} />}
        {(['ledger', 'performance', 'notifications'].includes(dashboardWorkspaceTab)) && <PerformanceChart
          stats={stats}
          signals={signals}
          tickers={tickers}
          futuresTickers={futuresTickers}
          notifications={notifications}
          commandRange={commandRange}
          onCommandRangeChange={setCommandRange}
          commandCustomFrom={commandCustomFrom}
          commandCustomTo={commandCustomTo}
          onCommandCustomFromChange={setCommandCustomFrom}
          onCommandCustomToChange={setCommandCustomTo}
          selected={selected}
          dashboardView={dashboardWorkspaceTab as 'ledger' | 'performance' | 'notifications'}
          simulationLedgerId={activeSimulationLedgerId} demoPageMarket={demoPageMarket} onDemoPageMarketChange={setDemoPageMarket}
          demoSettings={demoSettings}
          demoAccounts={demoAccounts}
          onDemoSettingsChange={updateDemoProfile}
        />}
      </main>
    </div>
  </section>;
}

function SimulationProfiles({
  stats,
  signals,
  dashboard,
  selected
}: {
  stats: Stat[];
  signals: Signal[];
  dashboard: DashboardPayload;
  selected: Set<string>;
}) {
  const activeStrategies = stats.filter(item => selected.has(item.strategyId)).length || dashboard.selectedStrategies || stats.length;
  const closedSignals = signals.filter(signal => signal.status !== 'OPEN').length;
  const profileCards = [
    { name: 'Simple Rules', scope: 'All strategies', metric: signals.length, detail: `${activeStrategies} active feeds` },
    { name: 'Strict Rules', scope: 'Filtered simulation', metric: closedSignals, detail: 'Risk review lane' },
    { name: 'BTC / ETH Only', scope: 'Major pairs', metric: signals.filter(signal => ['BTCUSDT', 'ETHUSDT'].includes(signal.symbol)).length, detail: 'Liquidity lane' },
    { name: 'Direction Bias', scope: 'Long / short option', metric: signals.filter(signal => signal.side === 'LONG').length, detail: `${signals.filter(signal => signal.side === 'SHORT').length} shorts tracked` }
  ];
  return <section id="simulation-profiles" className="dashboard-simulation-panel">
    <div className="execution-workspace-title">
      <div>
        <span>Demo Trading</span>
        <h2>Profile Options</h2>
      </div>
      <span className="nav-badge subtle">Demo gates</span>
    </div>
    <div className="dashboard-profile-grid">
      {profileCards.map(profile => <article key={profile.name} className="dashboard-profile-card">
        <div>
          <span>{profile.scope}</span>
          <strong>{profile.name}</strong>
          <small>{profile.detail}</small>
        </div>
        <b>{profile.metric.toLocaleString('en-US')}</b>
      </article>)}
    </div>
  </section>;
}

function SignalRoutingPreview({ signals, stats }: { signals: Signal[]; stats: Stat[] }) {
  const recentSignals = signals.slice(0, 3);
  return <section id="signal-routing" className="dashboard-simulation-panel">
    <div className="execution-workspace-title">
      <div>
        <span>Routing</span>
        <h2>Signal Flow</h2>
      </div>
      <span className="nav-badge subtle">{`${stats.length} strategies`}</span>
    </div>
    <div className="dashboard-routing-list">
      {recentSignals.length ? recentSignals.map(signal => <article key={signal.id} className="dashboard-routing-row">
        <div>
          <strong>{signal.symbol}</strong>
          <span>{`${signal.strategyName} | ${signal.side} | ${signal.timeframe}`}</span>
        </div>
        <div>
          <span>Simple</span>
          <span>Strict</span>
          <span>BTC/ETH</span>
          <span>Direction</span>
        </div>
      </article>) : <article className="dashboard-routing-empty">
        <strong>No routed signals yet</strong>
        <span>New signals will route through every simulation option here.</span>
      </article>}
    </div>
  </section>;
}

function SimulationCompare({ demoAccounts, demoSettings, experiments, stats, onOpen, onToggleAll, onResetMarket }: { demoAccounts: DemoAccountView[]; demoSettings: DemoSettingsMap; experiments: { id: string; name: string }[]; stats: Stat[]; onOpen: (id: string) => void; onToggleAll: (on: boolean, market?: 'spot' | 'futures') => void; onResetMarket: (market: 'spot' | 'futures') => Promise<string | null> }) {
  const cards = useMemo(() => experiments.map(experiment => {
    const account = demoAccounts.find(item => item.pageId === experiment.id);
    const rows = demoAccountRows(account);
    const cfg = demoSettingsFor(demoSettings, experiment.id);
    const running = cfg.runs.length > 0 && cfg.runs[cfg.runs.length - 1].to === undefined;
    const starting = account?.startingUsdt ?? DEMO_CAPITAL_USDT;
    const equity = account?.equityUsdt ?? starting;
    // A page that selects exactly one strategy shows that strategy's name as its title.
    const single = cfg.strategyIds.length === 1 ? stats.find(item => item.strategyId === cfg.strategyIds[0])?.name : undefined;
    return { experiment, account, rows, cfg, market: demoMarketOf(experiment.id), running, equity, netPct: (equity - starting) / starting * 100, title: running && single ? single : experiment.name };
  }), [experiments, demoAccounts, demoSettings, stats]);
  const signedPct = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  const signedUsd = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)} USDT`;
  const strategyLabelFor = (ids: string[]) => {
    if (ids.length === 0 || ids.length === stats.length) return 'All strategies';
    if (ids.length === 1) return stats.find(item => item.strategyId === ids[0])?.name ?? ids[0];
    return `${ids.length} strategies`;
  };
  const [market, setMarket] = useState<'spot' | 'futures'>('spot');
  const [resetMarket, setResetMarket] = useState<'spot' | 'futures' | null>(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  // All pages stay visible in both tabs; pages outside the selected market are dimmed and their Start/Stop is not touched.
  const marketCards = cards.filter(card => card.market === market);
  const allRunning = marketCards.length > 0 && marketCards.every(card => card.running);
  return <section className="simulation-compare-panel">
    <div className="section-title compact dashboard-section-title"><h2>Overview</h2></div>
    {resetMarket && createPortal(<div className="confirm-overlay" role="dialog" aria-modal="true">
      <div className="theme-modal confirm-modal">
        <header>
          <div>
            <span className="eyebrow">Sensitive Action</span>
            <h3>{`Reset ${resetMarket === 'spot' ? 'Spot' : 'Futures'} demo?`}</h3>
          </div>
          <button type="button" onClick={() => setResetMarket(null)}>Close</button>
        </header>
        <p>{`All ${resetMarket === 'spot' ? 'Spot' : 'Futures'} trades will be deleted and capital returns to 1,000 USDT. ${resetMarket === 'spot' ? 'Futures' : 'Spot'} is not affected.`}</p>
        {resetError && <p className="bad">{resetError}</p>}
        <div className="confirm-modal-actions">
          <button type="button" className="ghost" onClick={() => setResetMarket(null)} disabled={resetBusy}>Cancel</button>
          <button type="button" className="danger" disabled={resetBusy} onClick={() => {
            const target = resetMarket;
            setResetBusy(true);
            setResetError('');
            void onResetMarket(target).then(error => {
              setResetBusy(false);
              if (error) setResetError(error);
              else setResetMarket(null);
            });
          }}>{resetBusy ? 'Resetting...' : `Reset ${resetMarket === 'spot' ? 'Spot' : 'Futures'}`}</button>
        </div>
      </div>
    </div>, document.body)}
    <div className="demo-overview-controls">
      <button type="button" className={`demo-start-all ${allRunning ? 'stop' : 'start'}`} onClick={() => onToggleAll(!allRunning, market)}>{`${allRunning ? 'Stop' : 'Start'} ${market === 'spot' ? 'Spot' : 'Futures'}`}</button>
      <button type="button" className="demo-control-button" onClick={() => { setResetError(''); setResetMarket(market); }}>{`Reset ${market === 'spot' ? 'Spot' : 'Futures'}`}</button>
      <div className="th-tabs">
        <button type="button" className={market === 'spot' ? 'on' : ''} onClick={() => setMarket('spot')}>Spot</button>
        <button type="button" className={market === 'futures' ? 'on' : ''} onClick={() => setMarket('futures')}>Futures</button>
      </div>
    </div>
    <div className="simulation-compare-grid">
      {marketCards.map(({ experiment, account, rows, cfg, running, equity, netPct, title }) => {
        const pnl = summarizeTradeRowPnl(rows);
        const openUsd = account?.openPnlUsdt ?? 0;
        const wins = rows.filter(row => row.status === 'WIN').length;
        const losses = rows.filter(row => row.status === 'LOSS').length;
        const coinLabel = cfg.scope === 'all' ? 'All coins' : (cfg.coins[0] ?? 'No coin');
        const openTrade = account?.trades.find(trade => trade.status === 'OPEN');
        return <article
          key={experiment.id}
          role="button"
          tabIndex={0}
          className={`simulation-compare-card ${running ? 'is-running' : ''}`}
          onClick={() => onOpen(experiment.id)}
          onKeyDown={event => { if (event.key === 'Enter') onOpen(experiment.id); }}
        >
          <header className="sim-card-head">
            <strong>{title}</strong>
            <em className={running ? 'live' : ''}>{running ? 'Running' : 'Stopped'}</em>
          </header>
          <div className="sim-card-hero">
            <div><small>Total capital</small><strong>{`${equity.toFixed(2)} USDT`}</strong></div>
            <span className="sim-card-divider" aria-hidden="true" />
            <div><small>Net PnL</small><strong className={netPct >= 0 ? 'good' : 'bad'}>{signedPct(netPct)}</strong></div>
          </div>
          <dl className="sim-card-lines">
            <div><dt>Market</dt><dd>{cfg.venue === 'spot' ? 'Spot' : cfg.venue === 'futures' ? `Futures ${cfg.leverage}x` : `Spot + Futures (${cfg.leverage}x futures)`}</dd></div>
            {openTrade?.market === 'futures' && openTrade.liquidationPrice !== undefined && <div><dt>Liquidation</dt><dd>{openTrade.liquidationPrice.toFixed(4)}</dd></div>}
            <div><dt>Coin</dt><dd>{openTrade ? `${openTrade.symbol} · ${openTrade.side}` : '—'}</dd></div>
            <div><dt>Open PnL</dt><dd className={openUsd >= 0 ? 'good' : 'bad'}>{signedUsd(openUsd)}</dd></div>
            <div><dt>Closed PnL</dt><dd className={pnl.closedPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(pnl.closedPnl)}</dd></div>
            <div><dt>Trades</dt><dd>{rows.length}</dd></div>
            <div><dt>Wins</dt><dd className="good">{wins}</dd></div>
            <div><dt>Losses</dt><dd className="bad">{losses}</dd></div>
          </dl>
          <div className="sim-card-chips">
            <span className="sim-chip">{coinLabel}</span>
          </div>
        </article>;
      })}
    </div>
  </section>;
}

function AutoTradeOptionDropdown<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.value === value) ?? options[0];

  return <div
    className={`ledger-option-field ledger-dropdown-field${open ? ' open' : ''}`}
    onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOpen(false);
    }}
  >
    <span>{label}</span>
    <span className="ledger-dropdown-control">
      <button type="button" className="ledger-dropdown-trigger" onClick={() => setOpen(current => !current)}>
        <strong>{selected.label}</strong>
      </button>
      <ChevronDown size={16} aria-hidden="true" />
      {open && <span className="ledger-dropdown-menu">
        {options.map(option => <button
          key={option.value}
          type="button"
          className={option.value === value ? 'active' : ''}
          onMouseDown={event => event.preventDefault()}
          onClick={() => {
            onChange(option.value);
            setOpen(false);
          }}
        >
          {option.label}
        </button>)}
      </span>}
    </span>
  </div>;
}

function SignalFilterBar({
  statusFilter,
  sideFilter,
  marketFilter,
  timeframeFilter,
  executionProfileFilter,
  setStatusFilter,
  setSideFilter,
  setMarketFilter,
  setTimeframeFilter,
  setExecutionProfileFilter,
  counts
}: {
  statusFilter: 'all' | 'open' | 'closed' | 'win' | 'loss';
  sideFilter: 'all' | 'long' | 'short';
  marketFilter?: 'all' | 'spot' | 'futures';
  timeframeFilter?: 'all' | Timeframe;
  executionProfileFilter?: 'all' | ExitMode;
  setStatusFilter: (filter: 'all' | 'open' | 'closed' | 'win' | 'loss') => void;
  setSideFilter: (filter: 'all' | 'long' | 'short') => void;
  setMarketFilter?: (filter: 'all' | 'spot' | 'futures') => void;
  setTimeframeFilter?: (filter: 'all' | Timeframe) => void;
  setExecutionProfileFilter?: (filter: 'all' | ExitMode) => void;
  counts: ReturnType<typeof getSignalFilterCounts>;
}) {
  return <div className="signal-filters">
    <div>
      <span>Status</span>
      {([
        ['all', `All ${counts.statusAll}`],
        ['open', `Open ${counts.open}`],
        ['closed', `Closed ${counts.closed}`],
        ['win', `Win ${counts.win}`],
        ['loss', `Loss ${counts.loss}`]
      ] as const).map(([value, label]) => <button key={value} className={statusFilter === value ? 'active' : ''} onClick={() => setStatusFilter(value)}>{label}</button>)}
    </div>
    <div>
      <span>Side</span>
      {([
        ['all', `All ${counts.sideAll}`],
        ['long', `Long ${counts.long}`],
        ['short', `Short ${counts.short}`]
      ] as const).map(([value, label]) => <button key={value} className={sideFilter === value ? 'active' : ''} onClick={() => setSideFilter(value)}>{label}</button>)}
    </div>
      {marketFilter && setMarketFilter && <div>
        <span>Venue</span>
        {([
          ['all', `All ${counts.marketAll}`],
          ['spot', `Spot ${counts.spot}`],
          ['futures', `Futures ${counts.futures}`]
        ] as const).map(([value, label]) => <button key={value} className={marketFilter === value ? 'active' : ''} onClick={() => setMarketFilter(value)}>{label}</button>)}
      </div>}
      {timeframeFilter && setTimeframeFilter && <div>
        <span>Timeframe</span>
        {(['all', ...allTimeframes] as ('all' | Timeframe)[]).map(option => <button key={option} className={timeframeFilter === option ? 'active' : ''} onClick={() => setTimeframeFilter(option)}>
          {option === 'all' ? 'All Timeframes' : option}
        </button>)}
      </div>}
      {executionProfileFilter && setExecutionProfileFilter && <div>
        <span>Mode</span>
        {activeExitModeOptions.map(option => <button key={option} className={executionProfileFilter === option ? 'active' : ''} onClick={() => setExecutionProfileFilter(option)}>
          {option === 'all' ? 'All Modes' : formatExitModeLabel(option)}
        </button>)}
      </div>}
    </div>;
  }

function getSignalFilterCounts(signals: Signal[], statusFilter: 'all' | 'open' | 'closed' | 'win' | 'loss', sideFilter: 'all' | 'long' | 'short') {
  return {
    statusAll: signals.filter(signal => sideMatches(signal, sideFilter)).length,
    open: signals.filter(signal => sideMatches(signal, sideFilter) && signal.status === 'OPEN').length,
    closed: signals.filter(signal => sideMatches(signal, sideFilter) && signal.status !== 'OPEN').length,
    win: signals.filter(signal => sideMatches(signal, sideFilter) && signal.status === 'WIN').length,
    loss: signals.filter(signal => sideMatches(signal, sideFilter) && signal.status === 'LOSS').length,
    sideAll: signals.filter(signal => statusMatches(signal, statusFilter)).length,
    long: signals.filter(signal => statusMatches(signal, statusFilter) && signal.side === 'LONG').length,
    short: signals.filter(signal => statusMatches(signal, statusFilter) && signal.side === 'SHORT').length,
    marketAll: signals.filter(signal => statusMatches(signal, statusFilter) && sideMatches(signal, sideFilter)).length,
    spot: signals.filter(signal => statusMatches(signal, statusFilter) && sideMatches(signal, sideFilter) && signal.market === 'spot').length,
    futures: signals.filter(signal => statusMatches(signal, statusFilter) && sideMatches(signal, sideFilter) && signal.market === 'futures').length
  };
}

function RuleToggle({
  enabled,
  onToggle,
  disabled = false
}: {
  enabled: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) {
  return <button
    type="button"
    className={enabled ? 'rule-toggle on' : 'rule-toggle off'}
    onClick={onToggle}
    disabled={disabled}
  >
    {enabled ? 'ON' : 'OFF'}
  </button>;
}

function statusMatches(signal: Signal, statusFilter: 'all' | 'open' | 'closed' | 'win' | 'loss') {
  return statusFilter === 'all' ||
    (statusFilter === 'open' && signal.status === 'OPEN') ||
    (statusFilter === 'closed' && signal.status !== 'OPEN') ||
    (statusFilter === 'win' && signal.status === 'WIN') ||
    (statusFilter === 'loss' && signal.status === 'LOSS');
}

function sideMatches(signal: Signal, sideFilter: 'all' | 'long' | 'short') {
  return sideFilter === 'all' ||
    (sideFilter === 'long' && signal.side === 'LONG') ||
    (sideFilter === 'short' && signal.side === 'SHORT');
}

function getRangeStart(range: PerformanceRange) {
  const now = Date.now();
  if (range === '24h') return now - 24 * 60 * 60 * 1000;
  if (range === '7d') return now - 7 * 24 * 60 * 60 * 1000;
  if (range === '30d') return now - 30 * 24 * 60 * 60 * 1000;
  if (range === '90d') return now - 90 * 24 * 60 * 60 * 1000;
  return 0;
}

function toDateInput(stamp: number) {
  const date = new Date(stamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function formatDateLabel(value: string) {
  if (!value) return 'Select date';
  const parsed = new Date(`${value}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

function signalTimestamp(signal: Signal) {
  return signal.closedAt ?? signal.openedAt;
}

function rangeSignalTimestamp(signal: Signal) {
  return signal.openedAt;
}

function getRangeLabel(range: PerformanceRange) {
  if (range === '24h') return '24 Hours';
  if (range === '7d') return '7 Days';
  if (range === '30d') return '30 Days';
  if (range === '90d') return '90 Days';
  if (range === 'custom') return 'Custom Date';
  return 'All Time';
}

type InsightRow = {
  strategyId: string;
  name: string;
  risk: Risk;
  total: number;
  open: number;
  closed: number;
  wins: number;
  losses: number;
  winRate: number;
  netPnl: number;
  avgPnl: number;
  longCount: number;
  shortCount: number;
  longNetPnl: number;
  shortNetPnl: number;
};

type TimeframeInsight = {
  timeframe: Timeframe;
  top: InsightRow | null;
};

type ReplayTradeRow = Signal & {
  pnl: number;
  marketPrice?: number;
  liquidationPrice?: number | null;
  pnlUsdt?: number | null;
  roiPct?: number | null;
  capitalImpact: number;
  allocatedCapital: number;
  isCurrentlyOpen: boolean;
};

type RejectedTradeRow = Signal & {
  failedRules: string[];
};

type ReplayResult = {
  tradeRows: ReplayTradeRow[];
  rejectedTradeRows: RejectedTradeRow[];
  closedPnl: number;
  openPnl: number;
  netPnl: number;
  currentCapital: number;
  changePct: number;
  openCount: number;
  closedCount: number;
  rejectedCount: number;
  rejectedReasons: {
    executionSource: number;
    directionFilter: number;
    duplicateSymbol: number;
    maxTrades: number;
    dailyLossLimit: number;
    riskReward: number;
    riskPerTrade: number;
  };
  startingCapital: number;
};

type PortfolioAcceptedRow = {
  id: number;
  symbol: string;
  strategyName: string;
  status: 'OPEN' | 'WIN' | 'LOSS';
  executionStatus?: Signal['executionStatus'];
  side: Side;
  market: TradingVenue;
  venueLabel: string;
  exitMode: ExitMode;
  timeframe: Timeframe;
  openedAt: number;
  closedAt?: number;
  entry: number;
  marketPrice?: number;
  liquidationPrice?: number | null;
  expectedProfitPct: number;
  riskPct: number;
  pnl: number;
  pnlUsdt?: number | null;
  roiPct?: number | null;
  pnlSource?: string | null;
  pnlReadAt?: number | null;
  pnlLabel: string;
  allocationAmount?: number;
  allocationPct?: number;
};

type PortfolioRejectedViewRow = {
  id: number;
  symbol: string;
  status: string;
  strategyName: string;
  side: Side;
  market: TradingVenue;
  exitMode: ExitMode;
  timeframe: Timeframe;
  venueLabel: string;
  openedAt: number;
  closedAt?: number;
  entry: number;
  marketPrice?: number;
  expectedProfitPct: number;
  riskPct: number;
  failedRules: string[];
};

function buildInsightRows(signals: Signal[], strategies: { id: string; name: string; risk: Risk }[], tickers: Map<string, Ticker>) {
  return strategies.map(strategy => {
    const own = signals.filter(signal => signal.strategyId === strategy.id);
    const wins = own.filter(signal => signal.status === 'WIN').length;
    const losses = own.filter(signal => signal.status === 'LOSS').length;
    const open = own.filter(signal => signal.status === 'OPEN').length;
    const closedSignals = own.filter(signal => signal.status !== 'OPEN');
    const pnlRows = own.map(signal => getSignalPnl(signal, tickers.get(signal.symbol)?.price));
    const netPnl = pnlRows.reduce((sum, pnl) => sum + pnl, 0);
    const avgPnl = pnlRows.length ? netPnl / pnlRows.length : 0;
    const longSignals = own.filter(signal => signal.side === 'LONG');
    const shortSignals = own.filter(signal => signal.side === 'SHORT');
    const longNetPnl = longSignals.reduce((sum, signal) => sum + getSignalPnl(signal, tickers.get(signal.symbol)?.price), 0);
    const shortNetPnl = shortSignals.reduce((sum, signal) => sum + getSignalPnl(signal, tickers.get(signal.symbol)?.price), 0);
    const winRate = closedSignals.length ? (wins / closedSignals.length) * 100 : 0;
    return {
      strategyId: strategy.id,
      name: strategy.name,
      risk: strategy.risk,
      total: own.length,
      open,
      closed: closedSignals.length,
      wins,
      losses,
      winRate,
      netPnl,
      avgPnl,
      longCount: longSignals.length,
      shortCount: shortSignals.length,
      longNetPnl,
      shortNetPnl
    };
  });
}

function getRiskRewardMultiplier(rule: ShadowRuleProfile['minRiskReward'], customRiskReward: string) {
  const raw = rule === 'custom' ? customRiskReward : rule;
  const reward = Number(raw.split(':')[1] ?? '2');
  if (!Number.isFinite(reward) || reward <= 0) return 2;
  return reward;
}

function buildRejectedReasonItems(
  rules: ShadowRuleProfile,
  reasons: ReplayResult['rejectedReasons']
) {
  return [
    {
      label: `Execution Source ${rules.executionSource === 'best-single' ? 'Best Single Strategy' : rules.executionSource === 'top-2' ? 'Top 2 Strategies' : rules.executionSource === 'top-4' ? 'All Strategies' : 'Custom Strategy Selection'}`,
      value: reasons.executionSource
    },
    {
      label: `Allowed Direction ${rules.allowedDirection === 'both' ? 'Both' : rules.allowedDirection === 'long-only' ? 'Long Only' : 'Short Only'}`,
      value: reasons.directionFilter
    },
    {
      label: 'Symbol Already Open',
      value: reasons.duplicateSymbol
    },
    {
      label: `Risk Per Trade ${rules.riskPerTrade || '0'}%`,
      value: reasons.riskPerTrade
    },
    {
      label: `Open Trade Limit ${rules.maxTrades || '0'}`,
      value: reasons.maxTrades
    },
    {
      label: `Daily Loss Limit ${rules.dailyLoss || '0'}%`,
      value: reasons.dailyLossLimit
    },
    {
      label: `Minimum Risk/Reward ${rules.minRiskReward === 'custom' ? rules.customRiskReward : rules.minRiskReward}`,
      value: reasons.riskReward
    }
  ];
}

function formatFailedRuleLabel(rule: string) {
  if (rule === 'Execution Source') return 'Execution Source';
  if (rule === 'Allowed Direction') return 'Allowed Direction';
  if (rule === 'Symbol Already Open') return 'Symbol Already Open';
  if (rule === 'Open Trade Limit') return 'Open Trade Limit';
  if (rule === 'Daily Loss Limit %') return 'Daily Loss Limit';
  if (rule === 'Minimum Risk/Reward') return 'Minimum Risk/Reward';
  if (rule === 'Risk Per Trade %') return 'Risk Per Trade';
  if (rule === 'Trading Venue') return 'Trading Venue';
  if (rule === 'Kill Switch') return 'Kill Switch';
  return rule;
}

function simulatePortfolioReplay(
  signals: Signal[],
  tickers: Map<string, Ticker>,
  futuresTickers: Map<string, Ticker>,
  rules: ShadowRuleProfile,
  venueMode: ExecutionVenueMode
): ReplayResult {
  if (!rules.enabled) {
    return {
      tradeRows: [],
      rejectedTradeRows: [],
      closedPnl: 0,
      openPnl: 0,
      netPnl: 0,
      currentCapital: Math.max(0, Number(rules.capital) || 0),
      changePct: 0,
      openCount: 0,
      closedCount: 0,
      rejectedCount: 0,
      rejectedReasons: {
        executionSource: 0,
        directionFilter: 0,
        duplicateSymbol: 0,
        maxTrades: 0,
        dailyLossLimit: 0,
        riskReward: 0,
        riskPerTrade: 0
      },
      startingCapital: Math.max(0, Number(rules.capital) || 0)
    };
  }
  const now = Date.now();
  const replayStart = rules.replayMode === 'historical-replay'
      ? rules.replayRange === 'custom'
        ? new Date(`${rules.startDate}T00:00:00`).getTime()
        : getRangeStart(rules.replayRange)
      : rules.liveStartAt;
  const replayEnd = rules.replayMode === 'historical-replay'
    ? rules.replayRange === 'custom'
      ? new Date(`${rules.endDate}T23:59:59`).getTime()
      : now
    : Infinity;
  const startingCapital = Math.max(0, Number(rules.capital) || 0);
  const reserveRatio = Math.max(0, Math.min(100, Number(rules.reserveRatio) || 0));
  const maxTrades = Math.max(1, Number(rules.maxTrades) || 1);
  const riskPerTrade = Math.max(0, Number(rules.riskPerTrade) || 0);
  const dailyLossLimit = Math.max(0, Number(rules.dailyLoss) || 0);
  const maxStrategyExposure = Math.max(0, Math.min(100, Number(rules.maxStrategyExposure) || 0));
  const minRewardMultiple = getRiskRewardMultiplier(rules.minRiskReward, rules.customRiskReward);
  const marketPriceFor = (signal: Signal) => signal.market === 'futures'
    ? futuresTickers.get(signal.symbol)?.price
    : tickers.get(signal.symbol)?.price;
  const sortedSignals = signals
    .filter(signal => signal.openedAt >= replayStart && signal.openedAt <= replayEnd && (venueMode === 'both' || signal.market === venueMode))
    .sort((a, b) => a.openedAt - b.openedAt || a.id - b.id);
  const rankedStrategyIds = Array.from(sortedSignals.reduce((map, signal) => {
    const marketPrice = marketPriceFor(signal);
    const current = map.get(signal.strategyId) ?? { pnl: 0, count: 0 };
    current.pnl += getSignalPnl(signal, marketPrice);
    current.count += 1;
    map.set(signal.strategyId, current);
    return map;
  }, new Map<string, { pnl: number; count: number }>()).entries())
    .sort((a, b) => b[1].pnl - a[1].pnl || b[1].count - a[1].count || a[0].localeCompare(b[0]))
    .map(([strategyId]) => strategyId);
  const allowedStrategyIds = rules.executionSource === 'best-single'
    ? new Set(rankedStrategyIds.slice(0, 1))
    : rules.executionSource === 'top-2'
      ? new Set(rankedStrategyIds.slice(0, 2))
      : new Set(rankedStrategyIds);
  const activePositions: { id: number; symbol: string; releaseTime: number; allocatedCapital: number; strategyId: string; side: Side }[] = [];
  const strategyExposure = new Map<string, number>();
  const tradeRows: ReplayTradeRow[] = [];
  const rejectedTradeRows: RejectedTradeRow[] = [];
  let rejectedCount = 0;
  const rejectedReasons = {
    executionSource: 0,
    directionFilter: 0,
    duplicateSymbol: 0,
    maxTrades: 0,
    dailyLossLimit: 0,
    riskReward: 0,
    riskPerTrade: 0
  };
  let realizedPnl = 0;
  let currentCapital = startingCapital;

  const releasePositionsUntil = (time: number) => {
    for (let index = activePositions.length - 1; index >= 0; index--) {
      const position = activePositions[index];
      if (position.releaseTime > time) continue;
      activePositions.splice(index, 1);
      strategyExposure.set(position.strategyId, Math.max(0, (strategyExposure.get(position.strategyId) ?? 0) - position.allocatedCapital));
    }
  };

    for (const signal of sortedSignals) {
      releasePositionsUntil(signal.openedAt);
      const failedRules: string[] = [];
      if (allowedStrategyIds.size > 0 && !allowedStrategyIds.has(signal.strategyId)) {
        failedRules.push('Execution Source');
      }
      if (rules.allowedDirection === 'long-only' && signal.side !== 'LONG') {
        failedRules.push('Allowed Direction');
      }
      if (rules.allowedDirection === 'short-only' && signal.side !== 'SHORT') {
        failedRules.push('Allowed Direction');
      }
      if (signal.market === 'spot' && signal.side !== 'LONG') {
        failedRules.push('Allowed Direction');
      }
      if (activePositions.some(position => position.symbol === signal.symbol)) {
        failedRules.push('Symbol Already Open');
      }
      const availableCapital = Math.max(0, currentCapital * (1 - reserveRatio / 100) - activePositions.reduce((sum, position) => sum + position.allocatedCapital, 0));
        if (activePositions.length >= maxTrades) {
          failedRules.push('Open Trade Limit');
        }
      if (dailyLossLimit > 0 && currentCapital <= startingCapital * (1 - dailyLossLimit / 100)) {
        failedRules.push('Daily Loss Limit %');
      }
      const requiredRewardMultiple = signal.riskPct > 0 ? signal.expectedProfitPct / signal.riskPct : Infinity;
      if (requiredRewardMultiple < minRewardMultiple) {
        failedRules.push('Minimum Risk/Reward');
      }
      const strategyCap = currentCapital * (maxStrategyExposure / 100);
      const currentStrategyExposure = strategyExposure.get(signal.strategyId) ?? 0;
      const riskSizedCapital = signal.riskPct > 0 ? (currentCapital * (riskPerTrade / 100)) / (signal.riskPct / 100) : availableCapital / maxTrades;
      const slotCapital = availableCapital / Math.max(1, maxTrades - activePositions.length);
      const cappedStrategyCapital = Math.max(0, strategyCap - currentStrategyExposure) || availableCapital;
      const methodSizedCapital = rules.allocationMethod === 'equal' ? slotCapital : riskSizedCapital;
      const allocatedCapital = Math.max(0, Math.min(availableCapital, methodSizedCapital, cappedStrategyCapital));
      if (signal.riskPct > 0 && riskSizedCapital <= 0) {
        failedRules.push('Risk Per Trade %');
      }

      if (failedRules.length > 0) {
        const uniqueFailedRules = Array.from(new Set(failedRules));
        rejectedCount += 1;
        rejectedTradeRows.push({ ...signal, failedRules: uniqueFailedRules });
        for (const rule of uniqueFailedRules) {
          if (rule === 'Execution Source') rejectedReasons.executionSource += 1;
          if (rule === 'Allowed Direction') rejectedReasons.directionFilter += 1;
          if (rule === 'Symbol Already Open') rejectedReasons.duplicateSymbol += 1;
            if (rule === 'Open Trade Limit') rejectedReasons.maxTrades += 1;
          if (rule === 'Daily Loss Limit %') rejectedReasons.dailyLossLimit += 1;
          if (rule === 'Minimum Risk/Reward') rejectedReasons.riskReward += 1;
          if (rule === 'Risk Per Trade %') rejectedReasons.riskPerTrade += 1;
        }
        continue;
      }

    const marketPrice = marketPriceFor(signal);
    const pnl = getSignalPnl(signal, marketPrice);
    const capitalImpact = allocatedCapital * (pnl / 100);
    const tradeRow: ReplayTradeRow = {
      ...signal,
      pnl,
      marketPrice,
      capitalImpact,
      allocatedCapital,
      isCurrentlyOpen: false
    };
    tradeRows.push(tradeRow);

    if (signal.status === 'OPEN') {
      const releaseTime = signal.plannedExitAt || signal.closedAt || Infinity;
      activePositions.push({
        id: signal.id,
        symbol: signal.symbol,
        releaseTime,
        allocatedCapital,
        strategyId: signal.strategyId,
        side: signal.side
      });
      strategyExposure.set(signal.strategyId, currentStrategyExposure + allocatedCapital);
      continue;
    }

    realizedPnl += capitalImpact;
    currentCapital = startingCapital + realizedPnl;
  }

  const evaluationTime = rules.replayMode === 'historical-replay' ? Math.min(replayEnd, now) : now;
  releasePositionsUntil(evaluationTime);
  const activePositionIds = new Set(activePositions.map(position => position.id));
  const finalizedTradeRows = tradeRows.map(row => ({
    ...row,
    isCurrentlyOpen: activePositionIds.has(row.id)
  }));
  const closedPnl = finalizedTradeRows.filter(row => !row.isCurrentlyOpen).reduce((sum, row) => sum + row.capitalImpact, 0);
  const openPnl = finalizedTradeRows.filter(row => row.isCurrentlyOpen).reduce((sum, row) => sum + row.capitalImpact, 0);
  const netPnl = closedPnl + openPnl;
  const endingCapital = startingCapital + netPnl;
    return {
      tradeRows: finalizedTradeRows.sort((a, b) => signalTimestamp(b) - signalTimestamp(a)),
      rejectedTradeRows: rejectedTradeRows.sort((a, b) => signalTimestamp(b) - signalTimestamp(a)),
      closedPnl,
    openPnl,
    netPnl,
      currentCapital: endingCapital,
      changePct: startingCapital > 0 ? (netPnl / startingCapital) * 100 : 0,
      openCount: finalizedTradeRows.filter(row => row.isCurrentlyOpen).length,
      closedCount: finalizedTradeRows.filter(row => !row.isCurrentlyOpen).length,
      rejectedCount,
      rejectedReasons,
      startingCapital
    };
  }

function buildTimeframeInsights(signals: Signal[], strategies: { id: string; name: string; risk: Risk }[], tickers: Map<string, Ticker>) {
  return allTimeframes.map(timeframe => {
    const rows = buildInsightRows(signals.filter(signal => signal.timeframe === timeframe), strategies, tickers);
    return {
      timeframe,
      top: rows.sort((a, b) => b.winRate - a.winRate || b.closed - a.closed || b.total - a.total)[0] ?? null
    };
  });
}


// Maps accepted rows to the backtest trade shape; capital compounds in close order (units of 100).
function signalRowsToTradeViews(rows: SignalTradeRow[]): BacktestTradeView[] {
  const closedInOrder = rows.filter(row => row.status !== 'OPEN').sort((a, b) => (a.closedAt ?? a.openedAt) - (b.closedAt ?? b.openedAt));
  const capitalAfter = new Map<string, number>();
  let factor = 1;
  for (const row of closedInOrder) {
    factor *= 1 + row.pnl / 100;
    capitalAfter.set(String(row.id), factor);
  }
  return [...rows].sort((a, b) => a.openedAt - b.openedAt).map(row => {
    const closed = row.status !== 'OPEN';
    const exitTime = closed ? (row.closedAt ?? row.openedAt) : Date.now();
    return {
      key: String(row.id),
      symbol: row.symbol,
      timeframe: row.timeframe,
      entryTime: row.openedAt,
      exitTime,
      entry: row.entry,
      exit: closed ? (row.exitPrice ?? row.entry) : (row.marketPrice ?? row.entry),
      stop: row.stopLoss,
      target: row.takeProfit,
      exitReason: closed ? (row.status === 'WIN' ? 'target' : 'stop') : 'open',
      bars: exitTime - row.openedAt,
      netPct: row.pnl,
      capital: 100 * (capitalAfter.get(String(row.id)) ?? factor),
    };
  });
}

// One demo profile: run control, settings in backtest order, summary cards and the backtest-style trade table.
function DemoProfileView({ name, pageId, account, rows: allRows, settings, onSettingsChange, stats }: { name: string; pageId: string; account: DemoAccountView | undefined; rows: SignalTradeRow[]; settings: DemoProfileSettings; onSettingsChange: (patch: Partial<DemoProfileSettings>) => void; stats: Stat[] }) {
  const [chart, setChart] = useState<{ trades: BacktestTradeView[]; focus: BacktestTradeView | null; timeframe: BacktestTimeframe } | null>(null);
  const [universe, setUniverse] = useState<string[]>([]);
  useEffect(() => {
    api<{ universe: string[] }>('/api/backtest/strategies')
      .then(data => setUniverse(data.universe ?? []))
      .catch(() => setUniverse([]));
  }, []);
  // The table and figures below follow the market filter; capital and totals stay on the whole page.
  const [marketFilter, setMarketFilter] = useState<'all' | 'spot' | 'futures'>('all');
  const rows = allRows.filter(row => marketFilter === 'all' || row.market === marketFilter);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState('');
  const running = settings.runs.length > 0 && settings.runs[settings.runs.length - 1].to === undefined;
  const lastRun = settings.runs[settings.runs.length - 1];
  const toggleRun = () => {
    if (running) {
      onSettingsChange({ runs: settings.runs.map((run, index, all) => index === all.length - 1 ? { ...run, to: Date.now() } : run) });
    } else {
      onSettingsChange({ runs: [...settings.runs, { from: Date.now() }] });
    }
  };
  const views = useMemo(() => signalRowsToTradeViews(rows), [rows]);
  const closedRows = rows.filter(row => row.status !== 'OPEN');
  const openRows = rows.filter(row => row.status === 'OPEN');
  const wins = closedRows.filter(row => row.pnl >= 0).length;
  const best = rows.reduce<SignalTradeRow | null>((top, row) => !top || row.pnl > top.pnl ? row : top, null);
  const worst = rows.reduce<SignalTradeRow | null>((low, row) => !low || row.pnl < low.pnl ? row : low, null);
  const uniqueTimeframes = [...new Set(views.map(view => view.timeframe))];
  const sharedTimeframe = uniqueTimeframes.length === 1 ? uniqueTimeframes[0] as BacktestTimeframe : null;
  const starting = account?.startingUsdt ?? DEMO_CAPITAL_USDT;
  const balance = account?.balanceUsdt ?? starting;
  const equity = account?.equityUsdt ?? starting;
  const openUsd = account?.openPnlUsdt ?? 0;
  const openPct = balance > 0 ? openUsd / balance * 100 : 0;
  const closedUsd = balance - starting;
  const closedPct = closedUsd / starting * 100;
  const netUsd = equity - starting;
  const netPct = netUsd / starting * 100;
  const signedPct = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)}%`;
  const signedUsd = (value: number) => `${value >= 0 ? '+' : ''}${value.toFixed(2)} USDT`;
  const coinOptions = universe.length ? universe : [...new Set(rows.map(row => row.symbol))].sort();
  const runReset = async () => {
    setResetBusy(true);
    setResetError('');
    try {
      await api<{ ok: boolean }>(`/api/demo/accounts/${encodeURIComponent(pageId)}/reset`, { method: 'POST' });
      // Settings go back to defaults on this page, without reloading the app.
      onSettingsChange({ ...defaultDemoProfileSettings, venue: settings.venue, leverage: settings.venue === 'spot' ? 1 : 3 });
      setResetOpen(false);
      setResetBusy(false);
    } catch (error) {
      setResetError(error instanceof Error ? error.message : 'Reset failed.');
      setResetBusy(false);
    }
  };
  return <section className="demo-profile">
    {resetOpen && <div className="confirm-overlay" role="dialog" aria-modal="true">
      <div className="theme-modal confirm-modal">
        <header>
          <div>
            <span className="eyebrow">Sensitive Action</span>
            <h3>{`Delete all ${rows.length} trades in ${name}?`}</h3>
          </div>
          <button type="button" onClick={() => setResetOpen(false)}>Close</button>
        </header>
        <p>This permanently deletes this page's paper trades, resets its capital to 1,000 USDT and its settings to the defaults. Other pages and real Binance trades are not affected. This cannot be undone.</p>
        {resetError && <p className="bad">{resetError}</p>}
        <div className="confirm-modal-actions">
          <button type="button" className="ghost" onClick={() => setResetOpen(false)} disabled={resetBusy}>Cancel</button>
          <button type="button" className="danger" onClick={() => void runReset()} disabled={resetBusy}>{resetBusy ? 'Deleting...' : 'Delete'}</button>
        </div>
      </div>
    </div>}
    <div className="demo-profile-head">
      <div>
        <span className="demo-profile-kicker">Demo profile</span>
        <h2>{name}</h2>
      </div>
      <div className="demo-run-control">
        <span className={`demo-run-status ${running ? 'live' : ''}`}>{running ? `Running since ${backtestDate(lastRun.from)}` : 'Stopped'}</span>
        <button type="button" className={`demo-run-button ${running ? 'stop' : ''}`} onClick={toggleRun}>{running ? 'Stop demo' : 'Run demo'}</button>
        <button type="button" className="demo-reset-button" disabled={rows.length === 0} title={rows.length === 0 ? 'No trades to delete' : 'Delete this page\'s trades and reset its settings'} onClick={() => setResetOpen(true)}>Reset profile</button>
      </div>
    </div>
    <section className="demo-settings-panel">
      <div className="demo-settings-head">
        <div>
          <span>Total Demo Capital</span>
          <strong>{`${equity.toFixed(2)} USDT`}</strong>
          <small className={netUsd >= 0 ? 'good' : 'bad'}>{`${signedUsd(netUsd)} · ${signedPct(netPct)}`}</small>
        </div>
        <small className="demo-settings-note">{`${settings.venue === 'futures' ? `Futures ${settings.leverage}x` : 'Spot'} page · starts at ${starting.toLocaleString('en-US')} USDT · one open trade at a time, full capital per trade`}</small>
      </div>
      <div className="backtest-form">
        <AutoTradeOptionDropdown<'single' | 'all'> label="Coins" value={settings.scope} options={[{ value: 'single', label: 'One coin' }, { value: 'all', label: 'All coins' }]} onChange={scope => onSettingsChange({ scope })} />

        {settings.venue !== 'spot' && <AutoTradeOptionDropdown<string> label="Leverage" value={String(settings.leverage)} options={[1, 2, 3, 5, 10, 15, 20].map(value => ({ value: String(value), label: `${value}x` }))} onChange={leverage => onSettingsChange({ leverage: Number(leverage) })} />}
        {settings.scope === 'single'
          ? <BacktestSymbolPicker value={settings.coins[0] ?? 'BTCUSDT'} options={coinOptions} onChange={symbol => onSettingsChange({ coins: [symbol] })} />
          : <BacktestCoinsPicker coins={coinOptions} />}

        <BacktestMultiSelect<string> label="Strategies" options={stats.map(item => ({ value: item.strategyId, label: item.name }))} selected={settings.strategyIds} onChange={strategyIds => onSettingsChange({ strategyIds })} allLabel="All strategies" />
      </div>
    </section>
    {new Set(allRows.map(row => row.market)).size > 1 && <div className="th-tabs demo-market-tabs">
      <button type="button" className={marketFilter === 'all' ? 'on' : ''} onClick={() => setMarketFilter('all')}>All</button>
      <button type="button" className={marketFilter === 'spot' ? 'on' : ''} onClick={() => setMarketFilter('spot')}>Spot</button>
      <button type="button" className={marketFilter === 'futures' ? 'on' : ''} onClick={() => setMarketFilter('futures')}>Futures</button>
    </div>}
    <div className="backtest-result">
      <div className="backtest-cards demo-cards">
        <article><span>Trades</span><strong>{rows.length}</strong></article>
        <article><span>Wins / Losses</span><strong><b className="good">{wins}</b> / <b className="bad">{closedRows.length - wins}</b></strong></article>
        <article><span>Open trades</span><strong>{openRows.length}</strong></article>
        <article><span>Open PnL</span><strong className={openUsd >= 0 ? 'good' : 'bad'}>{`${signedPct(openPct)} · ${signedUsd(openUsd)}`}</strong></article>
        <article><span>Closed PnL</span><strong className={closedUsd >= 0 ? 'good' : 'bad'}>{`${signedPct(closedPct)} · ${signedUsd(closedUsd)}`}</strong></article>
        <article><span>Net PnL</span><strong className={netUsd >= 0 ? 'good' : 'bad'}>{`${signedPct(netPct)} · ${signedUsd(netUsd)}`}</strong></article>
        <article><span>Best trade</span><strong className="good">{best ? `${best.symbol} ${backtestPct(best.pnl)}` : '-'}</strong></article>
        <article><span>Worst trade</span><strong className="bad">{worst ? `${worst.symbol} ${backtestPct(worst.pnl)}` : '-'}</strong></article>
      </div>
    </div>
    <BacktestTradesDetail
      trades={views}
      total={views.length}
      loading={false}
      error=""
      stepMs={1}
      base={starting}
      onChart={trade => setChart({ trades: [trade], focus: trade, timeframe: (trade.timeframe ?? '1m') as BacktestTimeframe })}
      onChartAll={sharedTimeframe ? () => setChart({ trades: views, focus: null, timeframe: sharedTimeframe }) : undefined}
      onExport={list => downloadTradeCsv(list, 1, starting)}
    />
    {chart && <BacktestChartModal trades={chart.trades} timeframe={chart.timeframe} focus={chart.focus} onClose={() => setChart(null)} />}
  </section>;
}

function downloadTradeCsv(list: BacktestTradeView[], stepMs: number, base: number) {
  const lines = [
    'Coin,Entry time,Exit time,Entry,Exit,Exit reason,Duration (min),Net %,Capital (USDT)',
    ...list.map(trade => [trade.symbol, backtestDate(trade.entryTime), backtestDate(trade.exitTime), trade.entry, trade.exit, BACKTEST_REASON[trade.exitReason] ?? trade.exitReason, Math.round(trade.bars * stepMs / 60000), trade.netPct.toFixed(4), (trade.capital * base / 100).toFixed(4)].join(','))
  ];
  const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'demo-trades.csv';
  link.click();
  URL.revokeObjectURL(url);
}

function PerformanceChart({
  stats,
  signals,
  tickers,
  futuresTickers,
  notifications,
  compact = false,
  commandRange,
  onCommandRangeChange,
  commandCustomFrom,
  commandCustomTo,
  onCommandCustomFromChange,
  onCommandCustomToChange,
  selected,
  dashboardView,
  simulationLedgerId: pageLedgerId = 'all-strategies',
  demoSettings,
  demoAccounts,
  onDemoSettingsChange,
  demoPageMarket = 'spot',
  onDemoPageMarketChange
}: {
  stats: Stat[];
  signals: Signal[];
  tickers: Map<string, Ticker>;
  futuresTickers: Map<string, Ticker>;
  notifications: Notification[];
  compact?: boolean;
  commandRange?: PerformanceRange;
  onCommandRangeChange?: (value: PerformanceRange) => void;
  commandCustomFrom?: string;
  commandCustomTo?: string;
  onCommandCustomFromChange?: (value: string) => void;
  onCommandCustomToChange?: (value: string) => void;
  selected?: Set<string>;
  dashboardView?: 'ledger' | 'performance' | 'notifications';
  simulationLedgerId?: SimulationLedgerId;
  demoSettings?: DemoSettingsMap;
  demoAccounts?: DemoAccountView[];
  onDemoSettingsChange?: (id: SimulationExperimentId, next: DemoProfileSettings) => void;
  demoPageMarket?: 'spot' | 'futures';
  onDemoPageMarketChange?: (market: 'spot' | 'futures') => void;
}) {
  // The page's market decides which demo account (demo-N Spot or demo-fN Futures) the page shows.
  const simulationLedgerId = pageLedgerId === 'all-strategies' ? pageLedgerId : demoMarketIdOf(pageLedgerId, demoPageMarket);
  const performanceCommandRef = useRef<HTMLElement | null>(null);
  const tradeLedgerRef = useRef<HTMLDivElement | null>(null);
  const [selectedStrategyId, setSelectedStrategyId] = useState('all');
  const [ledgerStatusFilter, setLedgerStatusFilter] = useState<'all' | 'open' | 'closed' | 'win' | 'loss'>('all');
  const [ledgerSideFilter, setLedgerSideFilter] = useState<'all' | 'long' | 'short'>('all');
  const [ledgerMarketFilter, setLedgerMarketFilter] = useState<'all' | 'spot' | 'futures'>('all');
  const [ledgerTimeframeFilter, setLedgerTimeframeFilter] = useState<'all' | Timeframe>('all');
  const [ledgerTradeQuery, setLedgerTradeQuery] = useState('');
  const [rejectedLedgerTradeQuery, setRejectedLedgerTradeQuery] = useState('');
  const [ledgerSimulationSettings, setLedgerSimulationSettings] = useState<LedgerSimulationSettings | null>(null);
  const [ledgerSimulationDraft, setLedgerSimulationDraft] = useState<LedgerSimulationSettings | null>(null);
  const [ledgerSimulationSnapshot, setLedgerSimulationSnapshot] = useState<LedgerSimulationSnapshot | null>(null);
  const [ledgerNumberInputs, setLedgerNumberInputs] = useState<Partial<Record<LedgerNumberField, string>>>({});
  const [ledgerSimulationSaving, setLedgerSimulationSaving] = useState(false);
  const [chartTrade, setChartTrade] = useState<TradeChartTrade | null>(null);
  const [ledgerRange, setLedgerRange] = useState<PerformanceRange>('all');
  const [ledgerCustomFrom, setLedgerCustomFrom] = useState(() => toDateInput(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const [ledgerCustomTo, setLedgerCustomTo] = useState(() => toDateInput(Date.now()));
  const [focusedTradeId, setFocusedTradeId] = useState<number | null>(null);
  const [performanceRange, setPerformanceRange] = useState<PerformanceRange>('24h');
  const [customFrom, setCustomFrom] = useState(() => toDateInput(Date.now() - 7 * 24 * 60 * 60 * 1000));
  const [customTo, setCustomTo] = useState(() => toDateInput(Date.now()));
  const ledgerScrollRef = useRef<HTMLDivElement | null>(null);
  const handledFocusedTradeIdRef = useRef<number | null>(null);
  const [ledgerScrollTop, setLedgerScrollTop] = useState(0);
  const [rejectedLedgerScrollTop, setRejectedLedgerScrollTop] = useState(0);
  const [ledgerViewportHeight, setLedgerViewportHeight] = useState(560);
  const effectiveCommandRange = commandRange ?? performanceRange;
  const setEffectiveCommandRange = onCommandRangeChange ?? setPerformanceRange;
  const effectiveCommandCustomFrom = commandCustomFrom ?? customFrom;
  const effectiveCommandCustomTo = commandCustomTo ?? customTo;
  const setEffectiveCommandCustomFrom = onCommandCustomFromChange ?? setCustomFrom;
  const setEffectiveCommandCustomTo = onCommandCustomToChange ?? setCustomTo;
  const showPerformance = !dashboardView || dashboardView === 'performance';
  const showLedger = !dashboardView || dashboardView === 'ledger';
  const showNotifications = !dashboardView || dashboardView === 'notifications';
  const commandRangeStart = effectiveCommandRange === 'custom'
    ? new Date(`${effectiveCommandCustomFrom}T00:00:00`).getTime() || 0
    : getRangeStart(effectiveCommandRange);
  const commandRangeEnd = effectiveCommandRange === 'custom'
    ? new Date(`${effectiveCommandCustomTo}T23:59:59.999`).getTime() || Date.now()
    : Date.now();
  useEffect(() => {
    let cancelled = false;
    const showDefaultLedgerSimulation = () => {
      setLedgerSimulationSettings(current => current ?? defaultLedgerSimulationSettings);
      setLedgerSimulationDraft(current => current ?? defaultLedgerSimulationSettings);
      setLedgerSimulationSnapshot(current => current ?? defaultLedgerSimulationSnapshot());
    };
    const loadLedgerSimulation = () => {
      api<{ settings: LedgerSimulationSettings; snapshot: LedgerSimulationSnapshot }>('/api/ledger-simulation')
        .then(response => {
          if (cancelled) return;
          setLedgerSimulationSettings(response.settings);
          setLedgerSimulationDraft(current => current === defaultLedgerSimulationSettings ? response.settings : current ?? response.settings);
          setLedgerSimulationSnapshot(response.snapshot);
        })
        .catch(() => {
          if (!cancelled) showDefaultLedgerSimulation();
        });
    };
    showDefaultLedgerSimulation();
    loadLedgerSimulation();
    const timer = window.setInterval(loadLedgerSimulation, 15000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);
  const commandSignals = useMemo(() => signals.filter(signal => {
    const stamp = rangeSignalTimestamp(signal);
    return stamp >= commandRangeStart && stamp <= commandRangeEnd;
  }), [signals, commandRangeStart, commandRangeEnd]);
  const rangeStart = performanceRange === 'custom'
    ? new Date(`${customFrom}T00:00:00`).getTime() || 0
    : getRangeStart(performanceRange);
  const rangeEnd = performanceRange === 'custom'
    ? new Date(`${customTo}T23:59:59.999`).getTime() || Date.now()
    : Date.now();
  const rangedSignals = useMemo(() => signals.filter(signal => {
    const stamp = rangeSignalTimestamp(signal);
    return stamp >= rangeStart && stamp <= rangeEnd;
  }), [signals, rangeStart, rangeEnd]);
  const strategyCatalog = useMemo(() => {
    return stats
      .map(item => ({ id: item.strategyId, name: item.name, risk: item.risk }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [stats]);
  const strategyRiskMap = useMemo(() => new Map(stats.map(item => [item.strategyId, item.risk])), [stats]);
  const selectedStats = selectedStrategyId === 'all' ? null : stats.find(item => item.strategyId === selectedStrategyId);
  const performanceSignals = selectedStrategyId === 'all'
    ? commandSignals
    : commandSignals.filter(signal => signal.strategyId === selectedStrategyId);
  const insightRows = useMemo(() => buildInsightRows(commandSignals, strategyCatalog, tickers)
    .sort((a, b) => b.winRate - a.winRate || b.closed - a.closed || b.open - a.open || a.name.localeCompare(b.name)), [commandSignals, strategyCatalog, tickers]);
  const timeframeInsights = useMemo(() => buildTimeframeInsights(rangedSignals, strategyCatalog, tickers), [rangedSignals, strategyCatalog, tickers]);
  const scopedInsights = selectedStrategyId === 'all' ? insightRows : insightRows.filter(row => row.strategyId === selectedStrategyId);
  const rangedPortfolioTotals = insightRows.reduce((acc, item) => ({
    total: acc.total + item.total,
    open: acc.open + item.open,
    wins: acc.wins + item.wins,
    losses: acc.losses + item.losses
  }), { total: 0, open: 0, wins: 0, losses: 0 });
  const ledgerRangeStart = ledgerRange === 'custom'
    ? new Date(`${ledgerCustomFrom}T00:00:00`).getTime() || 0
    : getRangeStart(ledgerRange);
  const ledgerRangeEnd = ledgerRange === 'custom'
    ? new Date(`${ledgerCustomTo}T23:59:59.999`).getTime() || Date.now()
    : Date.now();
  const ledgerRangeSignals = useMemo(() => signals.filter(signal => {
    const stamp = rangeSignalTimestamp(signal);
    return stamp >= ledgerRangeStart && stamp <= ledgerRangeEnd;
  }), [signals, ledgerRangeStart, ledgerRangeEnd]);
  const activeDemoSettings = useMemo(() => simulationLedgerId === 'all-strategies' ? null : demoSettingsFor(demoSettings, simulationLedgerId), [demoSettings, simulationLedgerId]);
  const updateDemoSettings = (patch: Partial<DemoProfileSettings>) => {
    if (!activeDemoSettings || simulationLedgerId === 'all-strategies') return;
    onDemoSettingsChange?.(simulationLedgerId, { ...activeDemoSettings, ...patch });
  };
  const experimentLedgerRangeSignals = useMemo(() => ledgerRangeSignals.filter(signal => simulationExperimentSignalMatches(signal, activeDemoSettings ?? undefined)), [ledgerRangeSignals, activeDemoSettings]);
  const filterScopeSignals = useMemo(() => experimentLedgerRangeSignals.filter(signal => signal.ledgerSimulationStatus !== 'rejected' && signal.ledgerPnlEligible !== false), [experimentLedgerRangeSignals]);
  const filterCounts = useMemo(() => getSignalFilterCounts(filterScopeSignals, ledgerStatusFilter, ledgerSideFilter), [filterScopeSignals, ledgerStatusFilter, ledgerSideFilter]);
  const ledgerSignals = useMemo(() => experimentLedgerRangeSignals.filter(signal => {
    const marketMatches = ledgerMarketFilter === 'all' ? true : (signal.market ?? 'spot') === ledgerMarketFilter;
    return statusMatches(signal, ledgerStatusFilter)
      && sideMatches(signal, ledgerSideFilter)
      && marketMatches
      && (ledgerTimeframeFilter === 'all' || signal.timeframe === ledgerTimeframeFilter);
  }), [experimentLedgerRangeSignals, ledgerStatusFilter, ledgerSideFilter, ledgerMarketFilter, ledgerTimeframeFilter]);
  const tradeRows = useMemo(() => ledgerSignals.map(signal => {
    const liveMarketPrice = signal.market === 'futures' ? futuresTickers.get(signal.symbol)?.price : tickers.get(signal.symbol)?.price;
    const exitPrice = signal.status === 'OPEN'
      ? undefined
      : signal.closePrice ?? (signal.status === 'WIN' ? signal.takeProfit : signal.status === 'LOSS' ? signal.stopLoss : undefined);
    const marketPrice = signal.status === 'OPEN' ? liveMarketPrice : exitPrice;
    const grossPnl = getSignalPnl(signal, marketPrice);
    const row = {
      ...signal,
      marketPrice,
      liveMarketPrice,
      exitPrice,
      label: formatTradeLabel(signal.id),
      pnl: grossPnl,
      grossPnl,
      pnlLabel: formatSignedPct(grossPnl)
    };
    const pnl = getTradeRowNetPnlPct(row);
    return { ...row, pnl, pnlLabel: formatSignedPct(pnl) };
  }), [ledgerSignals, tickers, futuresTickers]);
  const acceptedBaseRows = useMemo(() => tradeRows.filter(row => row.ledgerSimulationStatus !== 'rejected' && row.ledgerPnlEligible !== false), [tradeRows]);
  const rejectedBaseRows = useMemo(() => tradeRows.filter(row => row.ledgerSimulationStatus === 'rejected' || row.ledgerPnlEligible === false), [tradeRows]);
  const acceptedTradeRows = useMemo(() => acceptedBaseRows.filter(row => tradeSearchMatches(row, ledgerTradeQuery)), [acceptedBaseRows, ledgerTradeQuery]);
  const rejectedTradeRows = useMemo(() => rejectedBaseRows.filter(row => tradeSearchMatches(row, rejectedLedgerTradeQuery)), [rejectedBaseRows, rejectedLedgerTradeQuery]);
  const metricRows = acceptedBaseRows;
  const bestTrade = useMemo(() => metricRows.reduce<SignalTradeRow | null>((best, row) => !best || row.pnl > best.pnl ? row : best, null), [metricRows]);
  const worstTrade = useMemo(() => metricRows.reduce<SignalTradeRow | null>((worst, row) => !worst || row.pnl < worst.pnl ? row : worst, null), [metricRows]);
  const ledgerStats = useMemo(() => ({
    winCount: metricRows.filter(row => row.status === 'WIN').length,
    lossCount: metricRows.filter(row => row.status === 'LOSS').length,
    openCount: metricRows.filter(row => row.status === 'OPEN').length,
    longCount: metricRows.filter(row => row.side === 'LONG').length,
    shortCount: metricRows.filter(row => row.side === 'SHORT').length,
    spotCount: metricRows.filter(row => row.market === 'spot').length,
    futuresCount: metricRows.filter(row => row.market === 'futures').length
  }), [metricRows]);
  const metricPnlCards = useMemo(() => summarizeTradeRowPnl(metricRows), [metricRows]);
  const acceptedLedgerPnlCards = useMemo(() => summarizeTradeRowPnl(acceptedTradeRows), [acceptedTradeRows]);
  const activeSimulationExperiment = { name: `Demo Trading ${pageLedgerId.replace('demo-', '')}` };
  const hasExperimentSimulationControls = simulationLedgerId !== 'all-strategies';
  const performanceRows = useMemo(() => performanceSignals.map(signal => {
    const marketPrice = tickers.get(signal.symbol)?.price;
    return { pnl: getSignalPnl(signal, marketPrice) };
  }), [performanceSignals, tickers]);
  const selectedInsight = selectedStrategyId === 'all' ? null : insightRows.find(item => item.strategyId === selectedStrategyId) ?? null;
  const closedCount = selectedInsight ? selectedInsight.closed : rangedPortfolioTotals.wins + rangedPortfolioTotals.losses;
  const openCount = selectedInsight ? selectedInsight.open : rangedPortfolioTotals.open;
  const avgPnl = performanceRows.length ? performanceRows.reduce((sum, row) => sum + row.pnl, 0) / performanceRows.length : 0;
  const selectedName = selectedInsight?.name ?? selectedStats?.name ?? 'All Strategies';
  const wins = selectedInsight ? selectedInsight.wins : rangedPortfolioTotals.wins;
  const losses = selectedInsight ? selectedInsight.losses : rangedPortfolioTotals.losses;
  const winRate = wins + losses ? Math.round((wins / (wins + losses)) * 100) : 0;
  useEffect(() => {
    if (focusedTradeId == null) return;
    if (handledFocusedTradeIdRef.current === focusedTradeId) return;
    const targetIndex = acceptedTradeRows.findIndex(row => row.id === focusedTradeId);
    if (targetIndex === -1) return;
    handledFocusedTradeIdRef.current = focusedTradeId;
    tradeLedgerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const list = ledgerScrollRef.current;
    if (!list) return;
    const visibleRows = 4;
    const desiredRowSlot = 0;
    const maxStartIndex = Math.max(0, acceptedTradeRows.length - visibleRows);
    const startIndex = Math.min(maxStartIndex, Math.max(0, targetIndex - desiredRowSlot));
    const estimatedTop = startIndex * ledgerRowHeight;
    list.scrollTo({ top: estimatedTop, behavior: 'auto' });
    setLedgerScrollTop(estimatedTop);

    let frameId = 0;
    let attempt = 0;
    const maxAttempts = 8;
    const alignFocusedRow = () => {
      const row = document.getElementById(`trade-row-${focusedTradeId}`) as HTMLTableRowElement | null;
      if (!row) {
        if (attempt < maxAttempts) {
          attempt += 1;
          frameId = window.requestAnimationFrame(alignFocusedRow);
        }
        return;
      }

      const rowTop = row.offsetTop;
      const desiredTop = Math.max(0, rowTop - (desiredRowSlot * ledgerRowHeight));
      if (Math.abs(list.scrollTop - desiredTop) > 1) {
        list.scrollTo({ top: desiredTop, behavior: 'smooth' });
        setLedgerScrollTop(desiredTop);
      }
    };
    frameId = window.requestAnimationFrame(alignFocusedRow);

    const timer = window.setTimeout(() => {
      setFocusedTradeId(current => current === focusedTradeId ? null : current);
      if (handledFocusedTradeIdRef.current === focusedTradeId) handledFocusedTradeIdRef.current = null;
    }, 15000);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(timer);
    };
  }, [focusedTradeId, acceptedTradeRows, ledgerViewportHeight]);
  useEffect(() => {
    const updateHeight = () => setLedgerViewportHeight(ledgerScrollRef.current?.clientHeight ?? 560);
    updateHeight();
    window.addEventListener('resize', updateHeight);
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  const ledgerRowHeight = 56;
  const ledgerOverscan = 8;
  const visibleLedgerCount = Math.max(18, Math.ceil(ledgerViewportHeight / ledgerRowHeight) + ledgerOverscan * 2);
  const visibleLedgerStart = Math.max(0, Math.floor(ledgerScrollTop / ledgerRowHeight) - ledgerOverscan);
  const visibleLedgerEnd = Math.min(acceptedTradeRows.length, visibleLedgerStart + visibleLedgerCount);
  const visibleAcceptedTradeRows = useMemo(() => acceptedTradeRows.slice(visibleLedgerStart, visibleLedgerEnd), [acceptedTradeRows, visibleLedgerStart, visibleLedgerEnd]);
  const ledgerTopSpacerHeight = visibleLedgerStart * ledgerRowHeight;
  const ledgerBottomSpacerHeight = Math.max(0, (acceptedTradeRows.length - visibleLedgerEnd) * ledgerRowHeight);
  const visibleRejectedStart = Math.max(0, Math.floor(rejectedLedgerScrollTop / ledgerRowHeight) - ledgerOverscan);
  const visibleRejectedEnd = Math.min(rejectedTradeRows.length, visibleRejectedStart + visibleLedgerCount);
  const visibleRejectedTradeRows = useMemo(() => rejectedTradeRows.slice(visibleRejectedStart, visibleRejectedEnd), [rejectedTradeRows, visibleRejectedStart, visibleRejectedEnd]);
  const rejectedLedgerTopSpacerHeight = visibleRejectedStart * ledgerRowHeight;
  const rejectedLedgerBottomSpacerHeight = Math.max(0, (rejectedTradeRows.length - visibleRejectedEnd) * ledgerRowHeight);
  const resetLedgerScroll = () => {
    ledgerScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    setLedgerScrollTop(0);
    setRejectedLedgerScrollTop(0);
  };

  useEffect(() => {
    setFocusedTradeId(null);
    resetLedgerScroll();
  }, [simulationLedgerId]);

  const focusTrade = (tradeId: number | null) => {
    setLedgerStatusFilter('all');
    setLedgerSideFilter('all');
    setLedgerScrollTop(0);
    handledFocusedTradeIdRef.current = null;
    setFocusedTradeId(tradeId);
  };
  const cycleLedgerOutcomeFilter = () => {
    setFocusedTradeId(null);
    setLedgerStatusFilter(prev => prev === 'all' ? 'win' : prev === 'win' ? 'loss' : 'all');
    resetLedgerScroll();
  };
  const cycleLedgerSideFilter = () => {
    setFocusedTradeId(null);
    setLedgerSideFilter(prev => prev === 'all' ? 'long' : prev === 'long' ? 'short' : 'all');
    resetLedgerScroll();
  };
  const cycleLedgerMarketFilter = () => {
    setFocusedTradeId(null);
    setLedgerMarketFilter(prev => prev === 'all' ? 'spot' : prev === 'spot' ? 'futures' : 'all');
    resetLedgerScroll();
  };
  const cycleLedgerTimeframeFilter = () => {
    setFocusedTradeId(null);
    setLedgerTimeframeFilter(prev => {
      const options: ('all' | Timeframe)[] = ['all', ...allTimeframes];
      const index = options.indexOf(prev);
      return options[(index + 1) % options.length] ?? 'all';
    });
    resetLedgerScroll();
  };
  const toggleOpenPnlFocus = () => {
    setFocusedTradeId(null);
    setLedgerStatusFilter(prev => prev === 'open' ? 'all' : 'open');
    resetLedgerScroll();
  };
  const toggleClosedPnlFocus = () => {
    setFocusedTradeId(null);
    setLedgerStatusFilter(prev => prev === 'closed' ? 'all' : 'closed');
    resetLedgerScroll();
  };
  const getLedgerNumberInputValue = (field: LedgerNumberField) => {
    if (!ledgerSimulationDraft) return '';
    return ledgerNumberInputs[field] ?? String(ledgerSimulationDraft[field]);
  };
  const updateLedgerNumberInput = (field: LedgerNumberField, rawValue: string) => {
    setLedgerNumberInputs(prev => ({ ...prev, [field]: rawValue }));
    if (!ledgerSimulationDraft || rawValue.trim() === '') return;
    const value = Number(rawValue);
    if (!Number.isFinite(value)) return;
    setLedgerSimulationDraft(current => current ? { ...current, [field]: value } : current);
  };
  const clearLedgerNumberInput = (field: LedgerNumberField) => {
    if (ledgerNumberInputs[field] === '') return;
    setLedgerNumberInputs(prev => {
      const { [field]: _field, ...rest } = prev;
      return rest;
    });
  };
  const saveLedgerSimulation = async (nextSettings = ledgerSimulationDraft) => {
    if (!nextSettings) return;
    setLedgerSimulationSaving(true);
    try {
      const response = await api<{ settings: LedgerSimulationSettings; snapshot: LedgerSimulationSnapshot }>('/api/ledger-simulation', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(nextSettings)
      });
      setLedgerSimulationSettings(response.settings);
      setLedgerSimulationDraft(response.settings);
      setLedgerSimulationSnapshot(response.snapshot);
    } finally {
      setLedgerSimulationSaving(false);
    }
  };
  useEffect(() => {
    if (!ledgerSimulationDraft || !ledgerSimulationSettings) return;
    if (JSON.stringify(ledgerSimulationDraft) === JSON.stringify(ledgerSimulationSettings)) return;
    const timer = window.setTimeout(() => {
      void saveLedgerSimulation(ledgerSimulationDraft);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [ledgerSimulationDraft, ledgerSimulationSettings]);
  if (dashboardView === 'ledger' && activeDemoSettings && simulationLedgerId !== 'all-strategies') {
    return <>
      <div className="th-tabs demo-page-market-tabs">
        <button type="button" className={demoPageMarket === 'spot' ? 'on' : ''} onClick={() => onDemoPageMarketChange?.('spot')}>Spot</button>
        <button type="button" className={demoPageMarket === 'futures' ? 'on' : ''} onClick={() => onDemoPageMarketChange?.('futures')}>Futures</button>
      </div>
      <DemoProfileView key={simulationLedgerId} name={`Demo Trading ${pageLedgerId.replace('demo-', '')}`} pageId={simulationLedgerId} account={(demoAccounts ?? []).find(account => account.pageId === simulationLedgerId)} rows={demoAccountRows((demoAccounts ?? []).find(account => account.pageId === simulationLedgerId))} settings={activeDemoSettings} onSettingsChange={updateDemoSettings} stats={stats} />
    </>;
  }
  return <section className="panel performance-command" id="performance-command" ref={performanceCommandRef}>
    {showPerformance && <div className="section-title dashboard-section-title performance-command-head">
      <h2>Performance Command Center</h2>
      {!compact && <div className="dashboard-command-filter in-command">
        <span className="dashboard-range-label">{getRangeLabel(effectiveCommandRange)}</span>
        <div className="range-pills">
          {(['24h', '7d', '30d', '90d', 'all', 'custom'] as PerformanceRange[]).map(option => <button key={option} className={effectiveCommandRange === option ? 'active' : ''} onClick={() => setEffectiveCommandRange(option)}>
            {getRangeLabel(option)}
          </button>)}
        </div>
        <small className="range-retention-note">Data retained for the last 90 days only.</small>
        {effectiveCommandRange === 'custom' && <div className="custom-range-panel dashboard-custom-range">
          <CustomDateField label="From" value={effectiveCommandCustomFrom} max={effectiveCommandCustomTo} onChange={setEffectiveCommandCustomFrom} />
          <CustomDateField label="To" value={effectiveCommandCustomTo} min={effectiveCommandCustomFrom} onChange={setEffectiveCommandCustomTo} />
        </div>}
      </div>}
    </div>}

    {showPerformance && !compact && <div className="strategy-scorecards">
      <button className={selectedStrategyId === 'all' ? 'scorecard active' : 'scorecard'} onClick={() => setSelectedStrategyId('all')}>
        <span>Portfolio</span>
        <strong>All Strategies</strong>
        <div className="scoreline"><i style={{ width: `${Math.min(100, rangedPortfolioTotals.total * 6)}%` }} /></div>
        <small>{rangedPortfolioTotals.total} trades</small>
      </button>
      {insightRows.map(item => <button key={item.strategyId} className={selectedStrategyId === item.strategyId ? 'scorecard active' : 'scorecard'} onClick={() => setSelectedStrategyId(item.strategyId)}>
        <div className="scorecard-topline"><RiskBadge risk={item.risk} /><span className={selected?.has(item.strategyId) ? 'strategy-switch on' : 'strategy-switch off'}>{selected?.has(item.strategyId) ? 'ON' : 'OFF'}</span></div>
        <strong>{item.name}</strong>
        <small className="scorecard-caption">{`${item.winRate.toFixed(0)}% WR`}</small>
        <div className="scoreline"><i style={{ width: `${item.winRate || Math.min(100, item.total * 8)}%` }} /></div>
      </button>)}
    </div>}

    {showPerformance && !compact && <section className="performance-summary">
      <div className="section-title compact dashboard-section-title"><h2>Performance Summary</h2></div>
      <div className="command-summary">
        <article className="selected-brief">
          <span>Selected</span>
          <strong>{selectedName}</strong>
          <small>{selectedInsight ? `${selectedInsight.risk === 'high' ? 'High Risk' : 'Medium Risk'} strategy` : 'Complete strategy portfolio'}</small>
        </article>
        <Metric icon={<Bell />} label="Total" value={selectedInsight ? selectedInsight.total : rangedPortfolioTotals.total} />
        <Metric icon={<Activity />} label="Open" value={openCount} />
        <Metric icon={<Target />} label="Closed" value={closedCount} />
        <Metric icon={<TrendingUp />} label="Wins" value={wins} />
        <Metric icon={<ShieldAlert />} label="Losses" value={losses} />
        <Metric icon={<Gauge />} label="Win Rate" value={`${winRate}%`} />
        <Metric icon={<TrendingUp />} label="Avg PnL" value={`${avgPnl >= 0 ? '+' : ''}${avgPnl.toFixed(2)}%`} />
      </div>
    </section>}

    {showPerformance && !compact && <PerformanceCharts
      stats={stats}
      signals={rangedSignals}
      tickers={tickers}
      selectedStrategyId={selectedStrategyId}
      range={performanceRange}
      onRangeChange={setPerformanceRange}
      insights={scopedInsights}
      timeframeInsights={timeframeInsights}
      customFrom={customFrom}
      customTo={customTo}
      onCustomFromChange={setCustomFrom}
      onCustomToChange={setCustomTo}
    />}

    {showLedger && <div id="dashboard-trade-ledger" className="ledger-wrap" ref={tradeLedgerRef}>
      <div className="section-title compact dashboard-section-title">
        <h2>{`${activeSimulationExperiment.name} Trade Ledger`}</h2>
      </div>
      <div className="ledger-range-filter">
        <span className="dashboard-range-label">{getRangeLabel(ledgerRange)}</span>
        <div className="range-pills">
          {(['24h', '7d', '30d', '90d', 'all', 'custom'] as PerformanceRange[]).map(option => <button key={option} className={ledgerRange === option ? 'active' : ''} onClick={() => setLedgerRange(option)}>
            {getRangeLabel(option)}
          </button>)}
        </div>
        <small className="range-retention-note">Data retained for the last 90 days only.</small>
      </div>
      {ledgerRange === 'custom' && <div className="custom-range-panel ledger-custom-range">
        <CustomDateField label="From" value={ledgerCustomFrom} max={ledgerCustomTo} onChange={setLedgerCustomFrom} />
        <CustomDateField label="To" value={ledgerCustomTo} min={ledgerCustomFrom} onChange={setLedgerCustomTo} />
      </div>}
      <div className="trade-extremes">
        <div className="trade-extremes-row trade-extremes-row-top">
          <button type="button" className="trade-extreme-card" onClick={() => bestTrade && focusTrade(bestTrade.id)}>
            <span>Best Trade</span>
            <strong className="good">{bestTrade ? bestTrade.pnlLabel : 'N/A'}</strong>
            <small>{bestTrade ? `${bestTrade.symbol} | ${bestTrade.strategyName}` : 'No accepted trades yet'}</small>
          </button>
          <button type="button" className="trade-extreme-card" onClick={() => worstTrade && focusTrade(worstTrade.id)}>
            <span>Worst Trade</span>
            <strong className="bad">{worstTrade ? worstTrade.pnlLabel : 'N/A'}</strong>
            <small>{worstTrade ? `${worstTrade.symbol} | ${worstTrade.strategyName}` : 'No accepted trades yet'}</small>
          </button>
          <button type="button" className="trade-extreme-card" onClick={cycleLedgerOutcomeFilter}>
            <span>Wins / Losses</span>
            <strong><b className="good">{ledgerStats.winCount}</b> / <b className="bad">{ledgerStats.lossCount}</b></strong>
            <small>{`${ledgerStats.openCount} accepted trades still open`}</small>
          </button>
          <button type="button" className="trade-extreme-card" onClick={cycleLedgerSideFilter}>
            <span>Long / Short</span>
            <strong><b className="good">{ledgerStats.longCount}</b> / <b className="bad">{ledgerStats.shortCount}</b></strong>
            <small>{ledgerSideFilter === 'all' ? 'Showing both sides' : ledgerSideFilter === 'long' ? 'LONG filter active' : 'SHORT filter active'}</small>
          </button>
        </div>
        <div className="trade-extremes-row trade-extremes-row-bottom">
          <button type="button" className="trade-extreme-card" onClick={toggleOpenPnlFocus}>
            <span>Open PnL</span>
            <strong className={metricPnlCards.openPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(metricPnlCards.openPnl)}</strong>
            <small>{ledgerStatusFilter === 'open' ? 'OPEN filter active' : 'Accepted unrealized performance'}</small>
          </button>
          <button type="button" className="trade-extreme-card" onClick={toggleClosedPnlFocus}>
            <span>Closed PnL</span>
            <strong className={metricPnlCards.closedPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(metricPnlCards.closedPnl)}</strong>
            <small>{ledgerStatusFilter === 'closed' ? 'CLOSED filter active' : 'Accepted realized performance'}</small>
          </button>
          <button type="button" className="trade-extreme-card" onClick={() => { setFocusedTradeId(null); setLedgerStatusFilter('all'); resetLedgerScroll(); }}>
            <span>Net PnL</span>
            <strong className={metricPnlCards.netPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(metricPnlCards.netPnl)}</strong>
            <small>{`Spot ${formatSignedPct(metricPnlCards.spotPnl)}`}</small>
          </button>
          <button type="button" className="trade-extreme-card" onClick={cycleLedgerTimeframeFilter}>
            <span>Timeframe</span>
            <strong>{ledgerTimeframeFilter === 'all' ? 'All' : ledgerTimeframeFilter}</strong>
            <small>{ledgerTimeframeFilter === 'all' ? 'Accepted trades across every timeframe' : `${ledgerTimeframeFilter} filter active`}</small>
          </button>
        </div>
      </div>
      <SignalFilterBar
        statusFilter={ledgerStatusFilter}
        sideFilter={ledgerSideFilter}
        marketFilter={ledgerMarketFilter}
        timeframeFilter={ledgerTimeframeFilter}
        setStatusFilter={setLedgerStatusFilter}
        setSideFilter={setLedgerSideFilter}
        setMarketFilter={setLedgerMarketFilter}
        setTimeframeFilter={setLedgerTimeframeFilter}
        counts={filterCounts}
      />
        {tradeRows.length === 0 && <p className="empty">No trades generated for this selection yet.</p>}
      {tradeRows.length > 0 && <div className="trade-ledger-shell trade-ledger-shell-accepted">
        <div className="trade-ledger-toolbar">
          <strong className="portfolio-ledger-title">Trade History</strong>
          <div className="ledger-search-input trade-ledger-search">
            <Search size={16} />
            <input
              id="ledger-trade-search"
              type="search"
              value={ledgerTradeQuery}
              onChange={event => {
                setFocusedTradeId(null);
                setLedgerTradeQuery(event.target.value);
                resetLedgerScroll();
              }}
              placeholder="Search accepted: T-0002B, symbol, strategy"
              spellCheck={false}
              autoComplete="off"
            />
            {ledgerTradeQuery && <button
              type="button"
              className="ledger-search-clear"
              onClick={() => {
                setLedgerTradeQuery('');
                setFocusedTradeId(null);
                resetLedgerScroll();
              }}
            >
              Clear
            </button>}
          </div>
        </div>
        <div className="trade-ledger-scroll" ref={ledgerScrollRef} onScroll={event => setLedgerScrollTop(event.currentTarget.scrollTop)}>
          <table className="trade-ledger trade-ledger-body sim-ok-table">
            <thead>
              <tr>
                {acceptedTradeLedgerColumns.map(column => <th key={column}><LedgerHeaderCell column={column} /></th>)}
              </tr>
            </thead>
            <tbody>
              {acceptedTradeRows.length === 0 && <tr><td colSpan={13} className="empty">No accepted trades matched this selection.</td></tr>}
              {ledgerTopSpacerHeight > 0 && <tr aria-hidden="true" className="ledger-spacer-row"><td colSpan={13} style={{ height: `${ledgerTopSpacerHeight}px` }} /></tr>}
              {visibleAcceptedTradeRows.map(row => <tr key={row.id} id={`trade-row-${row.id}`} className={`${focusedTradeId === row.id ? 'focused' : ''} chartable-row`} onClick={() => setChartTrade(row)} title={row.ledgerSimulationNotes?.join(' | ') || 'Open Binance live chart'}>
                <td>{formatTradeLabel(row.id)}</td>
                <td><strong>{row.symbol}</strong></td>
                <td><span className="strategy-cell">{row.strategyName}</span></td>
                <td><span className={`status-pill ${row.status.toLowerCase()}`}>{row.status}</span></td>
                <td><SideBadge side={row.side} /></td>
                <td>
                  <span className="ledger-venue-cell">
                    <strong>{row.market === 'futures' ? 'Futures x1' : 'Spot'}</strong>
                  </span>
                </td>
                <td>{row.timeframe}</td>
                <td>{fmt(row.entry)}</td>
                <td><LedgerPriceCell row={row} /></td>
                <td><LedgerTargetRiskCell row={row} /></td>
                <td className="ledger-allocation-cell">{`${(row.ledgerAllocationUsdt ?? 0).toFixed(2)} USDT`}</td>
                <td>{formatDuration(row.openedAt, row.status === 'OPEN' ? undefined : row.closedAt)}</td>
                <td className="ledger-pnl-cell">
                  <span className="portfolio-pnl-stack sim-pnl-stack">
                    <b className={`ledger-pnl-value ${row.pnl >= 0 ? 'good' : 'bad'}`}>{formatSignedUsdtValue(getTradeRowPnlUsdt(row))}</b>
                    <small className={row.pnl >= 0 ? 'good' : 'bad'}>{row.pnlLabel}</small>
                  </span>
                </td>
              </tr>)}
              {ledgerBottomSpacerHeight > 0 && <tr aria-hidden="true" className="ledger-spacer-row"><td colSpan={13} style={{ height: `${ledgerBottomSpacerHeight}px` }} /></tr>}
            </tbody>
          </table>
        </div>
      </div>}
      {tradeRows.length > 0 && <div className="ledger-pnl-split ledger-pnl-split-wide accepted-simulation-pnl-split">
        <article><span>Accepted Open PnL</span><strong className={acceptedLedgerPnlCards.openPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(acceptedLedgerPnlCards.openPnl)}</strong><small>{formatSignedUsdtValue(acceptedLedgerPnlCards.openUsdt)}</small></article>
        <article><span>Accepted Closed PnL</span><strong className={acceptedLedgerPnlCards.closedPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(acceptedLedgerPnlCards.closedPnl)}</strong><small>{formatSignedUsdtValue(acceptedLedgerPnlCards.closedUsdt)}</small></article>
        <article><span>Accepted Net PnL</span><strong className={acceptedLedgerPnlCards.netPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(acceptedLedgerPnlCards.netPnl)}</strong><small>{formatSignedUsdtValue(acceptedLedgerPnlCards.netUsdt)}</small></article>
        <article><span>Accepted Spot PnL</span><strong className={acceptedLedgerPnlCards.spotPnl >= 0 ? 'good' : 'bad'}>{formatSignedPct(acceptedLedgerPnlCards.spotPnl)}</strong><small>{formatSignedUsdtValue(acceptedLedgerPnlCards.spotUsdt)}</small></article>
      </div>}
    </div>}

    {showNotifications && !compact && <NotificationsPanel notifications={notifications} signals={signals} onSelectTrade={focusTrade} />}
    <TradeChartModal trade={chartTrade} latestTicker={chartTrade ? (chartTrade.market === 'futures' ? futuresTickers.get(chartTrade.symbol) : tickers.get(chartTrade.symbol)) : undefined} onClose={() => setChartTrade(null)} />
  </section>;
}

function PerformanceCharts({
  stats,
  signals,
  tickers,
  selectedStrategyId,
  range,
  onRangeChange,
  insights,
  timeframeInsights,
  customFrom,
  customTo,
  onCustomFromChange,
  onCustomToChange
}: {
  stats: Stat[]; 
  signals: Signal[];
  tickers: Map<string, Ticker>;
  selectedStrategyId: string;
  range: PerformanceRange;
  onRangeChange: (value: PerformanceRange) => void;
  insights: InsightRow[];
  timeframeInsights: TimeframeInsight[];
  customFrom: string;
  customTo: string;
  onCustomFromChange: (value: string) => void;
  onCustomToChange: (value: string) => void;
}) {
  const [openLeaderSections, setOpenLeaderSections] = useState<Record<string, boolean>>({
    'Timeframe Leaders': true,
    'Performance Leaders': true,
    'Direction Leaders': true
  });
  const riskMap = new Map(stats.map(stat => [stat.strategyId, stat.risk]));
  const groupedRows = new Map<string, {
    strategyId: string;
    name: string;
    risk: Risk;
    wins: number;
    losses: number;
    live: number;
    total: number;
    winRate: number;
    winLong: number;
    winShort: number;
    lossLong: number;
    lossShort: number;
    openLong: number;
    openShort: number;
  }>();
  for (const signal of signals) {
    if (selectedStrategyId !== 'all' && signal.strategyId !== selectedStrategyId) continue;
    const existing = groupedRows.get(signal.strategyId) ?? {
      strategyId: signal.strategyId,
      name: signal.strategyName,
      risk: riskMap.get(signal.strategyId) ?? 'medium',
      wins: 0,
      losses: 0,
      live: 0,
      total: 0,
      winRate: 0,
      winLong: 0,
      winShort: 0,
      lossLong: 0,
      lossShort: 0,
      openLong: 0,
      openShort: 0
    };
    existing.total += 1;
    if (signal.status === 'WIN') {
      existing.wins += 1;
      if (signal.side === 'LONG') existing.winLong += 1;
      else existing.winShort += 1;
    } else if (signal.status === 'LOSS') {
      existing.losses += 1;
      if (signal.side === 'LONG') existing.lossLong += 1;
      else existing.lossShort += 1;
    } else {
      existing.live += 1;
      if (signal.side === 'LONG') existing.openLong += 1;
      else existing.openShort += 1;
    }
    groupedRows.set(signal.strategyId, existing);
  }
  const chartRows = [...groupedRows.values()].map(row => ({
    ...row,
    closedTrades: row.wins + row.losses,
    winRate: row.wins + row.losses ? Math.round((row.wins / (row.wins + row.losses)) * 100) : 0
  })).sort((a, b) => b.winRate - a.winRate || b.closedTrades - a.closedTrades || b.total - a.total);
  const chartTotals = chartRows.reduce((acc, row) => ({
    total: acc.total + row.total,
    wins: acc.wins + row.wins,
    losses: acc.losses + row.losses,
    open: acc.open + row.live
  }), { total: 0, wins: 0, losses: 0, open: 0 });
  const bestReturn = [...insights].sort((a, b) => b.netPnl - a.netPnl)[0] ?? null;
  const bestWinRate = [...insights].filter(item => item.closed > 0).sort((a, b) => b.winRate - a.winRate)[0] ?? null;
  const bestLong = [...insights].filter(item => item.longCount > 0).sort((a, b) => b.longNetPnl - a.longNetPnl)[0] ?? null;
  const bestShort = [...insights].filter(item => item.shortCount > 0).sort((a, b) => b.shortNetPnl - a.shortNetPnl)[0] ?? null;
  const strongestAvg = [...insights].filter(item => item.total > 0).sort((a, b) => b.avgPnl - a.avgPnl)[0] ?? null;
  const leaderSections = [
    {
      title: 'Timeframe Leaders',
      items: timeframeInsights.map(item => ({
        label: `Best on ${item.timeframe}`,
        name: item.top?.name ?? 'No leader yet',
        value: item.top ? `${item.top.netPnl >= 0 ? '+' : ''}${item.top.netPnl.toFixed(2)}%` : 'No trades',
        tone: item.top && item.top.netPnl < 0 ? 'bad' : 'good',
        meta: item.top ? `${item.top.total} trades` : `No ${item.timeframe} trades`
      }))
    },
    {
      title: 'Performance Leaders',
      items: [
        { label: 'Highest Profit', name: bestReturn?.name ?? 'No strategy yet', value: bestReturn ? `${bestReturn.netPnl >= 0 ? '+' : ''}${bestReturn.netPnl.toFixed(2)}%` : 'N/A', tone: bestReturn && bestReturn.netPnl < 0 ? 'bad' : 'good', meta: bestReturn ? `${bestReturn.total} trades` : 'No data' },
        { label: 'Highest Accuracy', name: bestWinRate?.name ?? 'No strategy yet', value: bestWinRate ? `${bestWinRate.winRate.toFixed(0)}%` : 'N/A', tone: bestWinRate && bestWinRate.winRate < 50 ? 'bad' : 'good', meta: bestWinRate ? `${bestWinRate.closed} closed` : 'No data' }
      ]
    },
    {
      title: 'Direction Leaders',
      items: [
        { label: 'Best Long', name: bestLong?.name ?? 'No strategy yet', value: bestLong ? `${bestLong.longNetPnl >= 0 ? '+' : ''}${bestLong.longNetPnl.toFixed(2)}%` : 'N/A', tone: bestLong && bestLong.longNetPnl < 0 ? 'bad' : 'good', meta: bestLong ? `${bestLong.longCount} long trades` : 'No data' },
        { label: 'Best Short', name: bestShort?.name ?? 'No strategy yet', value: bestShort ? `${bestShort.shortNetPnl >= 0 ? '+' : ''}${bestShort.shortNetPnl.toFixed(2)}%` : 'N/A', tone: bestShort && bestShort.shortNetPnl < 0 ? 'bad' : 'good', meta: bestShort ? `${bestShort.shortCount} short trades` : 'No data' },
        { label: 'Best Trade Average', name: strongestAvg?.name ?? 'No strategy yet', value: strongestAvg ? `${strongestAvg.avgPnl >= 0 ? '+' : ''}${strongestAvg.avgPnl.toFixed(2)}%` : 'N/A', tone: strongestAvg && strongestAvg.avgPnl < 0 ? 'bad' : 'good', meta: strongestAvg ? `${strongestAvg.total} total trades` : 'No data' }
      ]
    }
  ];
  return <section className="performance-charts">
    <div className="performance-chart-topbar">
      <div className="section-title compact performance-chart-title">
        <div>
          <h2>Performance Chart</h2>
        </div>
      </div>
      <div className="performance-toolbar">
        <div className="range-pills">
          {(['24h', '7d', '30d', '90d', 'all', 'custom'] as PerformanceRange[]).map(option => <button key={option} className={range === option ? 'active' : ''} onClick={() => onRangeChange(option)}>
            {getRangeLabel(option)}
          </button>)}
        </div>
        <small className="range-retention-note">Data retained for the last 90 days only.</small>
      </div>
    </div>
    {range === 'custom' && <div className="custom-range-panel">
      <CustomDateField label="From" value={customFrom} max={customTo} onChange={onCustomFromChange} />
      <CustomDateField label="To" value={customTo} min={customFrom} onChange={onCustomToChange} />
    </div>}
    <div className="leader-sections">
      {leaderSections.map(section => {
        const isOpen = openLeaderSections[section.title] ?? false;
        return <section key={section.title} className={`leader-group${isOpen ? ' open' : ''}`}>
          <button
            type="button"
            className="leader-toggle"
            onClick={() => setOpenLeaderSections(prev => ({ ...prev, [section.title]: !isOpen }))}
          >
            <div className="leader-toggle-copy">
              <h3>{section.title}</h3>
              <small>{`${section.items.length} metrics inside`}</small>
            </div>
            <span>{isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</span>
          </button>
          {isOpen && <div className="leader-list">
            {section.items.map(item => <article key={item.label} className="leader-item">
              <div className="leader-copy">
                <span>{item.label}</span>
                <strong className={item.tone}>{item.value}</strong>
                <h4>{item.name}</h4>
                <small>{item.meta}</small>
              </div>
              <div className="leader-stats">
                <b className={item.tone}>{item.label}</b>
                <small>{item.tone === 'bad' ? 'Under pressure' : 'Leading this range'}</small>
              </div>
            </article>)}
          </div>}
        </section>;
      })}
    </div>
    <div className="chart-grid">
      <div className="chart-block wide">
        <h3>Strategy Wins / Losses / Open</h3>
        <div className="chart">
          {chartRows.length === 0 ? <div className="chart-empty-state">No strategy chart data in this range.</div> : <div className="strategy-bars-canvas">
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartRows} margin={{ top: 16, right: 10, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={false} axisLine={false} tickLine={false} height={8} />
                <YAxis tick={false} axisLine={false} tickLine={false} width={8} allowDecimals={false} />
                <Tooltip content={<StrategyChartTooltip />} cursor={{ fill: 'var(--hover)' }} wrapperStyle={{ outline: 'none' }} />
                <Bar dataKey="wins" fill="var(--success)" stroke="var(--success)" fillOpacity={1} isAnimationActive={false} name="Wins" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="losses" fill="var(--danger)" stroke="var(--danger)" fillOpacity={1} isAnimationActive={false} name="Losses" radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="live" fill="var(--warning)" stroke="var(--warning)" fillOpacity={1} isAnimationActive={false} name="Open" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>}
        </div>
        <div className="performance-chart-summary">
          <span>Ranked By <b>Win Rate</b></span>
          <span>Total Trades <b>{chartTotals.total}</b></span>
          <span>Wins <b className="good">{chartTotals.wins}</b></span>
          <span>Losses <b className="bad">{chartTotals.losses}</b></span>
          <span>Open <b>{chartTotals.open}</b></span>
        </div>
      </div>
    </div>
  </section>;
}

function StrategyChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Stat & { winLong: number; winShort: number; lossLong: number; lossShort: number; openLong: number; openShort: number; closedTrades: number } }[] }) {
  if (!active || !payload?.[0]) return null;
  const row = payload[0].payload;
  return <div className="trade-tooltip strategy-chart-tooltip">
    <strong>{row.name}</strong>
    <span className="tooltip-heading"><RiskBadge risk={row.risk} compact /> <b className="tooltip-total-count">{row.total}</b> total trades | {row.winRate}% win rate</span>
    <div className="tooltip-metrics">
      <small>Closed Trades <b>{row.closedTrades}</b></small>
    </div>
    <div className="tooltip-table">
      <div className="tooltip-table-head"><span>Status</span><span className="total-col">Total</span><span>Long</span><span>Short</span></div>
      <div className="tooltip-row wins"><span>Wins</span><b className="good total-col">{row.wins}</b><b className="good">{row.winLong}</b><b className="good">{row.winShort}</b></div>
      <div className="tooltip-row losses"><span>Losses</span><b className="bad total-col">{row.losses}</b><b className="bad">{row.lossLong}</b><b className="bad">{row.lossShort}</b></div>
      <div className="tooltip-row open"><span>Open</span><b className="total-col">{row.live}</b><b>{row.openLong}</b><b>{row.openShort}</b></div>
    </div>
  </div>;
}

type SignalTradeRow = Signal & {
  label: string;
  pnl: number;
  grossPnl?: number;
  pnlLabel: string;
  marketPrice?: number;
  liveMarketPrice?: number;
  exitPrice?: number;
  liquidationPrice?: number | null;
  pnlUsdt?: number | null;
  roiPct?: number | null;
  pnlSource?: string | null;
  pnlReadAt?: number | null;
  allocationAmount?: number;
  allocationPct?: number;
  venueLabel?: string;
};

function LedgerPriceCell({ row }: { row: SignalTradeRow }) {
  const livePrice = row.liveMarketPrice;
  const exitPrice = row.exitPrice ?? (row.status === 'OPEN' ? undefined : row.closePrice);
  const hasLivePrice = typeof livePrice === 'number' && Number.isFinite(livePrice);
  const hasExitPrice = typeof exitPrice === 'number' && Number.isFinite(exitPrice);
  return <span className="ledger-price-stack">
    <span className="ledger-price-line">
      <small>Live</small>
      <b>{hasLivePrice ? fmt(livePrice) : '-'}</b>
    </span>
    <span className="ledger-price-line">
      <small>Exit</small>
      <b>{hasExitPrice ? fmt(exitPrice) : ''}</b>
    </span>
  </span>;
}

function getTradeRowNotional(row: SignalTradeRow) {
  return Math.max(0, row.ledgerNotionalUsdt ?? row.ledgerAllocationUsdt ?? row.allocationAmount ?? 0);
}

function getTradeRowPnlUsdt(row: SignalTradeRow) {
  if (typeof row.pnlUsdt === 'number' && Number.isFinite(row.pnlUsdt)) return row.pnlUsdt;
  const notional = getTradeRowNotional(row);
  const grossPnl = (notional * (row.grossPnl ?? row.pnl)) / 100;
  const estimatedCosts = Math.max(0, (row.ledgerEstimatedFeeUsdt ?? 0) + (row.ledgerEstimatedSlippageUsdt ?? 0));
  return grossPnl - estimatedCosts;
}

function getTradeRowNetPnlPct(row: SignalTradeRow) {
  const notional = getTradeRowNotional(row);
  if (notional <= 0) return row.pnl;
  return (getTradeRowPnlUsdt(row) / notional) * 100;
}

function summarizeTradeRowPnl(rows: SignalTradeRow[]) {
  const summary = {
    openPnl: 0,
    openUsdt: 0,
    openCount: 0,
    closedPnl: 0,
    closedUsdt: 0,
    closedCount: 0,
    netPnl: 0,
    netUsdt: 0,
    spotPnl: 0,
    spotUsdt: 0,
    spotCount: 0,
    futuresPnl: 0,
    futuresUsdt: 0,
    futuresCount: 0
  };
  for (const row of rows) {
    const netPnlPct = getTradeRowNetPnlPct(row);
    const pnlUsdt = getTradeRowPnlUsdt(row);
    summary.netPnl += netPnlPct;
    if (row.status === 'OPEN') {
      summary.openPnl += netPnlPct;
      summary.openUsdt += pnlUsdt;
      summary.openCount += 1;
    } else {
      summary.closedPnl += netPnlPct;
      summary.closedUsdt += pnlUsdt;
      summary.closedCount += 1;
    }
    summary.netUsdt += pnlUsdt;
    if ((row.market ?? 'spot') === 'futures') {
      summary.futuresPnl += netPnlPct;
      summary.futuresUsdt += pnlUsdt;
      summary.futuresCount += 1;
    } else {
      summary.spotPnl += netPnlPct;
      summary.spotUsdt += pnlUsdt;
      summary.spotCount += 1;
    }
  }
  return summary;
}

function getSignalPnl(signal: Signal, marketPrice?: number) {
  const price = signal.status === 'OPEN'
    ? marketPrice
    : signal.closePrice ?? (signal.status === 'WIN' ? signal.takeProfit : signal.status === 'LOSS' ? signal.stopLoss : undefined);
  if (!price) return 0;
  return pnlFromPrice(signal, price);
}

function pnlFromPrice(signal: Signal, price: number) {
  return signal.side === 'LONG'
    ? ((price - signal.entry) / signal.entry) * 100
    : ((signal.entry - price) / signal.entry) * 100;
}

function CompanyAttribution({ className }: { className?: string }) {
  return <a
    className={className ? `company-attribution ${className}` : 'company-attribution'}
    href={companyUrl}
    target="_blank"
    rel="noopener noreferrer"
  >
    <ExternalLink size={16} aria-hidden="true" />
    <span>By {companyName}</span>
  </a>;
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return <article><div>{icon}</div><span>{label}</span><strong>{value}</strong></article>;
}

function CustomDateField({
  label,
  value,
  onChange,
  min,
  max
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
}) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => {
    const base = value ? new Date(`${value}T00:00:00`) : new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.('.custom-date-field')) setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!value) return;
    const parsed = new Date(`${value}T00:00:00`);
    if (!Number.isNaN(parsed.getTime())) setViewMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
  }, [value]);

  const monthStart = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), 1);
  const monthEnd = new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 0);
  const startWeekDay = monthStart.getDay();
  const daysInMonth = monthEnd.getDate();
  const minTime = min ? new Date(`${min}T00:00:00`).getTime() : -Infinity;
  const maxTime = max ? new Date(`${max}T00:00:00`).getTime() : Infinity;
  const days: { key: string; label: string; value?: string; muted?: boolean; disabled?: boolean }[] = [];

  for (let i = 0; i < startWeekDay; i++) {
    const prev = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), i - startWeekDay + 1);
    days.push({ key: `prev-${i}`, label: String(prev.getDate()), muted: true, disabled: true });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const current = new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day);
    const currentValue = toDateInput(current.getTime());
    const currentTime = current.getTime();
    days.push({
      key: currentValue,
      label: String(day),
      value: currentValue,
      disabled: currentTime < minTime || currentTime > maxTime
    });
  }
  while (days.length % 7 !== 0) {
    const nextIndex = days.length - (startWeekDay + daysInMonth) + 1;
    days.push({ key: `next-${nextIndex}`, label: String(nextIndex), muted: true, disabled: true });
  }

  const selectedValue = value;
  const todayValue = toDateInput(Date.now());

  return <div className={`custom-date-field${open ? ' open' : ''}`}>
    <span>{label}</span>
    <button type="button" className="custom-date-trigger" onClick={() => setOpen(prev => !prev)}>
      <strong>{formatDateLabel(value)}</strong>
      <CalendarDays size={18} />
    </button>
    {open && <div className="custom-calendar-popover">
      <div className="calendar-header">
        <button type="button" onClick={() => setViewMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
        <strong>{viewMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
        <button type="button" onClick={() => setViewMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
      </div>
      <div className="calendar-weekdays">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(day => <span key={day}>{day}</span>)}
      </div>
      <div className="calendar-grid">
        {days.map(day => {
          const isSelected = day.value === selectedValue;
          const isToday = day.value === todayValue;
          return <button
            type="button"
            key={day.key}
            className={[
              'calendar-day',
              day.muted ? 'muted' : '',
              day.disabled ? 'disabled' : '',
              isSelected ? 'selected' : '',
              isToday ? 'today' : ''
            ].filter(Boolean).join(' ')}
            disabled={day.disabled}
            onClick={() => {
              if (!day.value) return;
              onChange(day.value);
              setOpen(false);
            }}
          >
            {day.label}
          </button>;
        })}
      </div>
    </div>}
  </div>;
}

function SideBadge({ side }: { side: Side }) {
  return <b className={`side-badge ${side.toLowerCase()}`}>{side}</b>;
}

function RiskBadge({ risk, compact = false }: { risk: Risk; compact?: boolean }) {
  return <b className={`risk-badge ${risk}${compact ? ' compact' : ''}`}>{risk === 'high' ? 'HIGH RISK' : 'MEDIUM RISK'}</b>;
}

function extractSide(text: string): Side | null {
  if (text.includes(' LONG') || text.includes('LONG ')) return 'LONG';
  if (text.includes(' SHORT') || text.includes('SHORT ')) return 'SHORT';
  return null;
}

function extractSignalId(text: string) {
  const tagged = text.match(/T-([0-9A-Z]+)/)?.[1];
  if (tagged) return parseInt(tagged, 36);
  return Number(text.match(/#(\d+)/)?.[1] ?? 0);
}

function SignalCard({ signal, ticker, risk = 'medium' }: { signal: Signal; ticker?: Ticker; risk?: Risk }) {
  const livePnl = getSignalPnl(signal, ticker?.price);
  return <article className={signal.status.toLowerCase()}>
    <header>
      <strong>#{signal.id} {signal.symbol}</strong>
      <span className="strategy-cell">{signal.strategyName}<RiskBadge risk={risk} /></span>
      <div className="signal-badges"><SideBadge side={signal.side} /><b>{signal.status}</b></div>
    </header>
    <div className="signal-grid">
      <span>Side <b>{signal.side}</b></span>
      <span>Timeframe <b>{signal.timeframe}</b></span>
      <span>Entry <b>{fmt(signal.entry)}</b></span>
      <span>Market <b>{ticker ? fmt(ticker.price) : '-'}</b></span>
      <span>Take Profit <b>{fmt(signal.takeProfit)}</b></span>
      <span>Stop Loss <b>{fmt(signal.stopLoss)}</b></span>
      <span>Live PnL <b className={livePnl >= 0 ? 'good' : 'bad'}>{livePnl >= 0 ? '+' : ''}{livePnl.toFixed(2)}%</b></span>
      <span>Expected Profit <b className="good">{signal.expectedProfitPct.toFixed(2)}%</b></span>
      <span>Risk <b className="bad">{signal.riskPct.toFixed(2)}%</b></span>
      <span>Planned Exit <b>{time(signal.plannedExitAt)}</b></span>
    </div>
    <p>{signal.reason} | Confidence {signal.confidence}%</p>
  </article>;
}

function TradeList({ title, signals, empty }: { title: string; signals: Signal[]; empty: string }) {
  return <div className="trade-list">
    <h3>{title}</h3>
    {signals.length === 0 && <p className="empty">{empty}</p>}
    {signals.slice(0, 8).map(signal => <article key={signal.id}>
      <header><strong>#{signal.id} {signal.symbol}</strong><b className={signal.status.toLowerCase()}>{signal.status}</b></header>
      <span className="trade-list-meta">{signal.strategyName} <SideBadge side={signal.side} /> {signal.timeframe}</span>
      <small>Entry {fmt(signal.entry)} | TP {fmt(signal.takeProfit)} | SL {fmt(signal.stopLoss)}</small>
    </article>)}
  </div>;
}

function SymbolChartPanel({
  symbol,
  market,
  timeframe,
  latestTicker,
  onTimeframeChange,
  onClose
}: {
  symbol: string;
  market: MarketMode;
  timeframe: Timeframe;
  latestTicker?: Ticker;
  onTimeframeChange: (value: Timeframe) => void;
  onClose: () => void;
}) {
  const timeframeOptions: Timeframe[] = ['5m', '10m', '15m', '1h', '2h', '4h', '1d'];

  return <div className="chart-modal-backdrop" onClick={onClose}>
    <section className="chart-modal" onClick={event => event.stopPropagation()}>
      <div className="chart-modal-head">
        <div>
          <span>{market === 'futures' ? 'Futures live chart' : 'Spot live chart'}</span>
          <strong>{symbol}</strong>
          <small>{latestTicker ? `Live ${fmt(latestTicker.price)}` : 'Waiting for Binance stream'}</small>
        </div>
        <div className="chart-modal-actions">
          <div className="chart-toolbar-group">
            <div className="access-filter-pills">
              {timeframeOptions.map(item => <button key={item} className={timeframe === item ? 'active' : ''} onClick={() => onTimeframeChange(item)}>{item}</button>)}
            </div>
          </div>
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </div>
      </div>
      <div className="chart-modal-grid">
        <article>
          <span>Feed</span>
          <strong>Binance Stream</strong>
        </article>
        <article>
          <span>Source</span>
          <strong>Binance</strong>
        </article>
        <article>
          <span>Mode</span>
          <strong>{market === 'futures' ? 'Futures' : 'Spot'}</strong>
        </article>
        <article>
          <span>History</span>
          <strong>Back-scroll enabled</strong>
        </article>
      </div>
      <div className="chart-modal-body">
        <div className="chart-block wide advanced">
          <div className="chart-live-stage binance-stage">
            <BinanceLiveChart symbol={symbol} market={market} timeframe={timeframe} latestTicker={latestTicker} />
          </div>
        </div>
      </div>
    </section>
  </div>;
}

class RootErrorBoundary extends React.Component<{ children: React.ReactNode }, { error: string | null }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      error: error instanceof Error ? `${error.name}: ${error.message}` : 'Unknown render error'
    };
  }

  componentDidCatch(error: unknown) {
    console.error('[ui] render failed:', error);
  }

  render() {
    if (this.state.error) {
      return <div style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: '24px',
        background: '#0b1118',
        color: '#f4f7fb',
        fontFamily: 'Segoe UI, Arial, sans-serif'
      }}>
        <div style={{
          width: 'min(820px, 100%)',
          padding: '24px',
          borderRadius: '18px',
          border: '1px solid rgba(255,255,255,.12)',
          background: 'rgba(17,25,36,.92)'
        }}>
          <h1 style={{ margin: '0 0 12px', fontSize: '28px' }}>UI Runtime Error</h1>
          <p style={{ margin: '0 0 10px', color: '#9db0c7' }}>The page hit a render error. Refresh after the fix or share this message.</p>
          <pre style={{
            margin: 0,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            color: '#ff8d8d'
          }}>{this.state.error}</pre>
        </div>
      </div>;
    }
    return this.props.children;
  }
}

// Standalone page used by the server to take the Telegram chart screenshot (no login, no app chrome).
type TelegramSnapshotData = {
  ok: boolean;
  spec: { tradeId: string; symbol: string; market: 'spot' | 'futures'; timeframe: string; side: 'LONG' | 'SHORT'; entry: number; takeProfit: number; stopLoss: number; openedAt: number; closedAt: number | null; closePrice: number | null; status: 'ENTRY' | 'WIN' | 'LOSS'; durationText: string; pnlText: string };
  candles: { time: number; open: number; high: number; low: number; close: number }[];
  placement?: { tp: SnapshotLevelSide; sl: SnapshotLevelSide };
};

type SnapshotLevelSide = 'in' | 'above' | 'below';
// The candles the chart actually shows: from 89 (59 on daily) candles before the entry to the last candle.
function visibleSnapshotCandles<T extends { time: number }>(spec: { openedAt: number; timeframe: string } | undefined, candles: T[]): T[] {
  if (!spec) return candles;
  const seconds = spec.openedAt / 1000;
  let entryBar = -1;
  candles.forEach((candle, index) => { if (candle.time <= seconds) entryBar = index; });
  return candles.slice(Math.max(0, (entryBar < 0 ? 0 : entryBar) - (spec.timeframe === '1d' ? 59 : 89)));
}
// A TP or SL outside the candles' range is shown as a badge, not as a line, so the candles keep their size.
function snapshotLevelPlacement(spec: { takeProfit: number; stopLoss: number }, candles: { high: number; low: number }[]): { tp: SnapshotLevelSide; sl: SnapshotLevelSide } {
  if (!candles.length) return { tp: 'in', sl: 'in' };
  const lo = Math.min(...candles.map(c => c.low));
  const hi = Math.max(...candles.map(c => c.high));
  const place = (price: number): SnapshotLevelSide => (price > hi ? 'above' : price < lo ? 'below' : 'in');
  return { tp: place(spec.takeProfit), sl: place(spec.stopLoss) };
}

function TelegramSnapshotPage({ id }: { id: string }) {  const chartRef = useRef<HTMLDivElement | null>(null);
  const [data, setData] = useState<TelegramSnapshotData | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    api<TelegramSnapshotData>(`/api/telegram-snapshot/${encodeURIComponent(id)}`)
      .then(setData)
      .catch(() => setError('Snapshot not found or expired.'));
  }, [id]);
  useEffect(() => {
    const container = chartRef.current;
    if (!data || !container) return;
    const { spec, candles } = data;
    const up = '#00d18f';
    const down = '#ff365c';
    const gold = '#b8c0cc';
    const chart = createChart(container, {
      width: container.clientWidth,
      height: container.clientHeight,
      layout: { background: { color: '#0e1626' }, textColor: '#c9d3e3', fontSize: 13 },
      grid: { vertLines: { color: '#1b2638' }, horzLines: { color: '#1b2638' } },
      rightPriceScale: { borderColor: '#263247' },
      timeScale: { borderColor: '#263247', timeVisible: true, secondsVisible: false, rightOffset: 10 },
      crosshair: { mode: 0 }
    });
    const series = chart.addSeries(CandlestickSeries, {
      upColor: up,
      downColor: down,
      borderUpColor: up,
      borderDownColor: down,
      wickUpColor: up,
      wickDownColor: down,
      priceFormat: { type: 'price', precision: pricePrecisionFor(spec.entry), minMove: 0.00000001 }
    });
    series.setData(candles.map(candle => ({ time: candle.time as UTCTimestamp, open: candle.open, high: candle.high, low: candle.low, close: candle.close })));
    addTradeLevelLine(series, spec.entry, '', gold, true);

    // Each marker sits on the candle that contains the entry or the exit moment.
    const candleAt = (ms: number) => {
      const seconds = ms / 1000;
      let found = candles[0]?.time ?? seconds;
      for (const candle of candles) if (candle.time <= seconds) found = candle.time;
      return found as UTCTimestamp;
    };
    const markers: { time: UTCTimestamp; position: 'belowBar' | 'aboveBar'; color: string; shape: 'arrowUp' | 'arrowDown'; text: string }[] = [
      { time: candleAt(spec.openedAt), position: 'belowBar', color: gold, shape: 'arrowUp', text: '' }
    ];
    if (spec.closedAt && spec.closePrice) {
      const won = spec.status === 'WIN';
      markers.push({ time: candleAt(spec.closedAt), position: 'aboveBar', color: won ? up : down, shape: 'arrowDown', text: `${won ? 'TP' : 'SL'} ${fmtPrice(spec.closePrice)}` });
    }
    createSeriesMarkers(series, markers.sort((a, b) => (a.time as number) - (b.time as number)));
    // Zoom to the entry: 89 candles before it on small timeframes, 59 on daily (plus the entry candle), then everything after it.
    const entryBar = candles.findIndex(candle => candle.time === (candleAt(spec.openedAt) as number));
    const fromBar = Math.max(0, (entryBar < 0 ? 0 : entryBar) - (spec.timeframe === '1d' ? 59 : 89));
    // The price scale fits only the visible bars, so TP/SL are judged against exactly those bars.
    const placement = snapshotLevelPlacement(spec, candles.slice(fromBar));
    if (placement.tp === 'in') addTradeLevelLine(series, spec.takeProfit, 'TP', up, true);
    if (placement.sl === 'in') addTradeLevelLine(series, spec.stopLoss, 'SL', down, true);
    chart.timeScale().setVisibleLogicalRange({ from: fromBar, to: candles.length - 1 + 10 });
    // Leave room at the top or bottom for the badges of levels outside the candles.
    chart.priceScale('right').applyOptions({ scaleMargins: { top: placement.tp === 'above' || placement.sl === 'above' ? 0.14 : 0.03, bottom: placement.tp === 'below' || placement.sl === 'below' ? 0.14 : 0.03 } });
    const timer = window.setTimeout(() => setReady(true), 300);
    return () => {
      window.clearTimeout(timer);
      chart.remove();
    };
  }, [data]);
  const placement = snapshotLevelPlacement(data?.spec ?? { takeProfit: 0, stopLoss: 0 }, visibleSnapshotCandles(data?.spec, data?.candles ?? []));
  const farBadges: { key: string; label: string; price: number; side: 'above' | 'below'; color: string }[] = [];
  if (data && placement.tp !== 'in') farBadges.push({ key: 'tp', label: 'TP', price: data.spec.takeProfit, side: placement.tp, color: '#00d18f' });
  if (data && placement.sl !== 'in') farBadges.push({ key: 'sl', label: 'SL', price: data.spec.stopLoss, side: placement.sl, color: '#ff365c' });
  const statusText = data ? (data.spec.status === 'WIN' ? 'TAKE PROFIT' : data.spec.status === 'LOSS' ? 'STOP LOSS' : 'ENTRY') : '';
  const statusColor = data?.spec.status === 'WIN' ? '#00d18f' : data?.spec.status === 'LOSS' ? '#ff365c' : '#b8c0cc';
  return <div id="telegram-snapshot" data-ready={ready ? 'true' : 'false'} style={{ width: 1280, height: 720, boxSizing: 'border-box', padding: '26px 40px', display: 'flex', flexDirection: 'column', gap: 14, background: 'linear-gradient(135deg, #0b1220, #111827)', color: '#ffffff', fontFamily: "'Segoe UI', 'Noto Sans', Arial, sans-serif" }}>
    {error && <p style={{ color: '#ff8d8d', fontSize: 20 }}>{error}</p>}
    {data && <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div style={{ display: 'grid', gap: 4 }}>
          <span style={{ color: '#f8e7b0', fontSize: 20, fontWeight: 800 }}>{data.spec.tradeId}</span>
          <strong style={{ fontSize: 44, fontWeight: 900 }}>{data.spec.symbol}</strong>
          <span style={{ color: '#8ea0b5', fontSize: 18, fontWeight: 700 }}>{`${data.spec.market === 'futures' ? 'FUTURES' : 'SPOT'} · ${data.spec.timeframe} · ${data.spec.side}`}</span>
        </div>
        <div style={{ display: 'grid', gap: 4, justifyItems: 'end' }}>
          <strong style={{ color: statusColor, fontSize: 24, fontWeight: 900 }}>{statusText}</strong>
          <span style={{ color: '#c9d3e3', fontSize: 18, fontWeight: 700 }}>{`Duration ${data.spec.durationText} · PnL ${data.spec.pnlText}`}</span>
        </div>
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>
        <div ref={chartRef} style={{ position: 'absolute', inset: 0, borderRadius: 12, overflow: 'hidden', border: '1px solid #263247' }} />
        {farBadges.map(badge => <div key={badge.key} style={{ position: 'absolute', zIndex: 5, left: 12, right: 96, top: badge.side === 'above' ? 10 : undefined, bottom: badge.side === 'below' ? 10 : undefined, height: 30, boxSizing: 'border-box', display: 'flex', alignItems: 'center', gap: 16, padding: '0 14px', borderRadius: 6, background: '#132034', border: `1px solid ${badge.color}`, color: badge.color, fontSize: 16, fontWeight: 800 }}>
          <span>{`${badge.label} ${badge.side === 'above' ? '▲' : '▼'} ${fmtPrice(badge.price)}`}</span>
          <span style={{ color: '#9fb0c8', fontWeight: 600, fontSize: 14 }}>{badge.side === 'above' ? 'outside range · above candles' : 'outside range · below candles'}</span>
        </div>)}
      </div>      <span style={{ color: '#8ea0b5', fontSize: 15, fontWeight: 700 }}>Auto Trading System By Muslim Alramadhan</span>
    </>}
  </div>;
}

const snapshotId = new URLSearchParams(window.location.search).get('snapshot');
createRoot(document.getElementById('root')!).render(<RootErrorBoundary>{snapshotId ? <TelegramSnapshotPage id={snapshotId} /> : <App />}</RootErrorBoundary>);

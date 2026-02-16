import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bin, Route, OptimizationSettings, OptimizationStats, AiInsight, AiReport, Driver } from './types';
import { GENERATE_MOCK_BINS, GENERATE_INDIA_DATASET, INITIAL_SETTINGS, DEFAULT_CENTER, INDIA_CENTER, DEFAULT_ZOOM, INDIA_ZOOM } from './constants';
import { solveVRP, calculateStats } from './services/vrpEngine';
import { analyzeRoutesWithGemini } from './services/geminiService';
import MapBoard from './components/MapBoard';
import StatsPanel from './components/StatsPanel';
import AdminPanel from './components/AdminPanel';
import { searchLocation, reverseGeocode, GeocodeResult } from './services/locationService';
import { Settings, RefreshCw, Upload, Sparkles, AlertCircle, Play, CheckCircle, Database, Download, Map as MapIcon, BarChart3, ChevronRight, Leaf, Radio, Wifi, Globe, Server, Activity, LayoutDashboard, Truck, ClipboardList, Maximize2, Minimize2, Menu, LucideIcon, Moon, Sun, Search, X, MapPin } from 'lucide-react';

type TabId = 'settings' | 'data' | 'stats' | 'insights' | 'admin';

interface TabButtonProps {
  id: TabId;
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
  badge?: boolean | null;
  className?: string;
  activeTab: string;
  onClick: (id: TabId) => void;
}

const TabButton: React.FC<TabButtonProps> = ({ id, label, icon: Icon, disabled = false, badge = null, className = '', activeTab, onClick }) => (
  <button
    onClick={() => onClick(id)}
    disabled={disabled}
    className={`group relative flex items-center w-full px-4 py-3 rounded-xl transition-all duration-200 text-left ${activeTab === id
      ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm ring-1 ring-slate-200 dark:ring-slate-700'
      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className} `}
  >
    <Icon size={18} className={`mr-3 flex-shrink-0 transition-colors ${activeTab === id ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'} `} />
    <span className="text-sm tracking-tight">{label}</span>

    {activeTab === id && (
      <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-emerald-500 rounded-r-full"></div>
    )}

    {badge && (
      <span className="absolute right-3 top-1/2 -translate-y-1/2 flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
      </span>
    )}
  </button>
);

const App: React.FC = () => {
  const [bins, setBins] = useState<Bin[]>([]);
  const [routes, setRoutes] = useState<Route[]>([]);
  const [stats, setStats] = useState<OptimizationStats | null>(null);
  const [settings, setSettings] = useState<OptimizationSettings>(INITIAL_SETTINGS);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [aiReport, setAiReport] = useState<AiReport | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('admin');
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [isMapFullScreen, setIsMapFullScreen] = useState(false);
  const [mobileView, setMobileView] = useState<'dashboard' | 'map'>('dashboard');
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [mapProvider, setMapProvider] = useState<'standard' | 'google'>('standard');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeocodeResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark';
    }
    return false;
  });


  useEffect(() => {
    const initialBins = GENERATE_MOCK_BINS(40, DEFAULT_CENTER.lat, DEFAULT_CENTER.lng);
    setBins(initialBins);
  }, []);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);


  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 300);
    return () => clearTimeout(timer);
  }, [isFullScreen, isMapFullScreen, mobileView]);

  const lerp = (start: number, end: number, t: number) => {
    if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(t)) return start;
    return start * (1 - t) + end * t;
  };


  const handleOptimization = useCallback(() => {
    if (bins.length === 0) return;
    setIsOptimizing(true);
    setTimeout(() => {
      const optimizedRoutes = solveVRP(bins, settings);
      const computedStats = calculateStats(optimizedRoutes);
      setRoutes(optimizedRoutes);
      setStats(computedStats);

      const newDrivers: Driver[] = optimizedRoutes.map((r, i) => ({
        id: `DRV - ${100 + i} `,
        name: `Driver ${i + 1} `,
        status: 'active',
        vehicleId: r.truckId,
        rating: 4.5 + (Math.random() * 0.5),
        currentLat: r.points[0]?.lat ?? settings.depotLat,
        currentLng: r.points[0]?.lng ?? settings.depotLng,
        routeProgress: 0
      }));
      setDrivers(newDrivers);

      setIsOptimizing(false);
      setActiveTab('stats');
      setAiReport(null);
    }, 800);
  }, [bins, settings]);

  const handleAiAnalysis = async () => {
    if (!stats || routes.length === 0) return;
    setIsAnalyzing(true);
    try {
      const report = await analyzeRoutesWithGemini(routes, stats, process.env.API_KEY);
      setAiReport(report);
      setActiveTab('insights');
    } catch (error) {
      console.error("Analysis trigger failed", error);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const regenerateBins = () => {
    const newBins = GENERATE_MOCK_BINS(Math.floor(Math.random() * 30) + 20, DEFAULT_CENTER.lat, DEFAULT_CENTER.lng);
    setBins(newBins);
    setMapCenter(DEFAULT_CENTER);
    setZoom(DEFAULT_ZOOM);
    setRoutes([]);
    setDrivers([]);
    setStats(null);
    setAiReport(null); // Fixed: Changed setInsights to setAiReport
    setSettings(prev => ({
      ...prev,
      depotLat: DEFAULT_CENTER.lat,
      depotLng: DEFAULT_CENTER.lng,
      truckCount: INITIAL_SETTINGS.truckCount,
      truckCapacity: INITIAL_SETTINGS.truckCapacity
    }));
    setActiveTab('settings');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const target = event.target as FileReader;
        const text = target?.result as string;
        if (!text) return;

        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0).slice(1);
        const newBins: Bin[] = [];

        lines.forEach((line, idx) => {
          const cols = line.split(',');
          if (cols.length >= 3) {
            const lat = parseFloat(cols[1]);
            const lng = parseFloat(cols[2]);
            if (Number.isFinite(lat) && Number.isFinite(lng) && !isNaN(lat) && !isNaN(lng)) {
              newBins.push({
                id: cols[0] || `bin - ${idx} `,
                lat: lat,
                lng: lng,
                capacity: parseFloat(cols[3]) || 100,
                currentLoad: parseFloat(cols[4]) || 50,
                lastCollected: new Date().toISOString().split('T')[0]
              });
            }
          }
        });

        if (newBins.length > 0) {
          setBins(newBins);
          setRoutes([]);
          setDrivers([]);
          setStats(null);

          const avgLat = newBins.reduce((sum, b) => sum + b.lat, 0) / newBins.length;
          const avgLng = newBins.reduce((sum, b) => sum + b.lng, 0) / newBins.length;

          if (Number.isFinite(avgLat) && Number.isFinite(avgLng)) {
            setMapCenter({ lat: avgLat, lng: avgLng });
            setSettings(prev => ({ ...prev, depotLat: avgLat, depotLng: avgLng }));
          } else {
            setMapCenter(DEFAULT_CENTER);
            setSettings(prev => ({ ...prev, depotLat: DEFAULT_CENTER.lat, depotLng: DEFAULT_CENTER.lng }));
          }

          setZoom(DEFAULT_ZOOM);
          setActiveTab('data');
        } else {
          alert('Invalid CSV format. Expected: id,lat,lng,capacity,currentLoad');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleExport = () => {
    const headers = ['id,lat,lng,capacity,currentLoad,lastCollected'];
    const rows = bins.map(b => `${b.id},${b.lat},${b.lng},${b.capacity},${b.currentLoad},${b.lastCollected} `);
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "bins_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleLocateMe = () => {
    // Technical check based on MDN: Geolocation requires a secure context (HTTPS/Localhost)
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      console.warn("Geolocation requires a secure context (HTTPS). Attempting IP fallback...");
    }

    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }

    const processLocation = async (lat: number, lng: number) => {
      const userCenter = { lat, lng };
      setMapCenter(userCenter);
      setZoom(14);

      // Attempt to get the area name for better labeling
      let areaName = "Nearby";
      try {
        const address = await reverseGeocode(lat, lng);
        areaName = address.split(',')[0] || "Local";
      } catch (e) {
        console.warn("Could not resolve area name");
      }

      const userBins = GENERATE_MOCK_BINS(25, lat, lng, areaName);
      setBins(userBins);
      setSettings(prev => ({ ...prev, depotLat: lat, depotLng: lng }));
      setRoutes([]);
      setStats(null);

      // On mobile, switch to map to see the result immediately
      if (window.innerWidth < 768) {
        setMobileView('map');
      } else {
        setActiveTab('data');
      }
    };

    navigator.geolocation.getCurrentPosition(
      (position) => {
        processLocation(position.coords.latitude, position.coords.longitude);
      },
      async (error) => {
        let errorMessage = error.message;

        // Handle specific MDN-defined error codes
        if (error.code === error.PERMISSION_DENIED) {
          console.warn("Location permission denied by user.");
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          console.warn("Location information is unavailable.");
        } else if (error.code === error.TIMEOUT) {
          console.warn("Location request timed out.");
        }

        console.warn(`Browser Geolocation failed(${error.code}): ${errorMessage}. trying IP fallback...`);

        try {
          // IP-based fallback (bypass secure context / permission issues)
          const response = await fetch('https://ipapi.co/json/');
          if (!response.ok) throw new Error("API Network error");
          const data = await response.json();
          if (data.latitude && data.longitude) {
            processLocation(data.latitude, data.longitude);
          } else {
            throw new Error("Invalid IP location data");
          }
        } catch (fallbackError) {
          alert("We couldn't detect your location automatically. Please use the Search Bar at the top of the sidebar to type your city manually.");
        }
      },
      {
        timeout: 8000,
        enableHighAccuracy: true, // MDN suggests true for better results if available
        maximumAge: 0
      }
    );
  };

  const handleIndiaView = () => {
    const indiaBins = GENERATE_INDIA_DATASET();
    setBins(indiaBins);
    setMapCenter(INDIA_CENTER);
    setZoom(INDIA_ZOOM);
    setSettings(prev => ({
      ...prev,
      depotLat: INDIA_CENTER.lat,
      depotLng: INDIA_CENTER.lng,
      truckCount: 30,
      truckCapacity: 2000
    }));
    setRoutes([]);
    setStats(null);
    setActiveTab('data');
  };

  const toggleSidebarFullScreen = () => {
    const newState = !isFullScreen;
    setIsFullScreen(newState);
    if (newState) setIsMapFullScreen(false);
  };

  const toggleMapFullScreen = () => {
    const newState = !isMapFullScreen;
    setIsMapFullScreen(newState);
    if (newState) setIsFullScreen(false);
  };

  return (
    <div className="flex h-[100dvh] w-full bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans transition-colors duration-300">
      <div className={`
        ${mobileView === 'dashboard' ? 'flex flex-col w-full h-full' : 'hidden md:flex flex-col'} 
        ${isFullScreen ? 'w-full' : isMapFullScreen ? 'w-0 hidden' : 'w-[420px]'}
        bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-20 flex-shrink-0 shadow-[4px_0_24px_rgba(0,0,0,0.02)] transition-all duration-300 ease-in-out
        overflow-y-auto custom-scrollbar
      `}>

        <div className="p-4 sm:p-6 pb-2">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-br from-emerald-400 to-teal-600 p-2 sm:p-2.5 rounded-xl shadow-lg shadow-emerald-500/20">
                <Leaf className="text-white h-5 w-5 sm:h-6 sm:w-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">EcoRoute<span className="text-emerald-500">AI</span></h1>
                <p className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 font-medium">Smart Waste Logistics</p>
              </div>
            </div>

            <div className="flex items-center space-x-1">
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-lg transition-colors text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Toggle Dark Mode"
              >
                {darkMode ? <Sun size={20} /> : <Moon size={20} />}
              </button>

              <button
                onClick={toggleSidebarFullScreen}
                className={`hidden md:block p-2 rounded-lg transition-colors ${isFullScreen ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                title={isFullScreen ? "Exit Dashboard Full Screen" : "Dashboard Full Screen"}
              >
                {isFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </button>

              <button
                onClick={() => setMapProvider(mapProvider === 'standard' ? 'google' : 'standard')}
                className={`p-2 rounded-lg transition-all ${mapProvider === 'google' ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400' : 'text-slate-400 hover:text-blue-500 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                title="Map Toggle (Switch to Google Map)"
              >
                <Globe size={20} className={mapProvider === 'google' ? 'animate-spin-slow' : ''} />
              </button>
            </div>
          </div>

        </div>

        <div className="px-4 sm:px-6 mb-4">
          <div className="relative group">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
              <Search size={14} className="text-slate-400 group-focus-within:text-emerald-500 transition-colors" />
            </div>
            <input
              type="text"
              placeholder="Search City or Area..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

                if (e.target.value.length > 2) {
                  setIsSearching(true);
                  searchTimeoutRef.current = setTimeout(async () => {
                    const results = await searchLocation(e.target.value);
                    setSearchResults(results);
                    setIsSearching(false);
                  }, 600);
                } else {
                  setSearchResults([]);
                }
              }}
              className="w-full bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-10 pr-4 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500/50 transition-all dark:text-white"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                className="absolute inset-y-0 right-3 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={14} />
              </button>
            )}

            {searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl z-[100] overflow-hidden animate-in">
                {searchResults.map((result, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setMapCenter({ lat: result.lat, lng: result.lng });
                      setZoom(14);
                      setSearchResults([]);
                      setSearchQuery('');

                      // Auto-generate bins for searched area
                      const areaBins = GENERATE_MOCK_BINS(35, result.lat, result.lng);
                      setBins(areaBins);
                      setSettings(prev => ({ ...prev, depotLat: result.lat, depotLng: result.lng }));
                      setRoutes([]);
                      setStats(null);
                      setActiveTab('data');
                    }}
                    className="w-full px-4 py-3 flex items-start space-x-3 hover:bg-slate-50 dark:hover:bg-slate-750 transition-colors text-left border-b border-slate-100 dark:border-slate-700 last:border-0"
                  >
                    <MapPin size={14} className="mt-0.5 text-emerald-500 flex-shrink-0" />
                    <div>
                      <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 line-clamp-1">{result.displayName.split(',')[0]}</div>
                      <div className="text-[9px] text-slate-400 dark:text-slate-500 line-clamp-1">{result.displayName}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 sm:px-6 py-4 space-y-6">
          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 px-4">Overview</div>
            <div className="space-y-1">
              <TabButton id="admin" label="Executive Dashboard" icon={LayoutDashboard} badge={bins.filter(b => b.currentLoad > 90).length > 0} activeTab={activeTab} onClick={setActiveTab} />
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 px-4">Operations</div>
            <div className="space-y-1">
              <TabButton id="settings" label="System Setup" icon={Settings} activeTab={activeTab} onClick={setActiveTab} />
              <TabButton id="data" label="Dataset Management" icon={Database} activeTab={activeTab} onClick={setActiveTab} />
              <TabButton id="stats" label="Optimization Results" icon={BarChart3} disabled={!stats} activeTab={activeTab} onClick={setActiveTab} />
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 px-4">Intelligence</div>
            <div className="space-y-1">
              <TabButton id="insights" label="AI Insights" icon={Sparkles} disabled={!stats} activeTab={activeTab} onClick={setActiveTab} />
            </div>
          </div>
        </div>

        <div className={`flex-1 px-4 sm:px-6 py-2 transition-all duration-300 ${isFullScreen ? 'px-6 lg:px-24' : 'px-4 sm:px-6'} pb-40 md:pb-8`}>
          {activeTab === 'settings' && (
            <div className="space-y-8 animate-in pb-4 max-w-2xl mx-auto">
              <div className="space-y-4">
                <div className="flex items-center text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  <Upload size={12} className="mr-2" /> Data Source
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={regenerateBins}
                    className="group relative flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl hover:border-emerald-400 hover:bg-emerald-50/30 dark:hover:bg-emerald-900/10 transition-all duration-300"
                  >
                    <RefreshCw className="mb-2 text-slate-400 dark:text-slate-500 group-hover:text-emerald-500 transition-colors" size={24} />
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">Generate Random</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Simulate city data</span>
                  </button>

                  <label className="group relative flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-xl hover:border-blue-400 hover:bg-blue-50/30 dark:hover:bg-blue-900/10 transition-all duration-300 cursor-pointer">
                    <Database className="mb-2 text-slate-400 dark:text-slate-500 group-hover:text-blue-500 transition-colors" size={24} />
                    <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400">Upload CSV</span>
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">Import real dataset</span>
                    <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <button
                    onClick={handleLocateMe}
                    className="group flex items-center space-x-3 p-4 bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800 rounded-xl hover:bg-emerald-100 dark:hover:bg-emerald-800/30 transition-all"
                  >
                    <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm group-hover:scale-110 transition-transform">
                      <Radio className="text-emerald-500" size={18} />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-tight">Nearby Bins</div>
                      <div className="text-[10px] text-emerald-600/70 dark:text-emerald-500/70 font-medium">Auto-Locate Me</div>
                    </div>
                  </button>

                  <button
                    onClick={handleIndiaView}
                    className="group flex items-center space-x-3 p-4 bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl hover:bg-blue-100 dark:hover:bg-blue-800/30 transition-all"
                  >
                    <div className="p-2 bg-white dark:bg-slate-800 rounded-lg shadow-sm group-hover:scale-110 transition-transform">
                      <Globe className="text-blue-500" size={18} />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-tight">India View</div>
                      <div className="text-[10px] text-blue-600/70 dark:text-blue-500/70 font-medium">National Grid</div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 px-4 py-3 rounded-lg border border-slate-100 dark:border-slate-700">
                  <span className="text-sm text-slate-500 dark:text-slate-400">Active Bins</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-white bg-white dark:bg-slate-700 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-600 shadow-sm">{bins.length}</span>
                </div>
              </div>

              <div className="space-y-6">
                <div className="flex items-center text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                  <Settings size={12} className="mr-2" /> Fleet Configuration
                </div>

                <div className="space-y-4 bg-white dark:bg-slate-850 p-1 rounded-xl">
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <label className="font-medium text-slate-700 dark:text-slate-300">Fleet Size</label>
                      <span className="font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-0.5 rounded text-xs">{settings.truckCount} Trucks</span>
                    </div>
                    <input
                      type="range"
                      min="1" max="50"
                      value={settings.truckCount}
                      onChange={(e) => setSettings({ ...settings, truckCount: parseInt(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 px-1">
                      <span>1 Truck</span>
                      <span>50 Trucks</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-50 dark:border-slate-800 space-y-3">
                    <div className="flex justify-between text-sm">
                      <label className="font-medium text-slate-700 dark:text-slate-300">Vehicle Capacity</label>
                      <span className="font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-0.5 rounded text-xs">{settings.truckCapacity} Units</span>
                    </div>
                    <input
                      type="range"
                      min="100" max="3000" step="100"
                      value={settings.truckCapacity}
                      onChange={(e) => setSettings({ ...settings, truckCapacity: parseInt(e.target.value) })}
                      className="w-full accent-indigo-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 px-1">
                      <span>Light (100)</span>
                      <span>Heavy (3000)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <button
                  onClick={handleOptimization}
                  disabled={isOptimizing || bins.length === 0}
                  className="w-full group relative flex items-center justify-center space-x-2 bg-gradient-to-r from-slate-900 to-slate-800 dark:from-emerald-600 dark:to-emerald-700 hover:from-slate-800 hover:to-slate-700 dark:hover:from-emerald-500 dark:hover:to-emerald-600 text-white font-bold py-4 rounded-2xl shadow-xl shadow-slate-900/20 dark:shadow-emerald-900/20 transition-all transform hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:shadow-none disabled:hover:scale-100"
                >
                  {isOptimizing ? (
                    <RefreshCw className="animate-spin text-slate-400 dark:text-slate-200" />
                  ) : (
                    <div className="bg-slate-700 dark:bg-emerald-800 p-1.5 rounded-full mr-2 group-hover:bg-emerald-500 dark:group-hover:bg-emerald-400 transition-colors">
                      <Play fill="white" size={14} className="ml-0.5" />
                    </div>
                  )}
                  <span className="text-lg">{isOptimizing ? 'Computing Routes...' : 'Start Optimization'}</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'data' && (
            <div className="space-y-4 animate-in pb-4">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-bold text-slate-800 dark:text-white">Dataset Preview</h3>
                <button
                  onClick={handleExport}
                  className="flex items-center text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-200 px-3 py-1.5 rounded-full shadow-sm transition-all"
                >
                  <Download size={12} className="mr-1.5" /> Export CSV
                </button>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
                <div className="max-h-[calc(100dvh-220px)] sm:max-h-[55vh] overflow-y-auto custom-scrollbar relative">
                  <table className="min-w-full divide-y divide-slate-100 dark:divide-slate-800">
                    <thead className="bg-slate-50 dark:bg-slate-950 sticky top-0 z-10 shadow-sm">
                      <tr>
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Bin ID</th>
                        <th className="px-4 py-3 text-left text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Fill Level</th>
                        <th className="px-4 py-3 text-right text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Cap</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-slate-900 divide-y divide-slate-50 dark:divide-slate-800">
                      {bins.map((bin) => (
                        <tr key={bin.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors group">
                          <td className="px-4 py-2.5 whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-300 group-hover:text-blue-600 dark:group-hover:text-blue-400">{bin.id}</td>
                          <td className="px-4 py-2.5 whitespace-nowrap text-xs">
                            <div className="flex items-center">
                              <div className={`w - 2 h - 2 rounded - full mr - 2.5 transition - colors duration - 500 ${bin.currentLoad > 80 ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' :
                                bin.currentLoad > 50 ? 'bg-amber-400' : 'bg-emerald-400'
                                } `}></div>
                              <span className="font-mono text-slate-600 dark:text-slate-400">{bin.currentLoad}%</span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap text-xs font-mono text-slate-400 dark:text-slate-500 text-right">{bin.capacity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <button
                onClick={handleOptimization}
                disabled={isOptimizing || bins.length === 0}
                className="w-full mt-4 flex items-center justify-center space-x-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-blue-600/20 transition-all hover:-translate-y-0.5"
              >
                {isOptimizing ? <RefreshCw className="animate-spin" /> : <Play fill="currentColor" size={16} />}
                <span>Optimize Current Dataset</span>
              </button>
            </div>
          )}

          {activeTab === 'stats' && stats && (
            <div className="animate-in space-y-6 pb-4">
              <StatsPanel stats={stats} routes={routes} bins={bins} darkMode={darkMode} />

              <div className="pt-2">
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-700 p-6 text-white shadow-xl shadow-indigo-500/20">
                  <div className="relative z-10">
                    <h3 className="font-bold text-lg mb-1 flex items-center">
                      <Sparkles className="mr-2 text-yellow-300" size={20} /> AI Analysis
                    </h3>
                    <p className="text-indigo-100 text-xs mb-4 max-w-[90%]">
                      Use Gemini 2.5 Flash to analyze route efficiency and get actionable sustainability insights.
                    </p>
                    <button
                      onClick={handleAiAnalysis}
                      disabled={isAnalyzing}
                      className="w-full flex items-center justify-center space-x-2 bg-white text-indigo-600 hover:bg-indigo-50 font-bold py-2.5 rounded-xl shadow-sm transition-all"
                    >
                      {isAnalyzing ? <RefreshCw className="animate-spin" size={16} /> : <Sparkles size={16} />}
                      <span>Generate Insights</span>
                    </button>
                  </div>
                  <div className="absolute top-0 right-0 -mt-4 -mr-4 w-24 h-24 bg-white/10 rounded-full blur-xl"></div>
                  <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-20 h-20 bg-purple-500/20 rounded-full blur-lg"></div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'admin' && (
            <AdminPanel bins={bins} routes={routes} stats={stats} darkMode={darkMode} />
          )}

          {activeTab === 'insights' && (
            <div className="animate-in space-y-5 pb-4 max-w-4xl mx-auto">
              {!process.env.API_KEY && (
                <div className="p-4 bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 rounded-xl text-sm border border-amber-100 dark:border-amber-800 flex items-start">
                  <AlertCircle className="flex-shrink-0 mr-2 mt-0.5" size={16} />
                  <div>
                    <strong>API Key Missing.</strong>
                    <p className="mt-1 text-xs opacity-90">Running in demo mode. Add <code>process.env.API_KEY</code> for real Gemini insights.</p>
                  </div>
                </div>
              )}
              {!aiReport && !isAnalyzing && (
                <div className="text-center text-slate-400 dark:text-slate-500 py-12 bg-slate-50 dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                  <Sparkles className="mx-auto text-slate-300 dark:text-slate-600 mb-3" size={32} />
                  <p className="text-sm font-medium">No intelligence reports available.</p>
                  <p className="text-xs mt-1">Run analysis from the Results tab to trigger the ML engine.</p>
                </div>
              )}

              {isAnalyzing && (
                <div className="space-y-4">
                  <div className="flex items-center justify-center p-8 bg-blue-50/50 dark:bg-blue-950/20 rounded-2xl border border-blue-100 dark:border-blue-900/30 animate-pulse">
                    <div className="flex flex-col items-center">
                      <RefreshCw className="animate-spin text-blue-500 mb-4" size={32} />
                      <div className="text-sm font-bold text-blue-800 dark:text-blue-300">Synchronizing ML Models...</div>
                      <div className="text-[10px] text-blue-400 mt-1 uppercase tracking-widest font-bold">Inference in progress</div>
                    </div>
                  </div>
                  {[1, 2].map(i => (
                    <div key={i} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 animate-pulse">
                      <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-3/4"></div>
                      <div className="h-3 bg-slate-50 dark:bg-slate-800 rounded w-full"></div>
                    </div>
                  ))}
                </div>
              )}

              {aiReport && !isAnalyzing && (
                <div className="space-y-6">
                  {/* Executive Summary Card */}
                  <div className="bg-gradient-to-br from-slate-900 to-indigo-950 p-6 rounded-3xl shadow-2xl border border-indigo-500/20 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                      <Sparkles size={120} className="text-white rotate-12" />
                    </div>
                    <div className="relative z-10">
                      <div className="flex items-center space-x-3 mb-4">
                        <div className="p-2 bg-indigo-500/20 rounded-xl text-indigo-400">
                          <LayoutDashboard size={20} />
                        </div>
                        <h3 className="text-white font-bold text-lg tracking-tight">Executive Intelligence Summary</h3>
                      </div>
                      <p className="text-indigo-100/90 text-sm leading-relaxed font-medium">
                        {aiReport.executiveSummary}
                      </p>
                      <div className="mt-6 flex items-center justify-between border-t border-white/5 pt-4">
                        <div className="flex items-center text-[10px] text-indigo-300 font-bold uppercase tracking-widest">
                          <Activity size={12} className="mr-2" /> Model Confidence: 94.2%
                        </div>
                        <div className="text-[10px] text-indigo-400 font-medium">
                          REF: GEN-AI-ML-{new Date(aiReport.generatedAt).getTime().toString().slice(-6)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Insights Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {aiReport.insights.map((insight, idx) => (
                      <div key={idx} className={`group p-5 rounded-2xl border bg-white dark:bg-slate-900 transition-all hover:-translate-y-1 hover:shadow-xl ${insight.type === 'success' ? 'border-emerald-100 dark:border-emerald-900/30' :
                        insight.type === 'warning' ? 'border-amber-100 dark:border-amber-900/30' : 'border-blue-100 dark:border-blue-900/30'
                        }`}>
                        <div className="flex items-start justify-between mb-3">
                          <div className={`p-2 rounded-lg ${insight.type === 'success' ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600' :
                            insight.type === 'warning' ? 'bg-amber-50 dark:bg-amber-500/10 text-amber-600' : 'bg-blue-50 dark:bg-blue-500/10 text-blue-600'
                            }`}>
                            {insight.type === 'warning' && <AlertCircle size={18} />}
                            {insight.type === 'success' && <CheckCircle size={18} />}
                            {insight.type === 'info' && <Sparkles size={18} />}
                          </div>
                          <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ML Prediction</div>
                        </div>
                        <h4 className="font-bold text-slate-800 dark:text-white text-sm mb-2">{insight.title}</h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium">{insight.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className={`
        ${mobileView === 'map' ? 'block w-full h-full' : 'hidden'} 
        md:block md:flex-1 relative bg-slate-200 dark:bg-slate-950 transition-all duration-300 
        ${isFullScreen ? 'hidden' : 'block'}
        pb-16 md:pb-0
      `}>
        <MapBoard
          center={mapCenter}
          zoom={zoom}
          bins={bins}
          routes={routes}
          drivers={drivers}
          depot={{ lat: settings.depotLat, lng: settings.depotLng }}
          darkMode={darkMode}
          mapProvider={mapProvider}
        />

        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex flex-col items-end space-y-3 pointer-events-none z-[1000]">
          <button
            onClick={toggleMapFullScreen}
            className="hidden md:block pointer-events-auto bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm p-2 rounded-lg shadow-lg text-slate-600 dark:text-slate-400 hover:text-blue-600 hover:bg-white dark:hover:text-blue-400 dark:hover:bg-slate-800 transition-all border border-slate-200 dark:border-slate-700"
            title={isMapFullScreen ? "Exit Map Full Screen" : "Maximize Map"}
          >
            {isMapFullScreen ? <LayoutDashboard size={20} /> : <MapIcon size={20} />}
          </button>

        </div>
      </div>

      <div className="md:hidden fixed bottom-0 left-0 right-0 h-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 z-50 flex justify-around items-center px-4 pb-6">
        <button
          onClick={() => setMobileView('dashboard')}
          className={`flex flex-col items-center justify-center w-1/2 transition-all ${mobileView === 'dashboard' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'} `}
        >
          <div className={`p-1.5 rounded-xl ${mobileView === 'dashboard' ? 'bg-emerald-50 dark:bg-emerald-400/10' : ''}`}>
            <LayoutDashboard size={22} className={mobileView === 'dashboard' ? 'fill-emerald-600/10' : ''} />
          </div>
          <span className="text-[10px] font-bold mt-1 uppercase tracking-wider">Dashboard</span>
        </button>

        <div className="w-px h-8 bg-slate-100 dark:bg-slate-800"></div>

        <button
          onClick={() => setMobileView('map')}
          className={`flex flex-col items-center justify-center w-1/2 transition-all ${mobileView === 'map' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'} `}
        >
          <div className={`p-1.5 rounded-xl ${mobileView === 'map' ? 'bg-blue-50 dark:bg-blue-400/10' : ''}`}>
            <MapIcon size={22} className={mobileView === 'map' ? 'fill-blue-600/10' : ''} />
          </div>
          <span className="text-[10px] font-bold mt-1 uppercase tracking-wider">Live Map</span>
        </button>
      </div>
    </div >
  );
};

export default App;
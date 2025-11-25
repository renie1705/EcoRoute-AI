import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Bin, Route, OptimizationSettings, OptimizationStats, AiInsight } from './types';
import { GENERATE_MOCK_BINS, GENERATE_INDIA_DATASET, INITIAL_SETTINGS, DEFAULT_CENTER, INDIA_CENTER, DEFAULT_ZOOM, INDIA_ZOOM } from './constants';
import { solveVRP, calculateStats } from './services/vrpEngine';
import { analyzeRoutesWithGemini } from './services/geminiService';
import MapBoard from './components/MapBoard';
import StatsPanel from './components/StatsPanel';
import AdminPanel from './components/AdminPanel';
import { Settings, RefreshCw, Upload, Sparkles, AlertCircle, Play, CheckCircle, Database, Download, Map as MapIcon, BarChart3, ChevronRight, Leaf, Radio, Wifi, Globe, Server, Activity, LayoutDashboard, Truck, ClipboardList, Maximize2, Minimize2, Menu, LucideIcon, Moon, Sun } from 'lucide-react';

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
      className={`group relative flex items-center w-full px-4 py-3 rounded-xl transition-all duration-200 text-left mb-1 ${
        activeTab === id 
          ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm ring-1 ring-slate-200 dark:ring-slate-700' 
          : 'text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-slate-200'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      <Icon size={18} className={`mr-3 flex-shrink-0 transition-colors ${activeTab === id ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-300'}`} />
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
  const [insights, setInsights] = useState<AiInsight[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('settings');
  const [mapCenter, setMapCenter] = useState(DEFAULT_CENTER);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [isFullScreen, setIsFullScreen] = useState(false); // Sidebar Full Screen
  const [isMapFullScreen, setIsMapFullScreen] = useState(false); // Map Full Screen
  const [mobileView, setMobileView] = useState<'dashboard' | 'map'>('dashboard'); // Mobile View Toggle
  
  // Theme State
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark';
    }
    return false;
  });

  // Live Telemetry States
  const [isLive, setIsLive] = useState(false);
  const [telemetryLogs, setTelemetryLogs] = useState<string[]>([]);
  const logsEndRef = useRef<HTMLDivElement>(null);

  // Load initial data
  useEffect(() => {
    const initialBins = GENERATE_MOCK_BINS(40, DEFAULT_CENTER.lat, DEFAULT_CENTER.lng);
    setBins(initialBins);
  }, []);

  // Handle Dark Mode
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [darkMode]);

  // Scroll logs to bottom
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [telemetryLogs]);

  // Trigger resize event when toggling full screen to ensure charts/map redraw
  useEffect(() => {
    const timer = setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
    }, 300);
    return () => clearTimeout(timer);
  }, [isFullScreen, isMapFullScreen, mobileView]);

  // Live Telemetry Logic
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    
    if (isLive) {
      const isIndiaContext = Math.abs(mapCenter.lat - INDIA_CENTER.lat) < 5;

      // SBM Simulation: Connect and Fetch
      if (!isIndiaContext) {
            // Only start sequence if logs are empty (first run) or we aren't already connected
            if (telemetryLogs.length === 0 || !telemetryLogs[telemetryLogs.length - 1].includes('HTTP')) {
              const now = new Date().toLocaleTimeString();
              setTelemetryLogs(prev => [...prev, `[SYS] ${now} | Initializing SSL handshake with sbm.gov.in...`]);
              
              timeouts.push(setTimeout(() => setTelemetryLogs(prev => [...prev, `[NET] ${new Date().toLocaleTimeString()} | GET /api/v1/states/all`]), 800));
              timeouts.push(setTimeout(() => setTelemetryLogs(prev => [...prev, `[ACK] ${new Date().toLocaleTimeString()} | 200 OK - Found 36 States/UTs`]), 1600));
              timeouts.push(setTimeout(() => setTelemetryLogs(prev => [...prev, `[DATA] ${new Date().toLocaleTimeString()} | Fetching District-level aggregates (736 Districts)...`]), 2400));
              
              timeouts.push(setTimeout(() => {
                setTelemetryLogs(prev => [...prev, `[DATA] ${new Date().toLocaleTimeString()} | Rendering geospatial layer...`]);
                
                const indiaBins = GENERATE_INDIA_DATASET();
                const indiaSettings: OptimizationSettings = {
                  truckCount: 30,
                  truckCapacity: 3000,
                  depotLat: INDIA_CENTER.lat,
                  depotLng: INDIA_CENTER.lng
                };

                setBins(indiaBins);
                setMapCenter(INDIA_CENTER);
                setZoom(INDIA_ZOOM);
                setSettings(indiaSettings);
                
                // Auto-calculate results for immediate visualization
                setTelemetryLogs(prev => [...prev, `[SYS] ${new Date().toLocaleTimeString()} | Computing optimal logistics network...`]);
                
                // We use the local 'indiaSettings' object because setSettings is async
                const optimizedRoutes = solveVRP(indiaBins, indiaSettings);
                const computedStats = calculateStats(optimizedRoutes);
                
                setRoutes(optimizedRoutes);
                setStats(computedStats);
                
                setTelemetryLogs(prev => [...prev, `[SUCCESS] ${new Date().toLocaleTimeString()} | Routing Complete. Efficiency: ${computedStats.efficiency}%`]);
                setActiveTab('stats'); 
              }, 3200));
            }
      } else {
        // Only start the data stream interval IF we are already in the India context
        interval = setInterval(() => {
          const timestamp = new Date().toLocaleTimeString([], { hour12: false });
          
          // Update Logs (SBM Only)
          const regions = ['MH', 'DL', 'KA', 'TN', 'WB', 'TS', 'GJ', 'UP', 'RJ', 'KL', 'AP', 'MP'];
          const statuses = ['Bin_Overflow', 'Collection_Pending', 'Vehicle_Arrived', 'Weighbridge_Sync'];
          const randIdx = Math.floor(Math.random() * regions.length);
          const region = regions[randIdx];
          const status = statuses[Math.floor(Math.random() * statuses.length)];
          const districtId = Math.floor(Math.random() * 75) + 1;
          
          if (Math.random() > 0.4) {
              setTelemetryLogs(prev => {
                const newLogs = [...prev, `[SBM_API] ${timestamp} | ${region}-DIST-${districtId} | ${status}`];
                return newLogs.slice(-8); // Keep last 8 logs
              });
          }

          // Update Bins (SBM Burst Mode)
          setBins(currentBins => 
            currentBins.map(bin => {
                if (Math.random() > 0.9 && bin.currentLoad < 100) {
                  // Higher jump for "regional report" updates
                  const increment = Math.floor(Math.random() * 12) + 5;
                  return { ...bin, currentLoad: Math.min(100, bin.currentLoad + increment) };
                }
              return bin;
            })
          );
        }, 800); 
      }
    } else {
      setTelemetryLogs([]);
    }
    
    // Cleanup function
    return () => {
      if (interval) clearInterval(interval);
      timeouts.forEach(clearTimeout);
    };
  }, [isLive, mapCenter.lat]);

  const handleOptimization = useCallback(() => {
    if (bins.length === 0) return;
    setIsOptimizing(true);
    // Simulate processing time for UX
    setTimeout(() => {
      const optimizedRoutes = solveVRP(bins, settings);
      const computedStats = calculateStats(optimizedRoutes);
      setRoutes(optimizedRoutes);
      setStats(computedStats);
      setIsOptimizing(false);
      setActiveTab('stats');
      
      // Clear old insights
      setInsights([]);
    }, 800);
  }, [bins, settings]);

  const handleAiAnalysis = async () => {
    if (!stats || routes.length === 0) return;
    setIsAnalyzing(true);
    const result = await analyzeRoutesWithGemini(routes, stats, process.env.API_KEY);
    setInsights(result);
    setIsAnalyzing(false);
    setActiveTab('insights');
  };

  const regenerateBins = () => {
    const newBins = GENERATE_MOCK_BINS(Math.floor(Math.random() * 30) + 20, DEFAULT_CENTER.lat, DEFAULT_CENTER.lng);
    setBins(newBins);
    setMapCenter(DEFAULT_CENTER);
    setZoom(DEFAULT_ZOOM);
    setRoutes([]);
    setStats(null);
    setInsights([]);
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
            // Strict Validation Check
            if (Number.isFinite(lat) && Number.isFinite(lng) && !isNaN(lat) && !isNaN(lng)) {
                newBins.push({
                  id: cols[0] || `bin-${idx}`,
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
            setRoutes([]); // Clear routes on new data
            setStats(null);
            
            // Calculate new center based on data
            const avgLat = newBins.reduce((sum, b) => sum + b.lat, 0) / newBins.length;
            const avgLng = newBins.reduce((sum, b) => sum + b.lng, 0) / newBins.length;
            
            if (Number.isFinite(avgLat) && Number.isFinite(avgLng)) {
              const newCenter = { lat: avgLat, lng: avgLng };
              setMapCenter(newCenter);
              setSettings(prev => ({
                ...prev,
                depotLat: avgLat,
                depotLng: avgLng
              }));
            } else {
               // Fallback if calculations fail to prevent map crash
               setMapCenter(DEFAULT_CENTER);
               setSettings(prev => ({
                 ...prev,
                 depotLat: DEFAULT_CENTER.lat,
                 depotLng: DEFAULT_CENTER.lng
               }));
            }
            
            setZoom(DEFAULT_ZOOM); 
            setActiveTab('data'); // Switch to data tab to show uploaded data
        } else {
            alert('Invalid CSV format or data. Expected format: id,lat,lng,capacity,currentLoad');
        }
      };
      reader.readAsText(file);
    }
  };

  const handleExport = () => {
    const headers = ['id,lat,lng,capacity,currentLoad,lastCollected'];
    const rows = bins.map(b => `${b.id},${b.lat},${b.lng},${b.capacity},${b.currentLoad},${b.lastCollected}`);
    const csvContent = "data:text/csv;charset=utf-8," + [headers, ...rows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "bins_export.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const toggleSidebarFullScreen = () => {
    const newState = !isFullScreen;
    setIsFullScreen(newState);
    if (newState) setIsMapFullScreen(false); // Disable map full screen if sidebar expands
  };

  const toggleMapFullScreen = () => {
    const newState = !isMapFullScreen;
    setIsMapFullScreen(newState);
    if (newState) setIsFullScreen(false); // Disable sidebar full screen if map expands
  };

  return (
    <div className="flex h-[100dvh] w-full bg-slate-50 dark:bg-slate-950 overflow-hidden font-sans transition-colors duration-300">
      {/* Sidebar - Dynamic Width */}
      <div className={`
        ${mobileView === 'dashboard' ? 'flex w-full h-full' : 'hidden'} 
        md:flex 
        ${isFullScreen ? 'w-full' : isMapFullScreen ? 'w-0 hidden' : 'w-[420px]'} 
        bg-white dark:bg-slate-900 flex-col border-r border-slate-200 dark:border-slate-800 z-20 flex-shrink-0 shadow-[4px_0_24px_rgba(0,0,0,0.02)] transition-all duration-300 ease-in-out
        overflow-y-auto custom-scrollbar
      `}>
        
        {/* Header */}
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
              {/* Theme Toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className="p-2 rounded-lg transition-colors text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                title="Toggle Dark Mode"
              >
                {darkMode ? <Sun size={20} /> : <Moon size={20} />}
              </button>
              
              {/* Full Screen Toggle (Hidden on mobile) */}
              <button 
                 onClick={toggleSidebarFullScreen}
                 className={`hidden md:block p-2 rounded-lg transition-colors ${isFullScreen ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200' : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
                 title={isFullScreen ? "Exit Dashboard Full Screen" : "Dashboard Full Screen"}
              >
                {isFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
              </button>
            </div>
          </div>
          
          {/* Live Monitor Card */}
          <div className={`p-4 rounded-xl border transition-all duration-300 ${isLive ? 'bg-slate-900 border-slate-800 shadow-xl' : 'bg-white dark:bg-slate-850 border-slate-200 dark:border-slate-800 shadow-sm'}`}>
            <div className="flex items-center justify-between mb-3">
               <div className="flex items-center space-x-3">
                  <div className={`p-2 rounded-lg ${isLive ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                    <Globe size={18} className={isLive ? 'animate-pulse' : ''} />
                  </div>
                  <div>
                    <div className={`text-sm font-bold ${isLive ? 'text-white' : 'text-slate-700 dark:text-slate-300'}`}>Live Telemetry</div>
                    <div className={`text-[10px] ${isLive ? 'text-blue-400' : 'text-slate-400 dark:text-slate-500'}`}>
                      {isLive ? 'Connected to SBM Gov API' : 'System Offline'}
                    </div>
                  </div>
               </div>
               <button 
                  onClick={() => setIsLive(!isLive)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-slate-900 ${isLive ? 'bg-blue-600' : 'bg-slate-200 dark:bg-slate-700'}`}
                >
                  <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition duration-200 ease-in-out ${isLive ? 'translate-x-6' : 'translate-x-1'}`} />
                </button>
            </div>

            {/* Simulated Terminal Log */}
            <div className={`overflow-hidden transition-all duration-300 ${isLive ? 'max-h-52 opacity-100 mt-3 pt-3 border-t border-slate-700' : 'max-h-0 opacity-0'}`}>
               <div className="bg-black/40 rounded-lg p-2.5 font-mono text-[9px] h-24 overflow-hidden relative">
                 <div className="absolute top-0 right-0 p-1 text-slate-500 bg-slate-900/80 rounded-bl-lg z-10">
                   <Server size={10} />
                 </div>
                 <div className="space-y-1.5">
                   {telemetryLogs.map((log, i) => (
                     <div key={i} className={`truncate ${log.includes('SBM') ? 'text-blue-300' : 'text-slate-400'}`}>
                       {log}
                     </div>
                   ))}
                   <div ref={logsEndRef} />
                 </div>
               </div>
            </div>
          </div>
        </div>

        {/* Categorized Navigation */}
        <div className="px-4 sm:px-6 py-4 space-y-6">
          
          {/* Operations Group */}
          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 pl-3">Operations</div>
            <div className="space-y-1">
              <TabButton id="settings" label="System Setup" icon={Settings} activeTab={activeTab} onClick={setActiveTab} />
              <TabButton id="data" label="Dataset Management" icon={Database} activeTab={activeTab} onClick={setActiveTab} />
              <TabButton id="stats" label="Optimization Results" icon={BarChart3} disabled={!stats} activeTab={activeTab} onClick={setActiveTab} />
            </div>
          </div>

          {/* Intelligence Group */}
          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest mb-3 pl-3">Intelligence</div>
            <div className="space-y-1">
              <TabButton id="admin" label="Admin Console" icon={LayoutDashboard} badge={bins.filter(b => b.currentLoad > 90).length > 0} activeTab={activeTab} onClick={setActiveTab} />
              <TabButton id="insights" label="AI Insights" icon={Sparkles} disabled={!stats} activeTab={activeTab} onClick={setActiveTab} />
            </div>
          </div>
        </div>

        {/* Scrollable Content Area */}
        <div className={`flex-1 px-4 sm:px-6 py-2 transition-all duration-300 ${isFullScreen ? 'px-6 lg:px-24' : 'px-4 sm:px-6'} pb-40 md:pb-8`}>
          {activeTab === 'settings' && (
            <div className="space-y-8 animate-in pb-4 max-w-2xl mx-auto">
              {/* Data Source Section */}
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
                
                <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 px-4 py-3 rounded-lg border border-slate-100 dark:border-slate-700">
                  <span className="text-sm text-slate-500 dark:text-slate-400">Active Bins</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-white bg-white dark:bg-slate-700 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-600 shadow-sm">{bins.length}</span>
                </div>
              </div>

              {/* Parameters Section */}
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
                      onChange={(e) => setSettings({...settings, truckCount: parseInt(e.target.value)})}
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
                      onChange={(e) => setSettings({...settings, truckCapacity: parseInt(e.target.value)})}
                      className="w-full accent-indigo-600"
                    />
                    <div className="flex justify-between text-[10px] text-slate-400 dark:text-slate-500 px-1">
                      <span>Light (100)</span>
                      <span>Heavy (3000)</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Button */}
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
                                 <div className={`w-2 h-2 rounded-full mr-2.5 transition-colors duration-500 ${
                                   bin.currentLoad > 80 ? 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]' : 
                                   bin.currentLoad > 50 ? 'bg-amber-400' : 'bg-emerald-400'
                                 }`}></div>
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
              <StatsPanel stats={stats} routes={routes} darkMode={darkMode} />
              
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
                      {isAnalyzing ? <RefreshCw className="animate-spin" size={16}/> : <Sparkles size={16} />}
                      <span>Generate Insights</span>
                    </button>
                  </div>
                  {/* Decorative circles */}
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
               {insights.length === 0 && !isAnalyzing && (
                 <div className="text-center text-slate-400 dark:text-slate-500 py-12 bg-slate-50 dark:bg-slate-900 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800">
                   <Sparkles className="mx-auto text-slate-300 dark:text-slate-600 mb-3" size={32} />
                   <p className="text-sm font-medium">No insights generated yet.</p>
                   <p className="text-xs mt-1">Run analysis from the Results tab.</p>
                 </div>
               )}
               {isAnalyzing && (
                 <div className="space-y-4">
                   {[1, 2, 3].map(i => (
                     <div key={i} className="p-4 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm space-y-3 animate-pulse">
                       <div className="h-4 bg-slate-100 dark:bg-slate-800 rounded w-3/4"></div>
                       <div className="h-3 bg-slate-50 dark:bg-slate-800 rounded w-full"></div>
                       <div className="h-3 bg-slate-50 dark:bg-slate-800 rounded w-5/6"></div>
                     </div>
                   ))}
                 </div>
               )}
               {insights.map((insight, idx) => (
                 <div key={idx} className={`group p-5 rounded-2xl border-l-[6px] shadow-[0_4px_20px_rgba(0,0,0,0.03)] bg-white dark:bg-slate-900 transition-all hover:-translate-y-1 ${
                   insight.type === 'success' ? 'border-emerald-500' : 
                   insight.type === 'warning' ? 'border-amber-400' : 'border-blue-500'
                   }`}>
                   <h4 className={`font-bold text-sm flex items-center mb-2 ${
                     insight.type === 'success' ? 'text-emerald-700 dark:text-emerald-400' : 
                     insight.type === 'warning' ? 'text-amber-700 dark:text-amber-400' : 'text-blue-700 dark:text-blue-400'
                   }`}>
                     {insight.type === 'warning' && <AlertCircle size={18} className="mr-2"/>}
                     {insight.type === 'success' && <CheckCircle size={18} className="mr-2"/>}
                     {insight.type === 'info' && <Sparkles size={18} className="mr-2"/>}
                     {insight.title}
                   </h4>
                   <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed font-medium opacity-90">{insight.description}</p>
                 </div>
               ))}
             </div>
          )}
        </div>
      </div>

      {/* Map Area */}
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
          depot={{ lat: settings.depotLat, lng: settings.depotLng }}
          darkMode={darkMode}
        />
        
        {/* Floating HUD Overlay */}
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex flex-col items-end space-y-3 pointer-events-none z-[1000]">
          
          {/* Map Full Screen Toggle (Hidden on mobile) */}
          <button 
             onClick={toggleMapFullScreen}
             className="hidden md:block pointer-events-auto bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm p-2 rounded-lg shadow-lg text-slate-600 dark:text-slate-400 hover:text-blue-600 hover:bg-white dark:hover:text-blue-400 dark:hover:bg-slate-800 transition-all border border-slate-200 dark:border-slate-700"
             title={isMapFullScreen ? "Exit Map Full Screen" : "Maximize Map"}
          >
             {isMapFullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
          </button>
          
          {isLive && (
             <div className="flex items-center px-3 py-1.5 rounded-full shadow-lg backdrop-blur-sm animate-in transition-colors duration-500 bg-blue-600/90 text-white">
               <span className="relative flex h-2.5 w-2.5 mr-2">
                 <span className="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 bg-blue-200"></span>
                 <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white"></span>
               </span>
               <span className="text-xs font-bold tracking-wider">SBM GOV LINK</span>
             </div>
          )}
          
          {stats && (
            <div className="backdrop-blur-md bg-slate-900/80 dark:bg-slate-950/80 p-1.5 rounded-2xl shadow-2xl border border-white/10 animate-in pointer-events-auto max-w-[200px] sm:max-w-none">
              <div className="flex flex-wrap sm:flex-nowrap justify-center items-center space-x-0 divide-x divide-white/10">
                <div className="px-3 sm:px-5 py-2 text-center">
                  <div className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Vehicles</div>
                  <div className="text-lg sm:text-xl font-bold text-white tabular-nums">{routes.length}</div>
                </div>
                <div className="px-3 sm:px-5 py-2 text-center">
                  <div className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-0.5">Total Dist</div>
                  <div className="text-lg sm:text-xl font-bold text-white tabular-nums">{stats.totalDistance}<span className="text-xs font-normal text-slate-500 ml-0.5">km</span></div>
                </div>
                <div className="px-3 sm:px-5 py-2 text-center">
                  <div className="text-[9px] sm:text-[10px] text-emerald-400/80 font-bold uppercase tracking-wider mb-0.5">Savings</div>
                  <div className="text-lg sm:text-xl font-bold text-emerald-400 tabular-nums">{stats.fuelSaved}<span className="text-xs font-normal text-emerald-600/80 ml-0.5">L</span></div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 z-50 flex justify-around items-center px-2 pb-4">
         <button 
           onClick={() => setMobileView('dashboard')}
           className={`flex flex-col items-center justify-center p-2 rounded-lg transition-all ${mobileView === 'dashboard' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}
         >
           <LayoutDashboard size={20} className={mobileView === 'dashboard' ? 'fill-emerald-100 dark:fill-emerald-900' : ''} />
           <span className="text-[10px] font-bold mt-1">Dashboard</span>
         </button>

         <div className="w-px h-8 bg-slate-100 dark:bg-slate-800"></div>

         <button 
           onClick={() => setMobileView('map')}
           className={`flex flex-col items-center justify-center p-2 rounded-lg transition-all ${mobileView === 'map' ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`}
         >
           <MapIcon size={20} className={mobileView === 'map' ? 'fill-blue-100 dark:fill-blue-900' : ''} />
           <span className="text-[10px] font-bold mt-1">Live Map</span>
         </button>
      </div>
    </div>
  );
};

export default App;
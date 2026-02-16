import React, { useState, useMemo } from 'react';
import { Bin, Route, OptimizationStats, AdminAlert } from '../types';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, CartesianGrid
} from 'recharts';
import {
  AlertTriangle, Users, Truck, Fuel, TrendingUp,
  ShieldCheck, AlertOctagon, Activity, Filter, CheckCircle2, Search, Calendar, MapPin, LucideIcon, Brain, Cpu, Database
} from 'lucide-react';

interface AdminPanelProps {
  bins: Bin[];
  routes: Route[];
  stats: OptimizationStats | null;
  darkMode: boolean;
}

const WEEKLY_TREND_DATA = [
  { name: 'Mon', collected: 450, cost: 210 },
  { name: 'Tue', collected: 520, cost: 240 },
  { name: 'Wed', collected: 480, cost: 225 },
  { name: 'Thu', collected: 610, cost: 290 },
  { name: 'Fri', collected: 550, cost: 260 },
  { name: 'Sat', collected: 680, cost: 310 },
  { name: 'Sun', collected: 400, cost: 190 },
];

const MONTHLY_TREND_DATA = [
  { name: 'Week 1', collected: 2100, cost: 950 },
  { name: 'Week 2', collected: 2450, cost: 1100 },
  { name: 'Week 3', collected: 2200, cost: 980 },
  { name: 'Week 4', collected: 2800, cost: 1350 },
];

const FLEET_STATUS_DATA = [
  { name: 'En Route', value: 65, color: '#10b981', type: 'active' },
  { name: 'Idle', value: 25, color: '#64748b', type: 'idle' },
  { name: 'Maintenance', value: 10, color: '#f59e0b', type: 'idle' },
];

interface CategoryButtonProps {
  label: string;
  active: boolean;
  onClick: () => void;
  count?: number;
}

const CategoryButton: React.FC<CategoryButtonProps> = ({ label, active, onClick, count }) => (
  <button
    onClick={onClick}
    className={`px-3 py-1 rounded-full text-[10px] font-bold transition-colors border ${active
      ? 'bg-slate-800 text-white border-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:border-slate-200'
      : 'bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700 dark:hover:border-slate-600'
      }`}
  >
    {label} {count !== undefined && <span className={`ml-1 opacity-70 ${active ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400'}`}>({count})</span>}
  </button>
);

interface StatCardProps {
  title: string;
  value: string | number;
  subtext: string;
  icon: LucideIcon;
  color: string;
  trend?: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, subtext, icon: Icon, color, trend }) => (
  <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 relative overflow-hidden group flex flex-col justify-between h-full min-h-[110px]">
    <div className={`absolute -bottom-6 -right-6 opacity-5 group-hover:opacity-10 transition-opacity transform -rotate-12 ${color.replace('bg-', 'text-')}`}>
      <Icon size={96} />
    </div>

    <div className="relative z-10">
      <div className="flex justify-between items-start mb-3 sm:mb-4">
        <div className={`w-10 h-10 rounded-xl ${color} bg-opacity-10 dark:bg-opacity-20 text-opacity-100 flex items-center justify-center`}>
          <Icon size={20} className={`${color.replace('bg-', 'text-')}`} />
        </div>

        {trend && (
          <div className="flex items-center text-[10px] sm:text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded-full border border-emerald-100 dark:border-emerald-800">
            <TrendingUp size={12} className="mr-1" /> {trend}
          </div>
        )}
      </div>
      <h3 className="text-slate-400 dark:text-slate-500 text-[10px] sm:text-xs font-bold uppercase tracking-wider mb-1">{title}</h3>
      <div className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-white tracking-tight">{value}</div>
    </div>
    <div className="text-[10px] sm:text-xs text-slate-400 dark:text-slate-500 mt-2 font-medium truncate relative z-10">{subtext}</div>
  </div>
);

const AdminPanel: React.FC<AdminPanelProps> = ({ bins, routes, stats, darkMode }) => {
  const [alertSeverityFilter, setAlertSeverityFilter] = useState<'all' | 'critical' | 'warning'>('all');
  const [locationSearch, setLocationSearch] = useState('');
  const [timeFilter, setTimeFilter] = useState<'all' | '24h' | '7d'>('all');
  const [fleetFilter, setFleetFilter] = useState<'all' | 'active' | 'idle'>('all');
  const [timeRange, setTimeRange] = useState<'weekly' | 'monthly'>('weekly');

  const criticalBins = bins.filter(b => b.currentLoad > 90);
  const currentTotalLoad = bins.reduce((acc, b) => acc + b.currentLoad, 0);
  const systemLoadPercentage = bins.length > 0 ? Math.round((currentTotalLoad / (bins.length * 100)) * 100) : 0;

  const allAlerts: AdminAlert[] = useMemo(() => [
    ...criticalBins.map(b => ({
      id: `alert-${b.id}`,
      severity: 'critical' as const,
      message: `Bin ${b.id} overflow risk (${b.currentLoad}%)`,
      timestamp: 'Just now',
      location: `${b.lat.toFixed(4)}, ${b.lng.toFixed(4)}`
    })),
    { id: 'a4', severity: 'warning', message: 'Truck T-4 maintenance due in 200km', timestamp: '2h ago', location: 'Depot' },
    { id: 'a5', severity: 'info', message: 'Shift start: Morning Crew', timestamp: '5h ago', location: 'HQ' },
    { id: 'a6', severity: 'warning', message: 'Low network signal detected', timestamp: '1d ago', location: 'Zone B-12' },
    { id: 'a7', severity: 'critical', message: 'Unauthorized bin movement', timestamp: '4d ago', location: 'Market St.' }
  ], [criticalBins]);

  const filteredAlerts = useMemo(() => {
    return allAlerts.filter(a => {
      if (alertSeverityFilter !== 'all' && a.severity !== alertSeverityFilter) return false;
      if (locationSearch && !a.location.toLowerCase().includes(locationSearch.toLowerCase())) return false;

      if (timeFilter === '24h') {
        const isRecent = a.timestamp.includes('now') || a.timestamp.includes('h ago');
        if (!isRecent) return false;
      } else if (timeFilter === '7d') {
        const isWeek = a.timestamp.includes('now') || a.timestamp.includes('h ago') || a.timestamp.includes('d ago');
        if (!isWeek) return false;
      }

      return true;
    });
  }, [allAlerts, alertSeverityFilter, locationSearch, timeFilter]);

  const filteredFleetStatus = FLEET_STATUS_DATA.filter(d => {
    if (fleetFilter === 'all') return true;
    return d.type === fleetFilter;
  });

  const chartData = timeRange === 'weekly' ? WEEKLY_TREND_DATA : MONTHLY_TREND_DATA;

  return (
    <div className="space-y-6 animate-in overflow-hidden">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <StatCard
          title="System Load"
          value={`${systemLoadPercentage}%`}
          subtext={`${bins.length} monitored units`}
          icon={Activity}
          color="bg-blue-500"
          trend="+2.4%"
        />
        <StatCard
          title="Fleet Active"
          value={routes.length > 0 ? `${routes.length} / ${routes.length + 5}` : "Idle"}
          subtext="Vehicles on route"
          icon={Truck}
          color="bg-emerald-500"
        />
        <StatCard
          title="Critical Alerts"
          value={criticalBins.length}
          subtext="Immediate attention req"
          icon={AlertOctagon}
          color="bg-rose-500"
        />
        <StatCard
          title="Fuel Efficiency"
          value={stats ? `${stats.efficiency}%` : '--'}
          subtext="Optimization Score"
          icon={Fuel}
          color="bg-indigo-500"
          trend="+5.1%"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-700 flex items-center space-x-3.5 transition-all hover:border-blue-400/50 cursor-default group">
          <div className="p-2.5 bg-blue-500/10 rounded-xl text-blue-500 group-hover:scale-110 transition-transform"><Brain size={18} /></div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Logic Core</div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Ensemble K-Means</div>
          </div>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-700 flex items-center space-x-3.5 transition-all hover:border-emerald-400/50 cursor-default group">
          <div className="p-2.5 bg-emerald-500/10 rounded-xl text-emerald-500 group-hover:scale-110 transition-transform"><Cpu size={18} /></div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Inference</div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Neural Net v2.4</div>
          </div>
        </div>
        <div className="bg-slate-50 dark:bg-slate-800/40 p-3.5 rounded-2xl border border-slate-200/60 dark:border-slate-700 flex items-center space-x-3.5 transition-all hover:border-purple-400/50 cursor-default group">
          <div className="p-2.5 bg-purple-500/10 rounded-xl text-purple-500 group-hover:scale-110 transition-transform"><Database size={18} /></div>
          <div>
            <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">Model Data</div>
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200">22.4k Paradigms</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col min-h-[350px] min-w-0">
          <div className="flex justify-between items-center mb-6 flex-shrink-0">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white text-base sm:text-lg">Collection Volume</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">{timeRange === 'weekly' ? 'Weekly' : 'Monthly'} tonnage vs operational cost</p>
            </div>
            <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
              <button
                onClick={() => setTimeRange('weekly')}
                className={`text-[10px] font-bold px-2 sm:px-3 py-1 rounded shadow-sm transition-all ${timeRange === 'weekly' ? 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
              >
                Weekly
              </button>
              <button
                onClick={() => setTimeRange('monthly')}
                className={`text-[10px] font-bold px-2 sm:px-3 py-1 rounded shadow-sm transition-all ${timeRange === 'monthly' ? 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300'}`}
              >
                Monthly
              </button>
            </div>
          </div>
          <div className="w-full h-[250px] min-w-0 min-h-0">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorCollected" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.1} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={darkMode ? '#334155' : '#f1f5f9'} />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: darkMode ? '1px solid #1e293b' : 'none',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                    color: darkMode ? '#f1f5f9' : '#0f172a'
                  }}
                />
                <Area type="monotone" dataKey="collected" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorCollected)" />
                <Area type="monotone" dataKey="cost" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorCost)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-1 bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col min-h-[350px] min-w-0">
          <div className="flex justify-between items-start mb-4 flex-shrink-0">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white text-base sm:text-lg">Fleet Status</h3>
              <p className="text-xs text-slate-400 dark:text-slate-500">Real-time vehicle availability</p>
            </div>
            <div className="bg-slate-50 dark:bg-slate-800 p-1.5 rounded-full">
              <Filter size={14} className="text-slate-400" />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            <CategoryButton label="All" active={fleetFilter === 'all'} onClick={() => setFleetFilter('all')} />
            <CategoryButton label="Active" active={fleetFilter === 'active'} onClick={() => setFleetFilter('active')} />
            <CategoryButton label="Idle" active={fleetFilter === 'idle'} onClick={() => setFleetFilter('idle')} />
          </div>

          <div className="h-44 w-full relative min-w-0 min-h-0 shrink-0">
            <ResponsiveContainer width="100%" height="100%" debounce={50}>
              <PieChart>
                <Pie
                  data={FLEET_STATUS_DATA}
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {FLEET_STATUS_DATA.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} opacity={fleetFilter === 'all' || entry.type === fleetFilter ? 1 : 0.3} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
              <span className="text-2xl font-bold text-slate-800 dark:text-white">{routes.length + 5}</span>
              <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Vehicles</span>
            </div>
          </div>

          <div className="mt-4 space-y-2 flex-1 overflow-y-auto custom-scrollbar">
            {filteredFleetStatus.map(d => (
              <div key={d.name} className="flex items-center justify-between text-xs px-2 py-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 rounded transition-colors">
                <div className="flex items-center">
                  <div className="w-2.5 h-2.5 rounded-full mr-2.5" style={{ backgroundColor: d.color }}></div>
                  <span className="font-medium text-slate-600 dark:text-slate-300">{d.name}</span>
                </div>
                <span className="font-bold text-slate-800 dark:text-white">{d.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col h-[500px] min-w-0">
          <div className="p-4 sm:p-5 border-b border-slate-50 dark:border-slate-800 flex justify-between items-center flex-shrink-0">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white flex items-center text-base sm:text-lg">
                <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-900/20 text-rose-500 flex items-center justify-center mr-2.5">
                  <AlertTriangle size={18} />
                </div>
                Live Alerts
              </h3>
            </div>
            <span className="text-xs bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 px-2 py-0.5 rounded-full font-bold border border-rose-100 dark:border-rose-800">{allAlerts.length} Total</span>
          </div>

          <div className="p-4 space-y-4 border-b border-slate-50 dark:border-slate-800 flex-shrink-0">
            <div className="flex flex-wrap gap-2">
              <CategoryButton label="All" count={allAlerts.length} active={alertSeverityFilter === 'all'} onClick={() => setAlertSeverityFilter('all')} />
              <CategoryButton label="Critical" count={allAlerts.filter(a => a.severity === 'critical').length} active={alertSeverityFilter === 'critical'} onClick={() => setAlertSeverityFilter('critical')} />
              <CategoryButton label="Warning" count={allAlerts.filter(a => a.severity === 'warning').length} active={alertSeverityFilter === 'warning'} onClick={() => setAlertSeverityFilter('warning')} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="relative group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={14} />
                <input
                  type="text"
                  placeholder="Search location..."
                  value={locationSearch}
                  onChange={(e) => setLocationSearch(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-9 pr-4 text-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-slate-200"
                />
              </div>
              <div className="relative group">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors" size={14} />
                <select
                  value={timeFilter}
                  onChange={(e) => setTimeFilter(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl py-2 pl-9 pr-4 text-xs focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all dark:text-slate-200 appearance-none"
                >
                  <option value="all">All Time</option>
                  <option value="24h">Last 24 Hours</option>
                  <option value="7d">Last 7 Days</option>
                </select>
              </div>
            </div>
          </div>

          <div className="overflow-y-auto custom-scrollbar flex-1 p-2">
            {filteredAlerts.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400">
                <CheckCircle2 size={32} className="mb-2 text-emerald-100 dark:text-emerald-900" />
                <p className="text-xs">No alerts match your filters</p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredAlerts.map((alert) => (
                  <div key={alert.id} className="p-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-xl transition-colors flex items-start space-x-3 group cursor-pointer border border-transparent hover:border-slate-100 dark:hover:border-slate-700">
                    <div className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ring-4 ring-opacity-20 ${alert.severity === 'critical' ? 'bg-rose-500 ring-rose-500' :
                      alert.severity === 'warning' ? 'bg-amber-500 ring-amber-500' : 'bg-blue-500 ring-blue-500'
                      }`}></div>
                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between mb-0.5 items-baseline">
                        <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 truncate pr-2">{alert.message}</span>
                        <span className="text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap">{alert.timestamp}</span>
                      </div>
                      <div className="text-xs text-slate-400 flex items-center truncate">
                        <MapPin size={12} className="mr-1.5 flex-shrink-0 text-slate-300 dark:text-slate-600" />
                        <span className="truncate">{alert.location}</span>
                        <span className="mx-2 opacity-20">|</span>
                        <span className="font-mono text-[10px] opacity-70 truncate">ID: {alert.id.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col h-[500px] min-w-0">
          <div className="p-4 sm:p-5 border-b border-slate-50 dark:border-slate-800 flex justify-between items-center flex-shrink-0">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white flex items-center text-base sm:text-lg">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500 flex items-center justify-center mr-2.5">
                  <Users size={18} />
                </div>
                Active Personnel
              </h3>
            </div>
            <button className="text-xs text-indigo-600 dark:text-indigo-400 font-medium hover:bg-indigo-50 dark:hover:bg-indigo-900/20 px-3 py-1 rounded-full transition-colors">View All</button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-0">
            <table className="min-w-full">
              <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0 z-10">
                <tr>
                  <th className="px-5 py-3 text-left text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Driver</th>
                  <th className="px-5 py-3 text-left text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-5 py-3 text-left text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider hidden sm:table-cell">Shift</th>
                  <th className="px-5 py-3 text-right text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50 dark:divide-slate-800">
                {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                  <tr key={i} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center">
                        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 mr-3 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 font-bold border border-slate-200 dark:border-slate-700 shadow-sm flex-shrink-0">
                          {i % 2 === 0 ? 'JD' : 'AS'}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-slate-700 dark:text-slate-300">{i % 2 === 0 ? 'John Doe' : 'Alice Smith'} {i}</div>
                          <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">ID: DRV-{100 + i}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${i < 6 ? 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-400 border-emerald-100 dark:border-emerald-800' : 'bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-100 dark:border-amber-800'
                        }`}>
                        <div className={`w-1.5 h-1.5 rounded-full mr-1.5 ${i < 6 ? 'bg-emerald-500' : 'bg-amber-500'}`}></div>
                        {i < 6 ? 'Active' : 'On Break'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 font-medium hidden sm:table-cell">
                      {Math.floor(Math.random() * 8) + 1}h {Math.floor(Math.random() * 59)}m
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">4.{9 - (i % 5)}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
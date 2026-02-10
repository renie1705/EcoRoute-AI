import React from 'react';
import { OptimizationStats, Route } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Truck, Clock, Droplets, Activity, Leaf, LucideIcon } from 'lucide-react';

interface StatsPanelProps {
  stats: OptimizationStats | null;
  routes: Route[];
  darkMode: boolean;
}

interface StatCardProps {
  title: string;
  value: number;
  unit: string;
  icon: LucideIcon;
  colorClass: string;
  bgClass: string;
}

const StatCard: React.FC<StatCardProps> = ({ title, value, unit, icon: Icon, colorClass, bgClass }) => (
  <div className="bg-white dark:bg-slate-900 p-4 sm:p-5 rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-gray-100 dark:border-slate-800 flex items-center space-x-4 transition-transform hover:-translate-y-1 duration-300">
    <div className={`p-3 ${bgClass} dark:bg-opacity-20 rounded-xl ${colorClass} flex items-center justify-center`}>
      <Icon size={22} strokeWidth={2} />
    </div>
    <div>
      <div className="text-[11px] text-gray-400 dark:text-slate-500 uppercase tracking-wider font-semibold mb-0.5">{title}</div>
      <div className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-white tracking-tight">
        {value} <span className="text-sm font-medium text-gray-400 dark:text-slate-500 ml-0.5">{unit}</span>
      </div>
    </div>
  </div>
);

const StatsPanel: React.FC<StatsPanelProps> = ({ stats, routes, darkMode }) => {
  if (!stats) return null;

  const chartData = routes.map(r => ({
    name: r.truckId.replace('Truck ', 'T'),
    distance: parseFloat(r.totalDistance.toFixed(1)),
    load: r.totalLoad,
    color: r.color
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard 
          title="Total Distance" 
          value={stats.totalDistance} 
          unit="km" 
          icon={Truck} 
          colorClass="text-blue-600 dark:text-blue-400" 
          bgClass="bg-blue-50" 
        />
        <StatCard 
          title="Est. Duration" 
          value={stats.totalTime} 
          unit="hrs" 
          icon={Clock} 
          colorClass="text-amber-600 dark:text-amber-400" 
          bgClass="bg-amber-50" 
        />
        <StatCard 
          title="Fleet Efficiency" 
          value={stats.efficiency} 
          unit="%" 
          icon={Activity} 
          colorClass="text-emerald-600 dark:text-emerald-400" 
          bgClass="bg-emerald-50" 
        />
        <StatCard 
          title="Fuel Saved" 
          value={stats.fuelSaved} 
          unit="L" 
          icon={Leaf} 
          colorClass="text-teal-600 dark:text-teal-400" 
          bgClass="bg-teal-50" 
        />
      </div>

      <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl shadow-[0_2px_10px_rgba(0,0,0,0.03)] border border-gray-100 dark:border-slate-800 min-w-0">
        <div className="flex justify-between items-center mb-6">
          <h3 className="text-gray-800 dark:text-white font-bold text-sm flex items-center">
            <Truck size={16} className="mr-2 text-gray-400"/>
            Load Distribution
          </h3>
          <span className="text-xs font-medium px-2 py-1 bg-gray-100 dark:bg-slate-800 text-gray-500 dark:text-slate-400 rounded-md">
            {routes.length} Active Vehicles
          </span>
        </div>
        <div className="h-48 w-full min-w-0 min-h-0">
          <ResponsiveContainer width="100%" height="100%" debounce={50}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis 
                dataKey="name" 
                axisLine={false} 
                tickLine={false} 
                tick={{fontSize: 12, fill: '#94a3b8'}} 
                dy={10}
              />
              <YAxis hide />
              <Tooltip 
                cursor={{fill: darkMode ? '#334155' : '#f1f5f9', radius: 4}}
                contentStyle={{ 
                  borderRadius: '12px', 
                  border: darkMode ? '1px solid #1e293b' : 'none', 
                  boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)',
                  padding: '12px',
                  backgroundColor: darkMode ? '#0f172a' : '#ffffff',
                  color: darkMode ? '#f1f5f9' : '#1e293b'
                }}
              />
              <Bar dataKey="load" radius={[6, 6, 6, 6]} barSize={32}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.9} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
};

export default StatsPanel;
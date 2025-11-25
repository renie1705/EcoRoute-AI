import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, CircleMarker, Tooltip as LeafletTooltip } from 'react-leaflet';
import L from 'leaflet';
import { Bin, Route } from '../types';
import { Layers, Map as MapIcon, AlertCircle, Eye, EyeOff, Activity } from 'lucide-react';

// Fix for default Leaflet icons in React
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Icons
const createCustomIcon = (color: string, type: 'bin' | 'depot') => {
  const svg = type === 'bin' 
    ? `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2V6"/><path d="M8 6V4c0-1.1.9-2 2-2h4c1.1 0 2 .9 2 2v2"/></svg>`
    : `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
  
  return L.divIcon({
    className: 'custom-icon',
    html: svg,
    iconSize: type === 'bin' ? [24, 24] : [32, 32],
    iconAnchor: type === 'bin' ? [12, 12] : [16, 16],
    popupAnchor: [0, -12]
  });
};

const isValidCoordinate = (lat: any, lng: any) => {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
};

interface MapBoardProps {
  center: { lat: number; lng: number };
  zoom: number;
  bins: Bin[];
  routes: Route[];
  depot: { lat: number; lng: number };
  darkMode: boolean;
}

const MapUpdater: React.FC<{ center: { lat: number; lng: number }, zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (isValidCoordinate(center.lat, center.lng)) {
      try {
        map.flyTo([center.lat, center.lng], zoom, {
          animate: true,
          duration: 2.0
        });
      } catch (e) {
        console.error("Map flyTo error:", e);
      }
    }
  }, [center, zoom, map]);
  return null;
};

const MapBoard: React.FC<MapBoardProps> = ({ center, zoom, bins, routes, depot, darkMode }) => {
  const [viewMode, setViewMode] = useState<'pins' | 'density'>('pins');
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  const [showRoutes, setShowRoutes] = useState(true);

  // Validate Map Center
  const safeCenter = isValidCoordinate(center.lat, center.lng) ? center : { lat: 0, lng: 0 };

  // Filter bins based on settings and validity
  const visibleBins = useMemo(() => {
    return bins.filter(b => {
      const valid = isValidCoordinate(b.lat, b.lng);
      if (!valid) return false;
      if (showCriticalOnly) {
        return b.currentLoad >= 75;
      }
      return true;
    });
  }, [bins, showCriticalOnly]);

  return (
    <div className="h-full w-full rounded-none md:rounded-xl overflow-hidden shadow-lg border-0 md:border border-gray-200 dark:border-slate-800 relative group bg-slate-100 dark:bg-slate-900">
      <MapContainer 
        center={[safeCenter.lat, safeCenter.lng]} 
        zoom={zoom} 
        style={{ height: '100%', width: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url={darkMode 
            ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" 
            : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          }
        />
        <MapUpdater center={safeCenter} zoom={zoom} />

        {/* Depot Marker */}
        {isValidCoordinate(depot.lat, depot.lng) && (
          <Marker 
            position={[depot.lat, depot.lng]} 
            icon={createCustomIcon('#3b82f6', 'depot')}
            zIndexOffset={1000}
          >
            <Popup>
              <div className="font-semibold text-gray-800">Central Depot</div>
              <div className="text-xs text-gray-500">Fleet HQ</div>
            </Popup>
          </Marker>
        )}

        {/* Bin Visualization */}
        {visibleBins.map((bin) => {
          const isCritical = bin.currentLoad > 80;
          const loadColor = isCritical ? '#ef4444' : bin.currentLoad > 50 ? '#f59e0b' : '#10b981';
          
          // Safety check for radius
          const safeCapacity = Number.isFinite(bin.capacity) ? bin.capacity : 100;
          const radius = 6 + (safeCapacity / 50);

          if (viewMode === 'density') {
            return (
              <CircleMarker
                key={bin.id}
                center={[bin.lat, bin.lng]}
                radius={radius} 
                pathOptions={{
                  fillColor: loadColor,
                  fillOpacity: 0.7,
                  color: darkMode ? '#ffffff' : 'white',
                  weight: 1.5,
                  opacity: 0.9
                }}
              >
                 <LeafletTooltip direction="top" offset={[0, -5]} opacity={1}>
                    <span className="font-bold">{bin.currentLoad}%</span> <span className="text-xs text-gray-500">Fill</span>
                 </LeafletTooltip>
                 <Popup>
                    <div className="p-1">
                      <h3 className="font-bold text-gray-800 text-sm mb-1">{bin.id}</h3>
                      <div className="flex items-center text-xs text-gray-600 mb-1">
                        <span className="w-16">Load:</span>
                        <span className={`font-mono font-bold ${isCritical ? 'text-red-600' : 'text-green-600'}`}>{bin.currentLoad}%</span>
                      </div>
                    </div>
                  </Popup>
              </CircleMarker>
            );
          }

          // Default Pins Mode
          return (
            <Marker 
              key={bin.id} 
              position={[bin.lat, bin.lng]}
              icon={createCustomIcon(loadColor, 'bin')}
            >
              <Popup>
                <div className="p-1">
                  <h3 className="font-bold text-gray-800 text-sm mb-1">{bin.id}</h3>
                  <div className="flex items-center text-xs text-gray-600 mb-1">
                    <span className="w-16">Load:</span>
                    <span className={`font-mono font-bold ${isCritical ? 'text-red-600' : 'text-green-600'}`}>{bin.currentLoad}%</span>
                  </div>
                  <div className="flex items-center text-xs text-gray-600">
                    <span className="w-16">Collected:</span>
                    <span>{bin.lastCollected}</span>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Routes */}
        {showRoutes && routes.map((route) => {
            // Filter invalid points to prevent crashes
            const validPoints = route.points.filter(p => isValidCoordinate(p.lat, p.lng));
            if (validPoints.length < 2) return null;

            return (
              <Polyline
                key={route.truckId}
                positions={validPoints.map(p => [p.lat, p.lng])}
                pathOptions={{ 
                  color: route.color, 
                  weight: 4, 
                  opacity: 0.8,
                  dashArray: '10, 5'
                }}
              >
                <Popup>
                  <div className="font-semibold">{route.truckId} Route</div>
                  <div className="text-xs">Distance: {route.totalDistance.toFixed(2)} km</div>
                  <div className="text-xs">Stops: {route.stops}</div>
                </Popup>
              </Polyline>
            );
        })}
      </MapContainer>

      {/* Interactive Map Controls */}
      <div className="absolute bottom-20 md:bottom-6 left-6 z-[1000] flex flex-col space-y-2">
        
        {/* View Mode Toggle */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm p-1.5 rounded-lg shadow-lg border border-slate-200 dark:border-slate-800 flex flex-col space-y-1">
          <button 
            onClick={() => setViewMode('pins')}
            className={`p-2 rounded-md transition-all flex items-center space-x-2 text-xs font-medium ${viewMode === 'pins' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            <MapIcon size={16} />
            <span className="hidden sm:inline">Operational</span>
          </button>
          <button 
            onClick={() => setViewMode('density')}
            className={`p-2 rounded-md transition-all flex items-center space-x-2 text-xs font-medium ${viewMode === 'density' ? 'bg-slate-800 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
          >
            <Activity size={16} />
            <span className="hidden sm:inline">Analytical</span>
          </button>
        </div>

        {/* Filter & Layers Toggle */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm p-3 rounded-lg shadow-lg border border-slate-200 dark:border-slate-800 flex flex-col space-y-3 min-w-[50px] sm:min-w-[140px]">
          <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider flex items-center justify-center sm:justify-start">
            <Layers size={10} className="mr-0 sm:mr-1.5"/> <span className="hidden sm:inline">Filters</span>
          </div>
          
          <button 
            onClick={() => setShowCriticalOnly(!showCriticalOnly)}
            className={`flex items-center justify-center sm:justify-between text-xs font-medium transition-colors ${showCriticalOnly ? 'text-rose-600' : 'text-slate-600 dark:text-slate-300'}`}
            title="Critical Only"
          >
            <span className="flex items-center"><AlertCircle size={14} className="mr-0 sm:mr-2"/> <span className="hidden sm:inline">Critical Only</span></span>
            <div className={`hidden sm:block w-8 h-4 rounded-full relative transition-colors ${showCriticalOnly ? 'bg-rose-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
               <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${showCriticalOnly ? 'translate-x-4' : ''}`}></div>
            </div>
          </button>

          <button 
            onClick={() => setShowRoutes(!showRoutes)}
            className={`flex items-center justify-center sm:justify-between text-xs font-medium transition-colors ${showRoutes ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300'}`}
            title="Truck Routes"
          >
            <span className="flex items-center">
              {showRoutes ? <Eye size={14} className="mr-0 sm:mr-2"/> : <EyeOff size={14} className="mr-0 sm:mr-2"/>}
              <span className="hidden sm:inline">Truck Routes</span>
            </span>
             <div className={`hidden sm:block w-8 h-4 rounded-full relative transition-colors ${showRoutes ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
               <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${showRoutes ? 'translate-x-4' : ''}`}></div>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default MapBoard;
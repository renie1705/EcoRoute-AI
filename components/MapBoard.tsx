import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap, CircleMarker, Tooltip as LeafletTooltip } from 'react-leaflet';
import L from 'leaflet';
import { Bin, Route, Driver } from '../types';
import { Layers, Map as MapIcon, AlertCircle, Eye, EyeOff, Activity, Truck, Cpu, RefreshCw } from 'lucide-react';
import { clusterBins } from '../services/mlService';

// Fix for default Leaflet icons in React
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom Icons
const createCustomIcon = (color: string, type: 'bin' | 'depot' | 'truck') => {
  let svg = '';
  if (type === 'bin') {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1.1-.9 2-2 2H7c-1.1 0-2-.9-2-2V6"/><path d="M8 6V4c0-1.1.9-2 2-2h4c1.1 0 2 .9 2 2v2"/></svg>`;
  } else if (type === 'depot') {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`;
  } else if (type === 'truck') {
    svg = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="${color}" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0px 2px 3px rgba(0,0,0,0.3));"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><path d="M16 18h3a1 1 0 0 0 1-1v-3.05a2 2 0 0 0-.66-1.48l-2.66-2.43a2 2 0 0 0-1.33-.51H14"/><circle cx="18" cy="18" r="2"/></svg>`;
  }

  return L.divIcon({
    className: 'custom-icon',
    html: svg,
    iconSize: type === 'depot' ? [32, 32] : type === 'truck' ? [28, 28] : [24, 24],
    iconAnchor: type === 'depot' ? [16, 16] : type === 'truck' ? [14, 14] : [12, 12],
    popupAnchor: [0, -12]
  });
};

const isValidCoordinate = (lat: any, lng: any) => {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    !isNaN(lat) &&
    !isNaN(lng) &&
    isFinite(lat) &&
    isFinite(lng) &&
    lat >= -90 && lat <= 90 &&
    lng >= -180 && lng <= 180
  );
};

interface MapBoardProps {
  center: { lat: number; lng: number };
  zoom: number;
  bins: Bin[];
  routes: Route[];
  drivers: Driver[];
  depot: { lat: number; lng: number };
  darkMode: boolean;
  mapProvider: 'standard' | 'google';
}

const MapUpdater: React.FC<{ center: { lat: number; lng: number }, zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    // Robust check for NaN or invalid objects before calling flyTo
    if (isValidCoordinate(center.lat, center.lng)) {
      try {
        map.flyTo([center.lat, center.lng], zoom, {
          animate: true,
          duration: 1.5
        });
      } catch (e) {
        console.warn("Leaflet flyTo attempted with potentially invalid bounds:", e);
      }
    }
  }, [center.lat, center.lng, zoom, map]);
  return null;
};

const MapBoard: React.FC<MapBoardProps> = ({ center, zoom, bins, routes, drivers, depot, darkMode, mapProvider }) => {
  const [viewMode, setViewMode] = useState<'pins' | 'density'>('pins');
  const [showCriticalOnly, setShowCriticalOnly] = useState(false);
  const [showRoutes, setShowRoutes] = useState(true);
  const [showClusters, setShowClusters] = useState(false);
  const [isMlProcessing, setIsMlProcessing] = useState(false);

  // Validate Map Center for initial render
  const safeCenter = isValidCoordinate(center.lat, center.lng) ? center : { lat: 37.7749, lng: -122.4194 };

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

  const clusterData = useMemo(() => {
    if (!showClusters || bins.length === 0) return null;
    return clusterBins(bins, Math.max(3, Math.floor(bins.length / 8)));
  }, [bins, showClusters]);

  const toggleClusters = () => {
    if (!showClusters) {
      setIsMlProcessing(true);
      setTimeout(() => {
        setShowClusters(true);
        setIsMlProcessing(false);
      }, 600);
    } else {
      setShowClusters(false);
    }
  };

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
          url={mapProvider === 'google'
            ? "https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}"
            : (darkMode
              ? "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
              : "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            )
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

          // Technical improvement: Smooth HSL scale from Green (120) to Red (0)
          const hue = ((1 - bin.currentLoad / 100) * 120).toString(10);
          const loadColor = `hsl(${hue}, 80%, 45%)`;
          const safeCapacity = Number.isFinite(bin.capacity) ? bin.capacity : 100;
          const radius = 6 + (safeCapacity / 50);

          if (viewMode === 'density') {
            return (
              <CircleMarker
                key={bin.id}
                center={[bin.lat, bin.lng]}
                radius={radius * 1.5} // Larger for density feel
                pathOptions={{
                  fillColor: loadColor,
                  fillOpacity: isCritical ? 0.8 : 0.5,
                  color: isCritical ? '#ffffff' : 'transparent',
                  weight: 2,
                  className: isCritical ? 'animate-pulse' : ''
                }}
              >
                <LeafletTooltip direction="top" offset={[0, -5]} opacity={1}>
                  <div className="px-2 py-1 flex flex-col items-center">
                    <span className="font-bold text-xs">{bin.currentLoad}% Load</span>
                    <div className="w-16 h-1.5 bg-gray-200 dark:bg-slate-700 rounded-full mt-1 overflow-hidden">
                      <div
                        className="h-full transition-all duration-1000"
                        style={{ width: `${bin.currentLoad}%`, backgroundColor: loadColor }}
                      ></div>
                    </div>
                  </div>
                </LeafletTooltip>
              </CircleMarker>
            );
          }

          return (
            <Marker
              key={bin.id}
              position={[bin.lat, bin.lng]}
              icon={createCustomIcon(loadColor, 'bin')}
            >
              <Popup>
                <div className="p-2 min-w-[140px]">
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-bold text-gray-800 dark:text-white text-sm leading-none">{bin.id}</h3>
                    {isCritical && <span className="bg-red-100 text-red-600 text-[9px] px-1.5 py-0.5 rounded-full font-bold animate-pulse">CRITICAL</span>}
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-[10px] text-gray-500 mb-1 font-medium">
                        <span>Current Load</span>
                        <span className="font-bold" style={{ color: loadColor }}>{bin.currentLoad}%</span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 dark:bg-slate-800 rounded-full overflow-hidden border border-gray-200/50 dark:border-slate-700">
                        <div
                          className="h-full transition-all duration-700 ease-out"
                          style={{ width: `${bin.currentLoad}%`, backgroundColor: loadColor }}
                        ></div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 border-t border-gray-100 dark:border-slate-800">
                      <span className="text-[10px] text-gray-400">Last Collection</span>
                      <span className="text-[10px] font-semibold text-gray-600 dark:text-gray-300">{bin.lastCollected}</span>
                    </div>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Cluster Visualization */}
        {showClusters && clusterData && clusterData.centroids.map((centroid, idx) => (
          <React.Fragment key={`cluster-${idx}`}>
            <CircleMarker
              center={[centroid.lat, centroid.lng]}
              radius={40}
              pathOptions={{
                fillColor: '#3b82f6',
                fillOpacity: 0.1,
                color: '#3b82f6',
                weight: 1,
                dashArray: '5, 10'
              }}
            />
            <Marker
              position={[centroid.lat, centroid.lng]}
              icon={L.divIcon({
                className: 'ml-centroid',
                html: `<div class="bg-blue-600/20 backdrop-blur-md border border-blue-400/50 text-[#3b82f6] text-[8px] font-bold px-1.5 py-0.5 rounded-full shadow-lg flex items-center whitespace-nowrap"><div class="w-1.5 h-1.5 bg-blue-500 rounded-full mr-1 animate-pulse"></div>CLUSTER ${idx + 1}</div>`,
                iconSize: [80, 20],
                iconAnchor: [40, 10]
              })}
              zIndexOffset={500}
            />
          </React.Fragment>
        ))}

        {/* Routes */}
        {showRoutes && routes.map((route) => {
          const validPoints = route.points.filter(p => isValidCoordinate(p.lat, p.lng));
          if (validPoints.length < 2) return null;

          return (
            <Polyline
              key={route.truckId}
              positions={validPoints.map(p => [p.lat, p.lng])}
              pathOptions={{
                color: route.color,
                weight: 4,
                opacity: 0.4,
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

        {/* Live Drivers Tracking */}
        {drivers.map((driver) => {
          if (!isValidCoordinate(driver.currentLat, driver.currentLng)) return null;
          const route = routes.find(r => r.truckId === driver.vehicleId);
          const color = route ? route.color : '#64748b';

          return (
            <Marker
              key={driver.id}
              position={[driver.currentLat!, driver.currentLng!]}
              icon={createCustomIcon(color, 'truck')}
              zIndexOffset={500}
            >
              <Popup>
                <div className="p-1">
                  <h3 className="font-bold text-slate-800 text-sm mb-0.5">{driver.name}</h3>
                  <div className="text-[10px] text-slate-500 font-mono mb-2 uppercase tracking-tight">{driver.vehicleId}</div>
                  <div className="flex items-center text-xs text-slate-600 mb-1">
                    <span className="w-16">Status:</span>
                    <span className="font-bold text-emerald-600 flex items-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mr-1.5 animate-pulse"></div>
                      On Duty
                    </span>
                  </div>
                  <div className="flex items-center text-xs text-slate-600">
                    <span className="w-16">Rating:</span>
                    <span className="font-bold">⭐ {driver.rating.toFixed(1)}</span>
                  </div>
                </div>
              </Popup>
              <LeafletTooltip direction="top" offset={[0, -10]} opacity={0.9}>
                <div className="px-1 text-[10px] font-bold uppercase tracking-widest">{driver.vehicleId}</div>
              </LeafletTooltip>
            </Marker>
          );
        })}
      </MapContainer>

      <div className="absolute bottom-20 md:bottom-6 left-6 z-[1000] flex flex-col space-y-2">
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

        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm p-3 rounded-lg shadow-lg border border-slate-200 dark:border-slate-800 flex flex-col space-y-3 min-w-[50px] sm:min-w-[140px]">
          <div className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest flex items-center justify-center sm:justify-start">
            <Layers size={10} className="mr-0 sm:mr-1.5" /> <span className="hidden sm:inline">Layers</span>
          </div>

          <button
            onClick={() => setShowCriticalOnly(!showCriticalOnly)}
            className={`flex items-center justify-center sm:justify-between text-xs font-medium transition-colors ${showCriticalOnly ? 'text-rose-600' : 'text-slate-600 dark:text-slate-300'}`}
            title="Critical Only"
          >
            <span className="flex items-center"><AlertCircle size={14} className="mr-0 sm:mr-2" /> <span className="hidden sm:inline">Critical Bins</span></span>
            <div className={`hidden sm:block w-8 h-4 rounded-full relative transition-colors ${showCriticalOnly ? 'bg-rose-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
              <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${showCriticalOnly ? 'translate-x-4' : ''}`}></div>
            </div>
          </button>

          <button
            onClick={toggleClusters}
            className={`flex items-center justify-center sm:justify-between text-xs font-medium transition-colors ${showClusters ? 'text-blue-600' : 'text-slate-600 dark:text-slate-300'}`}
            title="ML Clustering"
          >
            <span className="flex items-center">
              {isMlProcessing ? <RefreshCw size={14} className="mr-0 sm:mr-2 animate-spin" /> : <Cpu size={14} className="mr-0 sm:mr-2" />}
              <span className="hidden sm:inline">ML Bin Clusters</span>
            </span>
            <div className={`hidden sm:block w-8 h-4 rounded-full relative transition-colors ${showClusters ? 'bg-blue-500' : 'bg-slate-200 dark:bg-slate-700'}`}>
              <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${showClusters ? 'translate-x-4' : ''}`}></div>
            </div>
          </button>

          <button
            onClick={() => setShowRoutes(!showRoutes)}
            className={`flex items-center justify-center sm:justify-between text-xs font-medium transition-colors ${showRoutes ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-600 dark:text-slate-300'}`}
            title="Truck Routes"
          >
            <span className="flex items-center">
              {showRoutes ? <Eye size={14} className="mr-0 sm:mr-2" /> : <EyeOff size={14} className="mr-0 sm:mr-2" />}
              <span className="hidden sm:inline">Collection Lines</span>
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
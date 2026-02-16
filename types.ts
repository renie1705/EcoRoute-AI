
export interface Bin {
  id: string;
  lat: number;
  lng: number;
  capacity: number; // Max capacity of the bin
  currentLoad: number; // Current garbage level (0-100%)
  lastCollected: string;
  address?: string;
}

export interface Truck {
  id: string;
  capacity: number; // Max capacity in arbitrary units (e.g., total bin loads)
  color: string;
}

export interface RoutePoint {
  lat: number;
  lng: number;
  stopId?: string;
  isDepot?: boolean;
}

export interface Route {
  truckId: string;
  points: RoutePoint[];
  totalDistance: number; // in km
  totalLoad: number;
  stops: number;
  color: string;
}

export interface OptimizationSettings {
  truckCount: number;
  truckCapacity: number;
  depotLat: number;
  depotLng: number;
}

export interface OptimizationStats {
  totalDistance: number;
  totalTime: number; // estimated
  efficiency: number; // percentage
  fuelSaved: number; // estimated liters
}

export interface AiReport {
  executiveSummary: string;
  insights: AiInsight[];
  generatedAt: string;
}

export interface AiInsight {
  title: string;
  description: string;
  type: 'success' | 'warning' | 'info';
  category?: 'efficiency' | 'sustainability' | 'cost' | 'performance';
}

// Admin Specific Types
export interface AdminAlert {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  message: string;
  timestamp: string;
  location: string;
}

export interface Driver {
  id: string;
  name: string;
  status: 'active' | 'idle' | 'break';
  vehicleId: string;
  rating: number;
  currentLat?: number;
  currentLng?: number;
  routeProgress?: number; // 0 to 1 progress along the current route
}
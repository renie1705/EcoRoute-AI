
import { Bin, Truck } from './types';

// Default map center (San Francisco)
export const DEFAULT_CENTER = { lat: 37.7749, lng: -122.4194 };
// Geographic Center of India
export const INDIA_CENTER = { lat: 22.5937, lng: 78.9629 };
export const DEFAULT_ZOOM = 13;
export const INDIA_ZOOM = 5;

export const TRUCK_COLORS = [
  '#3b82f6', // blue-500
  '#ef4444', // red-500
  '#10b981', // emerald-500
  '#f59e0b', // amber-500
  '#8b5cf6', // violet-500
  '#ec4899', // pink-500
  '#06b6d4', // cyan-500
  '#f97316', // orange-500
];

// Comprehensive list of State Capitals & Major Hubs for All-India coverage
const ALL_STATES_LOCATIONS = [
  // North India
  { name: "Srinagar", lat: 34.0837, lng: 74.7973, state: "JK" },
  { name: "Jammu", lat: 32.7266, lng: 74.8570, state: "JK" },
  { name: "Shimla", lat: 31.1048, lng: 77.1734, state: "HP" },
  { name: "Chandigarh", lat: 30.7333, lng: 76.7794, state: "PB/HR" },
  { name: "Dehradun", lat: 30.3165, lng: 78.0322, state: "UK" },
  { name: "New Delhi", lat: 28.6139, lng: 77.2090, state: "DL" },
  { name: "Lucknow", lat: 26.8467, lng: 80.9462, state: "UP" },
  { name: "Kanpur", lat: 26.4499, lng: 80.3319, state: "UP" },
  { name: "Varanasi", lat: 25.3176, lng: 82.9739, state: "UP" },

  // West India
  { name: "Jaipur", lat: 26.9124, lng: 75.7873, state: "RJ" },
  { name: "Jodhpur", lat: 26.2389, lng: 73.0243, state: "RJ" },
  { name: "Gandhinagar", lat: 23.2156, lng: 72.6369, state: "GJ" },
  { name: "Ahmedabad", lat: 23.0225, lng: 72.5714, state: "GJ" },
  { name: "Mumbai", lat: 19.0760, lng: 72.8777, state: "MH" },
  { name: "Pune", lat: 18.5204, lng: 73.8567, state: "MH" },
  { name: "Nagpur", lat: 21.1458, lng: 79.0882, state: "MH" },
  { name: "Panaji", lat: 15.4909, lng: 73.8278, state: "GA" },

  // Central India
  { name: "Bhopal", lat: 23.2599, lng: 77.4126, state: "MP" },
  { name: "Indore", lat: 22.7196, lng: 75.8577, state: "MP" },
  { name: "Raipur", lat: 21.2514, lng: 81.6296, state: "CG" },

  // East India
  { name: "Patna", lat: 25.5941, lng: 85.1376, state: "BR" },
  { name: "Ranchi", lat: 23.3441, lng: 85.3096, state: "JH" },
  { name: "Kolkata", lat: 22.5726, lng: 88.3639, state: "WB" },
  { name: "Bhubaneswar", lat: 20.2961, lng: 85.8245, state: "OD" },

  // South India
  { name: "Hyderabad", lat: 17.3850, lng: 78.4867, state: "TS" },
  { name: "Amaravati", lat: 16.5417, lng: 80.5158, state: "AP" },
  { name: "Visakhapatnam", lat: 17.6868, lng: 83.2185, state: "AP" },
  { name: "Bengaluru", lat: 12.9716, lng: 77.5946, state: "KA" },
  { name: "Chennai", lat: 13.0827, lng: 80.2707, state: "TN" },
  { name: "Thiruvananthapuram", lat: 8.5241, lng: 76.9366, state: "KL" },
  { name: "Kochi", lat: 9.9312, lng: 76.2673, state: "KL" },

  // North East India
  { name: "Guwahati", lat: 26.1445, lng: 91.7362, state: "AS" },
  { name: "Gangtok", lat: 27.3389, lng: 88.6065, state: "SK" },
  { name: "Shillong", lat: 25.5788, lng: 91.8933, state: "ML" },
  { name: "Imphal", lat: 24.8170, lng: 93.9368, state: "MN" },
  { name: "Aizawl", lat: 23.7271, lng: 92.7176, state: "MZ" },
  { name: "Kohima", lat: 25.6701, lng: 94.1077, state: "NL" },
  { name: "Agartala", lat: 23.8315, lng: 91.2868, state: "TR" },
  { name: "Itanagar", lat: 27.0844, lng: 93.6053, state: "AR" }
];

// Generate some initial mock bins around the center
export const GENERATE_MOCK_BINS = (count: number, centerLat: number, centerLng: number, prefix: string = 'bin'): Bin[] => {
  const bins: Bin[] = [];
  for (let i = 0; i < count; i++) {
    // Tighter radius (~1.5-2km) for "Nearby" feel
    const latOffset = (Math.random() - 0.5) * 0.015;
    const lngOffset = (Math.random() - 0.5) * 0.015;
    bins.push({
      id: `${prefix.toLowerCase()}-${i + 1}`,
      lat: centerLat + latOffset,
      lng: centerLng + lngOffset,
      capacity: 100,
      currentLoad: Math.floor(Math.random() * 100),
      lastCollected: new Date(Date.now() - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000)).toISOString().split('T')[0],
      address: `${prefix} Hub ${i + 1}`
    });
  }
  return bins;
};

// Generate realistic data for All India view (States + Districts)
export const GENERATE_INDIA_DATASET = (): Bin[] => {
  const bins: Bin[] = [];

  ALL_STATES_LOCATIONS.forEach((city) => {
    // Generate 4-8 bins per major hub to simulate district clusters
    const clusterSize = Math.floor(Math.random() * 5) + 4;

    for (let i = 0; i < clusterSize; i++) {
      // Spread them out significantly (up to ~40-50km) to simulate "District" coverage around the capital
      const latOffset = (Math.random() - 0.5) * 0.6;
      const lngOffset = (Math.random() - 0.5) * 0.6;

      // Create a unique District ID using index to avoid keys collision
      const districtNum = Math.floor(Math.random() * 99) + 1;

      bins.push({
        id: `${city.state}-${city.name.substring(0, 3).toUpperCase()}-${districtNum}-${i}`,
        lat: city.lat + latOffset,
        lng: city.lng + lngOffset,
        capacity: 500, // Large aggregation points (Transfer Stations)
        currentLoad: Math.floor(Math.random() * 65) + 20,
        lastCollected: new Date(Date.now() - Math.floor(Math.random() * 3 * 24 * 60 * 60 * 1000)).toISOString().split('T')[0],
      });
    }
  });

  return bins;
};

export const INITIAL_SETTINGS = {
  truckCount: 5,
  truckCapacity: 500,
  depotLat: DEFAULT_CENTER.lat,
  depotLng: DEFAULT_CENTER.lng,
};

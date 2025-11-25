import { Bin, Route, RoutePoint, OptimizationSettings, Truck } from '../types';
import { TRUCK_COLORS } from '../constants';

const deg2rad = (deg: number): number => {
  return deg * (Math.PI / 180);
};

// Haversine formula for distance in km
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  if (!Number.isFinite(lat1) || !Number.isFinite(lon1) || !Number.isFinite(lat2) || !Number.isFinite(lon2)) {
      return Infinity; // Return infinite distance for invalid points to discourage visiting them
  }
  const R = 6371; // Radius of the earth in km
  const dLat = deg2rad(lat2 - lat1);
  const dLon = deg2rad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const d = R * c; // Distance in km
  return d;
};

// A simple greedy Nearest Neighbor VRP solver with capacity constraints
// NOTE: For a real production app, we would use Google OR-Tools on a backend.
// This is a robust client-side heuristic for visualization purposes.
export const solveVRP = (
  bins: Bin[],
  settings: OptimizationSettings
): Route[] => {
  const routes: Route[] = [];
  const unvisitedBins = bins.filter(b => b.currentLoad > 0); // Only collect bins that have trash
  const depot: RoutePoint = { lat: settings.depotLat, lng: settings.depotLng, isDepot: true };

  let currentTruckIndex = 0;

  // While we have bins to collect
  while (unvisitedBins.length > 0) {
    // If we run out of trucks, we stop (or we could reuse trucks, but for VRP visual lets limit)
    if (currentTruckIndex >= settings.truckCount) break;

    const truckColor = TRUCK_COLORS[currentTruckIndex % TRUCK_COLORS.length];
    const currentRoute: Route = {
      truckId: `Truck ${currentTruckIndex + 1}`,
      points: [depot],
      totalDistance: 0,
      totalLoad: 0,
      stops: 0,
      color: truckColor,
    };

    let currentLocation = depot;
    let truckCapacityLeft = settings.truckCapacity;

    while (true) {
      let nearestBinIndex = -1;
      let minDistance = Infinity;

      // Find nearest unvisited bin that fits in the truck
      for (let i = 0; i < unvisitedBins.length; i++) {
        const bin = unvisitedBins[i];
        if (bin.currentLoad <= truckCapacityLeft) {
          const dist = calculateDistance(
            currentLocation.lat,
            currentLocation.lng,
            bin.lat,
            bin.lng
          );
          if (dist < minDistance) {
            minDistance = dist;
            nearestBinIndex = i;
          }
        }
      }

      // If no bin found (either no bins left or none fit), return to depot
      if (nearestBinIndex === -1) {
        // Return to depot
        const distHome = calculateDistance(
          currentLocation.lat,
          currentLocation.lng,
          depot.lat,
          depot.lng
        );
        currentRoute.points.push(depot);
        currentRoute.totalDistance += distHome;
        break;
      }

      // Add bin to route
      const bin = unvisitedBins[nearestBinIndex];
      const binPoint: RoutePoint = { lat: bin.lat, lng: bin.lng, stopId: bin.id };
      
      currentRoute.points.push(binPoint);
      currentRoute.totalDistance += minDistance;
      currentRoute.totalLoad += bin.currentLoad;
      currentRoute.stops += 1;
      truckCapacityLeft -= bin.currentLoad;
      
      currentLocation = binPoint;
      
      // Remove from unvisited
      unvisitedBins.splice(nearestBinIndex, 1);
    }

    routes.push(currentRoute);
    currentTruckIndex++;
  }

  return routes;
};

export const calculateStats = (routes: Route[]) => {
  let totalDistance = 0;
  let totalStops = 0;
  
  routes.forEach(r => {
    totalDistance += r.totalDistance;
    totalStops += r.stops;
  });

  // Estimated avg speed 30km/h + 5 mins per stop
  const driveTimeHours = totalDistance / 30;
  const stopTimeHours = (totalStops * 5) / 60;
  const totalTimeHours = driveTimeHours + stopTimeHours;

  // Dummy efficiency calc (higher load/distance is better)
  const totalLoad = routes.reduce((acc, r) => acc + r.totalLoad, 0);
  const efficiency = totalDistance > 0 ? (totalLoad / totalDistance) * 10 : 0; 

  return {
    totalDistance: parseFloat(totalDistance.toFixed(2)),
    totalTime: parseFloat(totalTimeHours.toFixed(1)),
    efficiency: parseFloat(Math.min(efficiency, 100).toFixed(0)),
    fuelSaved: parseFloat((totalDistance * 0.15).toFixed(1)) // Assume savings vs unoptimized
  };
};
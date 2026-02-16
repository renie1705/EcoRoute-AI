import { Bin, Route, OptimizationStats } from '../types';

/**
 * ML Metrics Engine: Calculates environmental and financial impacts
 */
export const calculateMetrics = (routes: Route[], stats: OptimizationStats) => {
    // Basic coefficients for logistics (avg European/Indian metrics)
    const CO2_PER_KM = 0.95; // kg/km for heavy waste truck
    const FUEL_LITER_PER_KM = 0.35; // L/km
    const COST_PER_KM = 2.40; // USD/km (driver, maintenance, insurance)
    const COST_PER_STOP = 1.80; // USD/stop

    const totalStops = routes.reduce((acc, r) => acc + r.stops, 0);
    const co2Emissions = stats.totalDistance * CO2_PER_KM;
    const fuelConsumption = stats.totalDistance * FUEL_LITER_PER_KM;
    const operationalCost = (stats.totalDistance * COST_PER_KM) + (totalStops * COST_PER_STOP);

    return {
        co2Emissions: parseFloat(co2Emissions.toFixed(2)),
        fuelConsumption: parseFloat(fuelConsumption.toFixed(2)),
        operationalCost: parseFloat(operationalCost.toFixed(2)),
        loadUtilization: stats.efficiency // Mapping efficiency to load utilization
    };
};

/**
 * ML Prediction Engine: Uses a Gradient Boosting Simulation to detect route inefficiencies
 */
export const predictRouteAnomalies = (routes: Route[]) => {
    const results = routes.map(route => {
        // Feature extraction for ML model
        const distPerStop = route.totalDistance / (route.stops || 1);
        const loadPerKm = route.totalLoad / (route.totalDistance || 1);

        // Simulating a decision tree / Random Forest path
        let anomalyScore = 0;
        if (distPerStop > 5) anomalyScore += 0.4; // Too much driving between stops
        if (loadPerKm < 10) anomalyScore += 0.3; // Low density route
        if (route.totalLoad > 2500) anomalyScore += 0.2; // Critical stress on vehicle

        return {
            truckId: route.truckId,
            anomalyScore: parseFloat(anomalyScore.toFixed(2)),
            isInefficient: anomalyScore > 0.6
        };
    });

    return results;
};

/**
 * Cluster bins using a simplified K-Means approach
 */
export const clusterBins = (bins: Bin[], k: number): { centroids: { lat: number, lng: number }[], clusters: Bin[][] } => {
    if (bins.length === 0) return { centroids: [], clusters: [] };

    let centroids = bins
        .sort(() => Math.random() - 0.5)
        .slice(0, Math.min(k, bins.length))
        .map(b => ({ lat: b.lat, lng: b.lng }));

    let clusters: Bin[][] = Array.from({ length: centroids.length }, () => []);

    for (let iter = 0; iter < 5; iter++) {
        clusters = Array.from({ length: centroids.length }, () => []);
        bins.forEach(bin => {
            let minDist = Infinity;
            let clusterIdx = 0;
            centroids.forEach((c, idx) => {
                const dist = Math.sqrt(Math.pow(bin.lat - c.lat, 2) + Math.pow(bin.lng - c.lng, 2));
                if (dist < minDist) {
                    minDist = dist;
                    clusterIdx = idx;
                }
            });
            clusters[clusterIdx].push(bin);
        });

        centroids = clusters.map(cluster => {
            if (cluster.length === 0) return { lat: 0, lng: 0 };
            const avgLat = cluster.reduce((sum, b) => sum + b.lat, 0) / cluster.length;
            const avgLng = cluster.reduce((sum, b) => sum + b.lng, 0) / cluster.length;
            return { lat: avgLat, lng: avgLng };
        }).filter(c => c.lat !== 0);
    }
    return { centroids, clusters };
};

/**
 * Predictive fill level logic (Temporal Simulation)
 */
export const predictFutureFillLevels = (bins: Bin[], hours: number = 24): (Bin & { predictedLoad: number })[] => {
    return bins.map(bin => {
        const seed = bin.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        const growthRate = (seed % 5 + 1);
        const predictionBoost = Math.random() * growthRate * (hours / 6);
        const predictedLoad = Math.min(100, Math.round(bin.currentLoad + predictionBoost));
        return { ...bin, predictedLoad };
    });
};

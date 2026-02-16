
const TOKEN = process.env.LOCATION_IQ_TOKEN;

export interface GeocodeResult {
    lat: number;
    lng: number;
    displayName: string;
}

export const searchLocation = async (query: string): Promise<GeocodeResult[]> => {
    if (!TOKEN || !query) return [];

    try {
        const url = `https://us1.locationiq.com/v1/search?key=${TOKEN}&q=${encodeURIComponent(query)}&format=json&limit=5`;
        const response = await fetch(url);
        const data = await response.json();

        if (Array.isArray(data)) {
            return data.map((item: any) => ({
                lat: parseFloat(item.lat),
                lng: parseFloat(item.lon),
                displayName: item.display_name
            }));
        }
        return [];
    } catch (error) {
        console.error("Location Search failed:", error);
        return [];
    }
};

export const reverseGeocode = async (lat: number, lng: number): Promise<string> => {
    if (!TOKEN) return "Address search disabled";

    try {
        const url = `https://us1.locationiq.com/v1/reverse?key=${TOKEN}&lat=${lat}&lon=${lng}&format=json`;
        const response = await fetch(url);
        const data = await response.json();
        return data.display_name || "Unknown Location";
    } catch (error) {
        console.error("Reverse Geocoding failed:", error);
        return "Location lookup error";
    }
};

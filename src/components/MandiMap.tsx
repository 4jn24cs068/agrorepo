import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Product } from '../types';

interface MandiMapProps {
  products: Product[];
  onSelectProduct?: (productId: number) => void;
  heightClass?: string;
}

const APMC_MARKERS = [
  { name: 'JNNCE AgriConnect Hub (Shivamogga)', lat: 13.9422, lng: 75.5735, note: 'Platform HQ & Regional Node' },
  { name: 'Shivamogga APMC Yard', lat: 13.9299, lng: 75.5681, note: 'Primary Malnad Mandi' },
  { name: 'Davangere APMC', lat: 14.4644, lng: 75.9218, note: 'Maize & Cotton Hub' },
  { name: 'Bengaluru Yeshwanthpur APMC', lat: 13.0285, lng: 77.5406, note: 'Metro Terminal Market' },
  { name: 'Hassan APMC', lat: 13.0068, lng: 76.1004, note: 'Potato & Vegetable Hub' },
  { name: 'Hubballi APMC', lat: 15.3647, lng: 75.1240, note: 'North Karnataka Hub' },
];

export function MandiMap({ products, onSelectProduct, heightClass = 'h-[360px]' }: MandiMapProps) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletInstance = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!mapRef.current) return;

    if (!leafletInstance.current) {
      leafletInstance.current = L.map(mapRef.current, {
        center: [13.9299, 75.5681],
        zoom: 8,
        scrollWheelZoom: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(leafletInstance.current);
    }

    const map = leafletInstance.current;
    // Clear existing non-tile layers
    map.eachLayer((layer) => {
      if (!(layer instanceof L.TileLayer)) {
        map.removeLayer(layer);
      }
    });

    // Render APMC market circles
    APMC_MARKERS.forEach((m) => {
      const circle = L.circleMarker([m.lat, m.lng], {
        radius: 7,
        color: '#0F172A',
        weight: 2,
        fillColor: '#0F172A',
        fillOpacity: 0.75,
      }).addTo(map);
      circle.bindPopup(`<strong>${m.name}</strong><br/><span style="font-size:12px;color:#475569">${m.note}</span>`);
    });

    // Render farm produce markers
    products.slice(0, 25).forEach((p) => {
      const lat = p.latitude || 13.9299;
      const lng = p.longitude || 75.5681;
      const marker = L.circleMarker([lat, lng], {
        radius: 8,
        color: '#14532D',
        weight: 2,
        fillColor: p.status === 'open' ? '#16A34A' : '#94A3B8',
        fillOpacity: 0.85,
      }).addTo(map);

      const bidText =
        p.current_highest_bid > 0
          ? `Highest Bid: ₹${p.current_highest_bid}/kg`
          : `Expected: ₹${p.expected_price_per_kg}/kg`;

      marker.bindPopup(
        `<div style="min-width:160px">
          <div style="font-weight:600;color:#0F172A">${p.crop_name} (${p.quantity_kg} kg)</div>
          <div style="font-size:12px;color:#475569;margin:2px 0">${p.location}</div>
          <div style="font-size:12px;font-weight:600;color:#15803D">${bidText}</div>
        </div>`
      );
      if (onSelectProduct) {
        marker.on('click', () => onSelectProduct(p.id));
      }
    });

    return () => {};
  }, [products, onSelectProduct]);

  useEffect(() => {
    return () => {
      if (leafletInstance.current) {
        leafletInstance.current.remove();
        leafletInstance.current = null;
      }
    };
  }, []);

  return (
    <div className={`w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 ${heightClass}`}>
      <div ref={mapRef} className="w-full h-full" />
    </div>
  );
}

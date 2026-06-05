let map = null;
let currentLayer = null;

// ── Inicializar mapa ────────────────────────────────
function initMap(lat = 20.0, lng = -99.0, zoom = 13) {
  if (map) {
    map.remove();
    map = null;
  }

  map = L.map('map').setView([lat, lng], zoom);

  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap contributors'
  }).addTo(map);

  return map;
}

// ── Cargar zonas GeoJSON en el mapa ────────────────
function loadGeoZones(geojsonData) {
  if (currentLayer) {
    map.removeLayer(currentLayer);
  }

  if (!geojsonData || !geojsonData.features || geojsonData.features.length === 0) {
    return;
  }

  const colorMap = {
    green:  { color: '#2d6a4f', fillColor: '#52b788', fillOpacity: 0.4 },
    yellow: { color: '#e9a100', fillColor: '#ffd166', fillOpacity: 0.4 },
    red:    { color: '#c1121f', fillColor: '#e63946', fillOpacity: 0.4 },
    blue:   { color: '#0077b6', fillColor: '#48cae4', fillOpacity: 0.4 }
  };

  currentLayer = L.geoJSON(geojsonData, {
    style: (feature) => {
      const status = feature.properties.colorStatus || 'green';
      return {
        ...colorMap[status],
        weight: 2
      };
    },
    onEachFeature: (feature, layer) => {
      const p = feature.properties;
      const statusLabel = {
        green:  '🟢 Disponible',
        yellow: '🟡 Parcial',
        red:    '🔴 Ocupado',
        blue:   '🔵 Premium'
      };
      layer.bindPopup(`
        <strong>${p.zoneName}</strong><br>
        Tipo: ${p.zoneType}<br>
        Estado: ${statusLabel[p.colorStatus] || p.colorStatus}
      `);
    }
  }).addTo(map);

  // Centrar el mapa en las zonas
  map.fitBounds(currentLayer.getBounds());
}

// ── Marcador del camping ────────────────────────────
function addCampingMarker(lat, lng, name) {
  const icon = L.divIcon({
    html: `<div style="background:#2d6a4f; color:white; padding:6px 10px;
                border-radius:20px; font-weight:bold; font-size:12px;
                white-space:nowrap; box-shadow:0 2px 8px rgba(0,0,0,0.3)">
             🏕️ ${name}
           </div>`,
    className: '',
    iconAnchor: [50, 20]
  });

  L.marker([lat, lng], { icon }).addTo(map);
}
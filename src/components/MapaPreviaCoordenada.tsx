import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

interface Ponto { lat: number; lon: number }
interface Props { ponto: Ponto | null; prioritario?: Ponto | null; onSelecionar?: (p: Ponto) => void }

const valido = (p?: Ponto | null): p is Ponto =>
  !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/** Prévia do ponto calculado (azul) e da coordenada do Prioritário (laranja). */
export function MapaPreviaCoordenada({ ponto, prioritario, onSelecionar }: Props)
 {
  const divRef = useRef<HTMLDivElement>(null);
  const mapaRef = useRef<L.Map | null>(null);
  const camadaRef = useRef<L.LayerGroup | null>(null);
  const onSelRef = useRef(onSelecionar);
  onSelRef.current = onSelecionar;

  useEffect(() => {
    if (!divRef.current || mapaRef.current) return;
    const mapa = L.map(divRef.current, { center: [-15, -55], zoom: 4 });
    L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 19, attribution: "Imagens © Esri, Maxar, Earthstar Geographics",
    }).addTo(mapa);
    mapa.getContainer().style.cursor = "crosshair";
    mapa.on("click", (e: L.LeafletMouseEvent) => onSelRef.current?.({ lat: e.latlng.lat, lon: e.latlng.lng }));
    camadaRef.current = L.layerGroup().addTo(mapa);
    mapaRef.current = mapa;
    return () => { mapa.remove(); mapaRef.current = null; };
  }, []);

  useEffect(() => {
    const mapa = mapaRef.current, camada = camadaRef.current;
    if (!mapa || !camada) return;
    camada.clearLayers();
    const pts: L.LatLngExpression[] = [];
    if (valido(prioritario)) {
      L.circleMarker([prioritario.lat, prioritario.lon], { radius: 7, color: "#ea580c", fillOpacity: 0.8 })
        .bindTooltip("Prioritário").addTo(camada);
      pts.push([prioritario.lat, prioritario.lon]);
    }
    if (valido(ponto)) {
      L.circleMarker([ponto.lat, ponto.lon], { radius: 8, color: "#2563eb", fillOpacity: 0.9 })
        .bindTooltip("Posição calculada").addTo(camada);
      pts.push([ponto.lat, ponto.lon]);
    }
    if (pts.length === 1) mapa.setView(pts[0], Math.max(mapa.getZoom(), 16));
    else if (pts.length > 1) mapa.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 17 });
    setTimeout(() => mapa.invalidateSize(), 0);
  }, [ponto?.lat, ponto?.lon, prioritario?.lat, prioritario?.lon]);

  return (
    <div className="space-y-1">
      <div ref={divRef} className="h-64 w-full overflow-hidden rounded-md border" style={{ zIndex: 0, position: "relative" }} />
      <p className="text-xs text-muted-foreground">
        <span className="font-medium text-blue-600">●</span> Posição calculada
        {valido(prioritario) && <> · <span className="font-medium text-orange-600">●</span> Prioritário</>}
        {" — clique no mapa para ajustar a posição."}
      </p>
    </div>
  );
}

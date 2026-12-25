import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { WILAYAS, wilayaLabel } from "@/lib/coddz";
import { supabase } from "@/integrations/supabase/client";

const env = import.meta.env as Record<string, string | undefined>;
const rawEnvToken = env["VITE_MAPBOX_TOKEN"];
const ENV_TOKEN = rawEnvToken && !rawEnvToken.includes("example-token") ? rawEnvToken : null;

type HeatmapPoint = {
  code: string;
  name: string;
  lat: number;
  lng: number;
  orders: number;
  clients: number;
};

const CUSTOM_STYLE: mapboxgl.Style = {
  version: 8,
  sources: {
    background: { type: "raster-dem", tiles: [], tileSize: 256 },
    algeria: {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: {
              type: "Polygon",
              coordinates: [
                [
                  [-8.6667, 35.2],
                  [-1.4167, 37.0833],
                  [12.0, 35.0],
                  [12.0, 19.5],
                  [7.0, 19.5],
                  [2.0, 21.0],
                  [-8.6667, 22.0],
                  [-8.6667, 35.2],
                ],
              ],
            },
          },
        ],
      },
    },
  },
  sprite: "",
  glyphs: "mapbox://fonts/mapbox/{fontstack}/{range}.pbf",
  layers: [
    {
      id: "background",
      type: "background",
      paint: {
        "background-color": "#f5f5f0",
      },
    },
    {
      id: "land",
      type: "fill",
      source: "algeria",
      paint: {
        "fill-color": "#dbe5db",
        "fill-opacity": 0.8,
      },
    },
    {
      id: "land-outline",
      type: "line",
      source: "algeria",
      paint: {
        "line-color": "#2d4a23",
        "line-width": 3,
        "line-opacity": 0.8,
      },
    },
  ],
};

export function MapboxWilayaHeatmap({
  points,
  className,
  height = "600px",
  lang = "ar",
}: {
  points: HeatmapPoint[];
  className?: string;
  height?: string;
  lang?: string;
}) {
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPoint, setSelectedPoint] = useState<HeatmapPoint | null>(null);
  const [token, setToken] = useState<string | null>(ENV_TOKEN);
  const [tokenLoading, setTokenLoading] = useState(!ENV_TOKEN);

  const style: CSSProperties = {
    height,
    width: "100%",
  };

  useEffect(() => {
    if (ENV_TOKEN) return undefined;
    let cancelled = false;
    supabase.functions
      .invoke<{ mapboxToken?: string | null }>("public-config")
      .then(({ data }) => {
        if (cancelled) return;
        const fetched = typeof data?.mapboxToken === "string" ? data.mapboxToken.trim() : "";
        setToken(fetched && !fetched.includes("example-token") ? fetched : null);
      })
      .catch(() => {
        if (!cancelled) setToken(null);
      })
      .finally(() => {
        if (!cancelled) setTokenLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!token || !containerRef.current || mapRef.current) {
      return undefined;
    }

    let map!: mapboxgl.Map;

    try {
      mapboxgl.accessToken = token;
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: CUSTOM_STYLE,
        center: [3.0588, 36.7536],
        zoom: 5.5,
        minZoom: 4.5,
        maxZoom: 8,
        pitch: 0,
        bearing: 0,
        scrollZoom: true,
        dragRotate: false,
        touchZoomRotate: false,
      });

      mapRef.current = map;

      map.on("load", () => {
        setIsLoaded(true);
        setError(null);

        map.addSource("wilayas", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: points.map((p) => ({
              type: "Feature",
              properties: {
                code: p.code,
                name: p.name,
                orders: p.orders,
                clients: p.clients,
              },
              geometry: {
                type: "Point",
                coordinates: [p.lng, p.lat],
              },
            })),
          },
        });

        map.addLayer({
          id: "wilaya-heatmap",
          type: "heatmap",
          source: "wilayas",
          maxzoom: 8,
          paint: {
            "heatmap-radius": ["interpolate", ["linear"], ["zoom"], 5, 25, 8, 45],
            "heatmap-weight": [
              "interpolate",
              ["linear"],
              ["get", "orders"],
              0,
              0,
              1,
              0.15,
              5,
              0.5,
              15,
              0.8,
              30,
              1,
            ],
            "heatmap-intensity": ["interpolate", ["linear"], ["zoom"], 5, 1, 8, 2],
            "heatmap-color": [
              "interpolate",
              ["linear"],
              ["heatmap-density"],
              0,
              "rgba(232, 234, 223, 0)",
              0.15,
              "#dbe5db",
              0.3,
              "#b8c9a8",
              0.5,
              "#8c9e6b",
              0.7,
              "#4a6a3a",
              1,
              "#2d4a23",
            ],
            "heatmap-opacity": 0.9,
          },
        });

        map.addLayer({
          id: "wilaya-points",
          type: "circle",
          source: "wilayas",
          paint: {
            "circle-radius": [
              "interpolate",
              ["linear"],
              ["zoom"],
              5,
              ["interpolate", ["linear"], ["get", "orders"], 0, 10, 5, 18, 20, 30, 50, 45],
              8,
              ["interpolate", ["linear"], ["get", "orders"], 0, 16, 5, 28, 20, 48, 50, 72],
            ],
            "circle-color": ["case", [">", ["get", "orders"], 0], "#2d4a23", "#b8c9a8"],
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": ["case", [">", ["get", "orders"], 0], 3, 2],
            "circle-opacity": 0.95,
          },
        });

        map.addLayer({
          id: "wilaya-points-glow",
          type: "circle",
          source: "wilayas",
          filter: [">", ["get", "orders"], 0],
          paint: {
            "circle-radius": [
              "interpolate",
              ["linear"],
              ["zoom"],
              5,
              ["interpolate", ["linear"], ["get", "orders"], 1, 18, 20, 36, 50, 54],
              8,
              ["interpolate", ["linear"], ["get", "orders"], 1, 28, 20, 56, 50, 84],
            ],
            "circle-color": "#2d4a23",
            "circle-opacity": 0.3,
          },
        });

        map.addLayer({
          id: "wilaya-labels",
          type: "symbol",
          source: "wilayas",
          layout: {
            "text-field": ["concat", ["get", "code"], " • ", ["to-string", ["get", "orders"]]],
            "text-font": ["Cairo Regular", "Tajawal Regular", "Arial Unicode MS Regular"],
            "text-size": 11,
            "text-anchor": "center",
            "text-offset": [0, 1.4],
            "text-allow-overlap": true,
            "text-ignore-placement": true,
          },
          paint: {
            "text-color": "#1a2e16",
            "text-halo-color": "#ffffff",
            "text-halo-width": 2,
            "text-halo-blur": 1,
          },
        });

        map.addLayer({
          id: "wilaya-client-labels",
          type: "symbol",
          source: "wilayas",
          layout: {
            "text-field": ["concat", "👥 ", ["to-string", ["get", "clients"]]],
            "text-font": ["Cairo Regular", "Tajawal Regular", "Arial Unicode MS Regular"],
            "text-size": 9,
            "text-anchor": "center",
            "text-offset": [0, 2.2],
            "text-allow-overlap": true,
            "text-ignore-placement": true,
          },
          paint: {
            "text-color": "#0B4F35",
            "text-halo-color": "#ffffff",
            "text-halo-width": 1.5,
            "text-halo-blur": 1,
          },
        });

        map.on("click", "wilaya-points", (e) => {
          const feature = e.features?.[0];
          if (!feature || !("properties" in feature)) return;
          const props = feature.properties as Record<string, unknown> | null;
          const code = props ? String(props["code"]) : "";
          const point = points.find((p) => p.code === code);
          if (point) {
            new mapboxgl.Popup({
              offset: 25,
              closeButton: true,
              closeOnClick: true,
            })
              .setLngLat([point.lng, point.lat])
              .setHTML(
                `
                <div style="min-width: 200px; font-family: 'Tajawal', sans-serif; font-size: 14px;">
                  <div style="font-weight: 700; font-size: 16px; margin-bottom: 6px; color: #1a2e16;">
                    ${point.code} ${point.name}
                  </div>
                  <div style="margin-bottom: 4px; color: #4a554a;">
                    <span style="font-weight: 600;">Orders:</span> ${point.orders.toLocaleString()}
                  </div>
                  <div style="color: #4a554a;">
                    <span style="font-weight: 600;">Clients:</span> ${point.clients.toLocaleString()}
                  </div>
                </div>
              `,
              )
              .addTo(map);
          }
          setSelectedPoint(point ?? null);
        });

        map.on("click", () => {
          setSelectedPoint(null);
        });
      });

      map.on("error", (e) => {
        setError(e?.error?.message ?? "Mapbox error");
        console.error("Mapbox error:", e);
      });

      return () => {
        map.remove();
        mapRef.current = null;
        setIsLoaded(false);
      };
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to initialize Mapbox");
      console.error("Mapbox init failed:", err);
      return undefined;
    }
  }, [token]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return undefined;

    const source = map.getSource("wilayas") as mapboxgl.GeoJSONSource;
    if (source) {
      source.setData({
        type: "FeatureCollection",
        features: points.map((p) => ({
          type: "Feature",
          properties: {
            code: p.code,
            name: p.name,
            orders: p.orders,
            clients: p.clients,
          },
          geometry: {
            type: "Point",
            coordinates: [p.lng, p.lat],
          },
        })),
      });
    }
    return undefined;
  }, [points, isLoaded]);

  if (error) {
    return (
      <div
        className={className ?? ""}
        style={{
          ...style,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
        dir={lang === "ar" ? "rtl" : "ltr"}
      >
        <div className="text-center font-body text-on-surface-variant">
          <p className="mb-2 text-destructive">Mapbox error: {error}</p>
          <p className="text-sm opacity-80">Check your browser console for details.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={className ?? ""} style={style} dir={lang === "ar" ? "rtl" : "ltr"}>
      {tokenLoading ? (
        <div className="flex items-center justify-center min-h-[400px] bg-surface-container-lowest border border-outline-variant rounded-xl p-6">
          <div className="text-center font-body text-on-surface-variant">Loading map…</div>
        </div>
      ) : !token ? (
        <div className="flex items-center justify-center min-h-[400px] bg-surface-container-lowest border border-outline-variant rounded-xl p-6">
          <div className="text-center font-body text-on-surface-variant">
            <p className="mb-2">Mapbox token not configured.</p>
            <p className="text-sm opacity-80">
              Set <code className="font-mono">MAPBOX_PUBLIC_TOKEN</code> in Supabase Secrets or{" "}
              <code className="font-mono">VITE_MAPBOX_TOKEN</code> locally to enable the interactive
              map.
            </p>
          </div>
        </div>
      ) : (
        <>
          <div ref={containerRef} style={{ height: "100%", width: "100%" }} />
          {selectedPoint && (
            <div
              className="absolute bottom-4 left-4 right-4 sm:bottom-4 sm:left-auto sm:right-4 sm:w-64 z-10"
              style={{ pointerEvents: "none" }}
            >
              <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-4 shadow-lg font-body text-on-surface">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="font-headline text-label-sm text-on-surface">
                    {selectedPoint.code} {selectedPoint.name}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3 text-xs sm:text-sm opacity-90">
                  <span className="flex items-center gap-1.5 text-label-sm">
                    <span className="w-2 h-2 rounded-full bg-primary" />{" "}
                    {selectedPoint.orders.toLocaleString()} orders
                  </span>
                  <span className="flex items-center gap-1.5 text-label-sm">
                    <span className="w-2 h-2 rounded-full bg-accent" />{" "}
                    {selectedPoint.clients.toLocaleString()} clients
                  </span>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function buildWilayaHeatmapData(
  orders: Array<{ wilaya?: string | null; amount?: number | null }>,
  clients: Array<{ wilaya?: string | null }>,
): HeatmapPoint[] {
  const byCode = new Map<string, HeatmapPoint>();
  for (const w of WILAYAS) {
    byCode.set(w.code, {
      code: w.code,
      name: wilayaLabel(`${w.code} - ${w.ar}`, "ar"),
      lat: w.lat,
      lng: w.lng,
      orders: 0,
      clients: 0,
    });
  }

  for (const order of orders) {
    const raw = String(order.wilaya ?? "");
    const code = raw.match(/\b(\d{1,2})\b/)?.[1]?.padStart(2, "0");
    if (!code) continue;
    const row = byCode.get(code);
    if (!row) continue;
    row.orders += 1;
  }

  for (const client of clients) {
    const raw = String(client.wilaya ?? "");
    const code = raw.match(/\b(\d{1,2})\b/)?.[1]?.padStart(2, "0");
    if (!code) continue;
    const row = byCode.get(code);
    if (!row) continue;
    row.clients += 1;
  }

  return Array.from(byCode.values());
}

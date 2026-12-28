"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import { LOCATION_CREDIT, TILE_CREDIT, TILE_URL } from "@/lib/map";

export interface MapStop {
  label: string;
  latitude: number;
  longitude: number;
  isBusStand: boolean;
  /** Part of the passenger's own journey. */
  isOnJourney: boolean;
  /** The two ends keep their name visible. */
  isEnd: boolean;
}

const BOARD = "#7a1534";
const SLATE = "#55616d";

/** Loads only when it scrolls into view, so it costs nothing to passengers who never reach it. */
export function RouteMap({
  stops,
  label,
  credit,
  failedText,
}: {
  stops: MapStop[];
  label: string;
  credit: string;
  failedText: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let cancelled = false;
    let remove = () => {};

    async function draw(container: HTMLDivElement) {
      const L = (await import("leaflet")).default;
      if (cancelled) return;
      const map = L.map(container, { scrollWheelZoom: false });
      remove = () => map.remove();
      map.attributionControl.setPrefix(false);

      const tiles = L.tileLayer(TILE_URL, {
        maxZoom: 18,
        attribution: `${TILE_CREDIT} | ${credit}: ${LOCATION_CREDIT}`,
      });
      let loaded = false;
      tiles.on("tileload", () => {
        loaded = true;
        setFailed(false);
      });
      tiles.on("tileerror", () => !loaded && setFailed(true));
      tiles.addTo(map);

      const point = (stop: MapStop): [number, number] => [stop.latitude, stop.longitude];
      map.fitBounds(L.latLngBounds(stops.map(point)), {
        paddingTopLeft: [56, 64],
        paddingBottomRight: [56, 84],
        maxZoom: 13,
      });

      stops.slice(1).forEach((stop, index) => {
        const previous = stops[index];
        if (!previous) return;
        const onJourney = previous.isOnJourney && stop.isOnJourney;
        L.polyline([point(previous), point(stop)], {
          color: onJourney ? BOARD : SLATE,
          weight: onJourney ? 5 : 3,
          dashArray: onJourney ? undefined : "4 8",
          interactive: false,
        }).addTo(map);
      });

      stops.forEach((stop, index) => {
        // Names point away from the line, so they do not cover the next stop.
        const neighbour =
          stops.find((s) => s.isOnJourney && s !== stop && !s.isEnd) ??
          stops[index === 0 ? 1 : index - 1];
        const below = neighbour !== undefined && neighbour.latitude > stop.latitude;
        const name = document.createElement("span");
        name.textContent = stop.label;
        L.circleMarker(point(stop), {
          radius: stop.isEnd ? 9 : 7,
          color: stop.isOnJourney ? BOARD : SLATE,
          weight: 3,
          fillColor: stop.isBusStand ? "#ffd54a" : "#ffffff",
          fillOpacity: 1,
        })
          .bindTooltip(name, {
            permanent: stop.isEnd,
            direction: below ? "bottom" : "top",
            offset: [0, below ? 8 : -8],
          })
          .addTo(map);
      });
    }

    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watcher.disconnect();
        void draw(element);
      },
      { rootMargin: "200px" },
    );
    watcher.observe(element);
    return () => {
      cancelled = true;
      watcher.disconnect();
      remove();
    };
  }, [stops, credit]);

  return (
    <div>
      {/* "isolate" keeps the map's layers below the sticky header. */}
      <div
        ref={box}
        role="region"
        aria-label={label}
        className="isolate h-80 overflow-hidden rounded-card border border-line bg-mist sm:h-[26rem]"
      />
      <p role="status" className={failed ? "mt-2 font-medium" : ""}>
        {failed && failedText}
      </p>
    </div>
  );
}

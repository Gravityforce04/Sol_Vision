"use client";

import { useEffect, useRef } from "react";
import {
  ColorType,
  createChart,
  type CandlestickData,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import {
  CATALYST_TAXONOMY,
  type AttributedAnomaly,
  type OhlcvCandle,
} from "@cvae/shared";

interface VolatilityChartProps {
  candles: OhlcvCandle[];
  anomalies: AttributedAnomaly[];
  selectedEventId?: string;
}

export function VolatilityChart({
  candles,
  anomalies,
  selectedEventId,
}: VolatilityChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || candles.length === 0) return;

    const chart = createChart(el, {
      width: el.clientWidth,
      height: 360,
      layout: {
        background: { type: ColorType.Solid, color: "#0a101f" },
        textColor: "#94a3b8",
      },
      grid: {
        vertLines: { color: "#152036" },
        horzLines: { color: "#152036" },
      },
      rightPriceScale: {
        borderColor: "#1e293b",
      },
      timeScale: {
        borderColor: "#1e293b",
        timeVisible: true,
        secondsVisible: false,
      },
    });

    const series = chart.addCandlestickSeries({
      upColor: "#22c55e",
      downColor: "#ef4444",
      borderUpColor: "#22c55e",
      borderDownColor: "#ef4444",
      wickUpColor: "#22c55e",
      wickDownColor: "#ef4444",
    });

    // Deduplicate & sort strictly ascending by unix seconds (Lightweight Charts requirement)
    const bySec = new Map<number, CandlestickData<Time>>();
    for (const c of candles) {
      const sec = Math.floor(c.timestamp / 1000) as UTCTimestamp;
      bySec.set(sec, {
        time: sec,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
      });
    }
    const sortedData = [...bySec.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([, d]) => d);

    series.setData(sortedData);

    // Pin catalyst markers directly onto matching anomaly candles
    const minSec = (sortedData[0]?.time as number | undefined) ?? 0;
    const maxSec =
      (sortedData[sortedData.length - 1]?.time as number | undefined) ?? 0;

    const markers: SeriesMarker<Time>[] = anomalies
      .map((item) => {
        const sec = Math.floor(item.anomaly.timestampMs / 1000) as UTCTimestamp;
        const meta = CATALYST_TAXONOMY[item.attribution.primaryCatalystTag];
        const isSelected = item.anomaly.id === selectedEventId;
        return {
          time: sec,
          position: item.anomaly.direction === "up" ? "aboveBar" : "belowBar",
          color: isSelected ? "#facc15" : meta.colorHex,
          shape: item.anomaly.direction === "up" ? "arrowUp" : "arrowDown",
          text: `${meta.shortLabel} (${item.anomaly.zScore > 0 ? "+" : ""}${item.anomaly.zScore}σ)`,
        } satisfies SeriesMarker<Time>;
      })
      .filter((m) => (m.time as number) >= minSec && (m.time as number) <= maxSec)
      .sort((a, b) => (a.time as number) - (b.time as number));

    if (markers.length > 0) {
      series.setMarkers(markers);
    }

    chart.timeScale().fitContent();

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    });
    observer.observe(el);

    return () => {
      observer.disconnect();
      chart.remove();
    };
  }, [candles, anomalies, selectedEventId]);

  if (candles.length === 0) {
    return (
      <div
        style={{
          height: "360px",
          display: "grid",
          placeItems: "center",
          background: "#0a101f",
          borderRadius: "8px",
          color: "var(--muted)",
          fontSize: "0.9rem",
        }}
      >
        No OHLCV candles cached yet — click &quot;Sync Live Volatility&quot; on the Screener or
        refresh this timeframe.
      </div>
    );
  }

  return <div ref={containerRef} style={{ width: "100%", height: "360px" }} />;
}

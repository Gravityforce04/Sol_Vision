"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Text } from "ink";
import { InkTerminalBox } from "ink-web";
import "ink-web/css";
import "@xterm/xterm/css/xterm.css";

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

function InkSpinner({ text }: { text: string }) {
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setFrame((f) => (f + 1) % SPINNER_FRAMES.length);
    }, 80);
    return () => clearInterval(id);
  }, []);

  return (
    <Box gap={1}>
      <Text color="cyan">{SPINNER_FRAMES[frame]}</Text>
      <Text color="yellow">{text}</Text>
    </Box>
  );
}

export interface InkCliTerminalProps {
  mode: "api" | "mcp";
  command: string;
  loading: boolean;
  statusCode: number | null;
  latencyMs: number | null;
  error: string | null;
  outputLines: string[];
}

export default function InkCliTerminal({
  mode,
  command,
  loading,
  statusCode,
  latencyMs,
  error,
  outputLines,
}: InkCliTerminalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [colsEstimate, setColsEstimate] = useState(72);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateCols = () => {
      const w = el.clientWidth || 520;
      setColsEstimate(Math.max(34, Math.floor((w - 28) / 7.5)));
    };
    updateCols();
    const ro = new ResizeObserver(updateCols);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Dynamically expand terminal rows to display the full result without inner scrolling
  const dynamicRows = useMemo(() => {
    const cmdRows = Math.max(1, Math.ceil((command.length + 6) / colsEstimate));
    if (loading || error || outputLines.length === 0) {
      return Math.max(8, cmdRows + 5);
    }
    let bodyRows = 0;
    for (const line of outputLines) {
      bodyRows += Math.max(1, Math.ceil(Math.max(1, line.length) / colsEstimate));
    }
    // Prompt + blank + status + blank + full body + 2 rows bottom breathing room
    // Capped at 450 rows to stay safely below browser GPU canvas limits on huge arrays
    return Math.min(450, Math.max(10, cmdRows + 4 + bodyRows + 2));
  }, [command, colsEstimate, loading, error, outputLines]);

  const displayedLines = useMemo(() => {
    if (outputLines.length <= 420) return outputLines;
    return outputLines.slice(0, 420);
  }, [outputLines]);
  const hiddenCount = Math.max(0, outputLines.length - displayedLines.length);

  return (
    <div
      ref={containerRef}
      style={{
        borderRadius: "10px",
        overflow: "hidden",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        background: "#07090f",
      }}
    >
      <InkTerminalBox
        key={`ink-rows-${dynamicRows}`}
        focus={false}
        rows={dynamicRows}
        loading={false}
        padding={10}
        termOptions={{
          fontSize: 12,
          theme: {
            background: "#07090f",
            foreground: "#e2e8f0",
            cursor: "#f97316",
          },
        }}
      >
        <Box flexDirection="column">
          <Box gap={1}>
            <Text color="yellow" bold>
              {mode === "mcp" ? "mcp>" : "$"}
            </Text>
            <Text color="white">{command}</Text>
          </Box>

          {loading ? (
            <Box marginTop={1}>
              <InkSpinner
                text={
                  mode === "mcp"
                    ? "Invoking SolVision MCP tool against sol-vision.onrender.com..."
                    : "Sending live request to https://sol-vision.onrender.com..."
                }
              />
            </Box>
          ) : error ? (
            <Box flexDirection="column" marginTop={1}>
              <Text color="red" bold>
                ERR · {error}
              </Text>
            </Box>
          ) : outputLines.length === 0 ? (
            <Box flexDirection="column" marginTop={1}>
              <Text dimColor>
                Ready. Enter parameters or a prompt and click &quot;Try It!&quot; to run live.
              </Text>
              <Text dimColor>Data powered by CoinGecko API.</Text>
            </Box>
          ) : (
            <Box flexDirection="column" marginTop={1}>
              <Box gap={2}>
                <Text color={statusCode && statusCode < 400 ? "green" : "red"} bold>
                  {mode === "mcp"
                    ? `MCP OK (${statusCode ?? 200})`
                    : `HTTP ${statusCode ?? 200} OK`}
                </Text>
                {latencyMs !== null && <Text color="cyan">{latencyMs}ms</Text>}
                <Text dimColor>Data powered by CoinGecko API</Text>
              </Box>
              <Box flexDirection="column" marginTop={1}>
                {displayedLines.map((line, idx) => (
                  <Text key={idx} color="greenBright">
                    {line}
                  </Text>
                ))}
                {hiddenCount > 0 && (
                  <Text dimColor>
                    ... +{hiddenCount} additional lines (switch to Raw JSON to copy complete payload)
                  </Text>
                )}
              </Box>
            </Box>
          )}
        </Box>
      </InkTerminalBox>
    </div>
  );
}

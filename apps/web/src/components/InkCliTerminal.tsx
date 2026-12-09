"use client";

import { useEffect, useState } from "react";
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
  const visibleLines = outputLines.slice(0, 18);
  const truncatedCount = Math.max(0, outputLines.length - visibleLines.length);

  return (
    <div
      style={{
        borderRadius: "10px",
        overflow: "hidden",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        background: "#07090f",
      }}
    >
      <InkTerminalBox
        focus={false}
        rows={20}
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
            <Text color="white">{command.slice(0, 82)}</Text>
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
                ERR · {error.slice(0, 120)}
              </Text>
            </Box>
          ) : outputLines.length === 0 ? (
            <Box flexDirection="column" marginTop={1}>
              <Text dimColor>
                Ready. Enter parameters or a prompt and click &quot;Try It!&quot; to run live.
              </Text>
              <Text dimColor>Powered by ink-web + CoinGecko Pro API.</Text>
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
                {visibleLines.map((line, idx) => (
                  <Text key={idx} color="greenBright">
                    {line.slice(0, 96)}
                  </Text>
                ))}
                {truncatedCount > 0 && (
                  <Text dimColor>
                    ... +{truncatedCount} more lines (switch to Raw JSON tab to copy full payload)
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

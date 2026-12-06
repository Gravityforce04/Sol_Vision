import { CATALYST_TAXONOMY, type CatalystTag } from "@cvae/shared";

export function CatalystBadge({
  tag,
  confidenceScore,
}: {
  tag: CatalystTag;
  confidenceScore?: number;
}) {
  const meta = CATALYST_TAXONOMY[tag];

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        padding: "3px 10px",
        borderRadius: "6px",
        fontSize: "0.78rem",
        fontWeight: 600,
        background: `${meta.colorHex}22`,
        border: `1px solid ${meta.colorHex}66`,
        color: "#f8fafc",
      }}
      title={meta.description}
    >
      <span
        style={{
          width: "7px",
          height: "7px",
          borderRadius: "50%",
          background: meta.colorHex,
        }}
      />
      <span>{meta.shortLabel}</span>
      {confidenceScore !== undefined && (
        <span style={{ opacity: 0.8 }}>{confidenceScore}%</span>
      )}
    </span>
  );
}

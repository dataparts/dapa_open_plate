import React from "react";

interface ToolHeaderProps {
  icon: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  title: string;
  subtitle: string;
}

export const ToolHeader: React.FC<ToolHeaderProps> = ({
  icon,
  iconBg = "rgba(13, 148, 136, 0.12)",
  iconColor = "var(--accent-teal)",
  title,
  subtitle,
}) => {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "18px", marginBottom: "24px" }}>
      {/* 56px Icon Tile with 16px radius, tinted, 28px icon centered */}
      <div
        style={{
          width: "56px",
          height: "56px",
          borderRadius: "16px",
          backgroundColor: iconBg,
          color: iconColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          boxShadow: "var(--shadow-soft)",
          border: "1px solid var(--border-glass)",
        }}
      >
        {icon}
      </div>

      <div>
        <h1
          style={{
            fontSize: "32px",
            fontWeight: 800,
            color: "var(--brand-navy)",
            letterSpacing: "-0.025em",
            lineHeight: 1.15,
          }}
        >
          {title}
        </h1>
        <p style={{ fontSize: "14.5px", color: "var(--text-secondary)", marginTop: "4px" }}>
          {subtitle}
        </p>
      </div>
    </div>
  );
};

export default ToolHeader;

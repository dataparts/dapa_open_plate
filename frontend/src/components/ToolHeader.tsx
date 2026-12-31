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
    <div className="tool-page-heading">
      {/* 56px Icon Tile with 16px radius, tinted, 28px icon centered */}
      <div
        className="tool-page-icon"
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
        <h1 className="page-heading-title">
          {title}
        </h1>
        <p className="page-heading-subtitle" style={{ marginTop: "4px" }}>
          {subtitle}
        </p>
      </div>
    </div>
  );
};

export default ToolHeader;

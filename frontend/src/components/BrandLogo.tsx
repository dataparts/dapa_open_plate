import React from "react";

interface BrandLogoProps {
  size?: number;
  className?: string;
  alt?: string;
  variant?: "default" | "onDark";
  style?: React.CSSProperties;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 40,
  className,
  alt = "OpenPlate logo",
  variant = "default",
  style,
}) => {
  const imgElement = (
    <img
      src="/brand/openplate-logo.png"
      alt={alt}
      className={variant === "onDark" ? undefined : className}
      width={size}
      height={Math.round((size * 1199) / 1312)}
      style={{
        width: `${size}px`,
        height: "auto",
        maxHeight: `${size}px`,
        objectFit: "contain",
        flexShrink: 0,
        display: "block",
        ...(variant === "onDark" ? {} : style),
      }}
    />
  );

  if (variant === "onDark") {
    return (
      <span
        className={className}
        style={{
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "4px",
          borderRadius: "10px",
          backgroundColor: "rgba(255, 255, 255, 0.94)",
          border: "1px solid rgba(255, 255, 255, 0.28)",
          boxShadow: "0 2px 8px rgba(0, 0, 0, 0.24)",
          flexShrink: 0,
          ...style,
        }}
      >
        {imgElement}
      </span>
    );
  }

  return imgElement;
};

export default BrandLogo;

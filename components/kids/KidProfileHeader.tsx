import type { ReactNode } from "react";

type KidProfileHeaderProps = {
  name: string;
  subtitle: string;
  avatarLetter: string;
  avatarBg: string;
  avatarColor: string;
  actions?: ReactNode;
};

export default function KidProfileHeader({
  name,
  subtitle,
  avatarLetter,
  avatarBg,
  avatarColor,
  actions,
}: KidProfileHeaderProps) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
      <div
        style={{
          width: 84,
          height: 84,
          borderRadius: "50%",
          background: avatarBg,
          color: avatarColor,
          fontFamily: "Fredoka",
          fontWeight: 600,
          fontSize: 34,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
        }}
      >
        {avatarLetter}
      </div>
      <div style={{ flex: 1 }}>
        <h1
          style={{
            fontFamily: "Fredoka",
            fontWeight: 600,
            fontSize: 28,
            margin: 0,
            color: "#3F362E",
          }}
        >
          {name}
        </h1>
        <p style={{ margin: "3px 0 0", color: "#94887B", fontSize: 15 }}>
          {subtitle}
        </p>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {actions}
      </div>
    </div>
  );
}

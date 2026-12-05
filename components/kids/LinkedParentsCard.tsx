import { formatExpiry, relationshipLabel, type Relationship } from "@/lib/invitation";
import { kidAvatar } from "@/utils/kids";
import Link from "next/link";
import LinkParentModal from "./LinkParentModal";

export type LinkedParent = {
  fullName: string;
  relationship: Relationship;
};

export type PendingInvitation = {
  fullName: string;
  email: string;
  code: string;
  expiresAt: string;
};

type LinkedParentsCardProps = {
  parents: LinkedParent[];
  invitations: PendingInvitation[];
  kidName: string;
  childId: string;
};

export default function LinkedParentsCard({
  parents,
  invitations,
  kidName,
  childId,
}: LinkedParentsCardProps) {
  return (
    <div style={{ width: 300, flex: "none", display: "flex", flexDirection: "column", gap: 14 }}>
      <Link
        href="/resumen-dia"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 9,
          width: "100%",
          padding: 13,
          borderRadius: 14,
          background: "#3F362E",
          color: "#fff",
          fontWeight: 800,
          fontSize: 15,
        }}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        Resumen del día
      </Link>

      <div
        style={{
          background: "#FFFDF9",
          border: "1px solid #ECE0D0",
          borderRadius: 16,
          padding: "16px 18px",
        }}
      >
        <div
          style={{
            fontSize: 12.5,
            fontWeight: 800,
            letterSpacing: ".8px",
            color: "#8A7C6D",
            marginBottom: 14,
          }}
        >
          PADRES VINCULADOS
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {parents.map((parent) => {
            const avatar = kidAvatar(parent.fullName);
            return (
              <div
                key={`${parent.fullName}-${parent.relationship}`}
                style={{ display: "flex", alignItems: "center", gap: 12 }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: avatar.avatarBg,
                    color: avatar.avatarColor,
                    fontFamily: "Fredoka",
                    fontWeight: 600,
                    fontSize: 16,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                  }}
                >
                  {avatar.avatarLetter}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 14.5,
                      color: "#3F362E",
                    }}
                  >
                    {parent.fullName}
                  </div>
                  <div style={{ fontSize: 12.5, color: "#A89A8B" }}>
                    {relationshipLabel(parent.relationship)}
                  </div>
                </div>
                <span
                  style={{
                    flex: "none",
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: "4px 9px",
                    borderRadius: 999,
                    background: "#CFEBD8",
                    color: "#3E9B6C",
                  }}
                >
                  ACTIVA
                </span>
              </div>
            );
          })}

          {invitations.map((invitation) => {
            const avatar = kidAvatar(invitation.fullName);
            return (
              <div
                key={invitation.code}
                style={{ display: "flex", alignItems: "center", gap: 12 }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: "50%",
                    background: avatar.avatarBg,
                    color: avatar.avatarColor,
                    fontFamily: "Fredoka",
                    fontWeight: 600,
                    fontSize: 16,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flex: "none",
                    opacity: 0.75,
                  }}
                >
                  {avatar.avatarLetter}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 800,
                      fontSize: 14.5,
                      color: "#3F362E",
                    }}
                  >
                    {invitation.fullName}
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: "#A89A8B",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {invitation.email}
                  </div>
                  <div style={{ fontSize: 11.5, color: "#A88526", marginTop: 2 }}>
                    Vence {formatExpiry(invitation.expiresAt)}
                  </div>
                </div>
                <span
                  style={{
                    flex: "none",
                    fontSize: 10.5,
                    fontWeight: 800,
                    padding: "4px 9px",
                    borderRadius: 999,
                    background: "#F7E7A6",
                    color: "#9A7B1E",
                    maxWidth: 92,
                    lineHeight: 1.25,
                    textAlign: "center",
                  }}
                >
                  Invitación pendiente
                </span>
              </div>
            );
          })}

          {parents.length === 0 && invitations.length === 0 ? (
            <p style={{ margin: 0, color: "#A89A8B", fontSize: 14 }}>
              Sin padres vinculados
            </p>
          ) : null}

          <LinkParentModal kidName={kidName} childId={childId} />
        </div>
      </div>
    </div>
  );
}

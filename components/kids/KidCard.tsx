"use client";

import { archiveKid } from "@/app/kids/actions";
import Link from "next/link";
import { useTransition } from "react";

export type KidBadgeVariant = "allergy" | "action";

export type KidCardBadge = {
  label: string;
  variant: KidBadgeVariant;
};

export type KidCardProps = {
  id: string;
  name: string;
  avatarLetter: string;
  avatarBg: string;
  avatarColor: string;
  meta: string;
  badge?: KidCardBadge;
  onEdit?: () => void;
};

const BADGE_STYLES: Record<KidBadgeVariant, { bg: string; color: string }> = {
  allergy: { bg: "#FBD8CC", color: "#D9684A" },
  action: { bg: "#F9D2DE", color: "#C56486" },
};

export default function KidCard({
  id,
  name,
  avatarLetter,
  avatarBg,
  avatarColor,
  meta,
  badge,
  onEdit,
}: KidCardProps) {
  const [isPending, startTransition] = useTransition();

  const handleArchive = () => {
    if (!window.confirm(`¿Archivar a ${name}?`)) return;

    startTransition(async () => {
      const result = await archiveKid(id);
      if (result.error) window.alert(result.error);
    });
  };

  return (
    <div
      className="kid"
      style={{
        display: "flex",
        alignItems: "center",
        gap: 14,
        minWidth: 0,
        background: "#FFFDF9",
        borderRadius: 18,
        padding: 16,
        boxShadow: "0 4px 14px -12px rgba(120,90,60,.5)",
      }}
    >
      <Link
        href={`/kids/${id}`}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 14,
          flex: 1,
          minWidth: 0,
        }}
      >
        <div
          style={{
            width: 48,
            height: 48,
            borderRadius: "50%",
            background: avatarBg,
            color: avatarColor,
            fontFamily: "Fredoka",
            fontWeight: 600,
            fontSize: 19,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flex: "none",
          }}
        >
          {avatarLetter}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontFamily: "Fredoka",
              fontWeight: 600,
              fontSize: 16,
              color: "#3F362E",
            }}
          >
            {name}
          </div>
          <div style={{ fontSize: 13, color: "#A89A8B" }}>{meta}</div>
        </div>
      </Link>

      {badge ? (
        <span
          style={{
            flex: "none",
            fontSize: 11,
            fontWeight: 800,
            padding: "5px 9px",
            borderRadius: 999,
            background: BADGE_STYLES[badge.variant].bg,
            color: BADGE_STYLES[badge.variant].color,
          }}
        >
          {badge.label}
        </span>
      ) : null}

      <div style={{ display: "flex", alignItems: "center", gap: 4, flex: "none" }}>
        {onEdit ? (
          <button
            type="button"
            onClick={onEdit}
            aria-label={`Editar a ${name}`}
            title="Editar"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 30,
              height: 30,
              borderRadius: 9,
              border: "none",
              background: "transparent",
              color: "#94887B",
              cursor: "pointer",
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 20h9" />
              <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
            </svg>
          </button>
        ) : null}

        <button
          type="button"
          onClick={handleArchive}
          disabled={isPending}
          aria-label={`Archivar a ${name}`}
          title="Archivar"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: 30,
            height: 30,
            borderRadius: 9,
            border: "none",
            background: "transparent",
            color: "#94887B",
            cursor: isPending ? "wait" : "pointer",
            opacity: isPending ? 0.4 : 1,
          }}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 6h18" />
            <path d="M8 6V4h8v2" />
            <path d="M19 6v14H5V6" />
            <path d="M10 11v5M14 11v5" />
          </svg>
        </button>
      </div>
    </div>
  );
}

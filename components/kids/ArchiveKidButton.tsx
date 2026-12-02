"use client";

import { archiveKid } from "@/app/kids/actions";
import { useTransition } from "react";

type ArchiveKidButtonProps = {
  kidId: string;
  name: string;
};

export default function ArchiveKidButton({
  kidId,
  name,
}: ArchiveKidButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleArchive = () => {
    if (!window.confirm(`¿Archivar a ${name}?`)) return;

    startTransition(async () => {
      const result = await archiveKid(kidId);
      if (result.error) window.alert(result.error);
    });
  };

  return (
    <button
      type="button"
      onClick={handleArchive}
      disabled={isPending}
      style={{
        border: "1.5px solid #F3C9BF",
        background: "#FFF6F3",
        color: "#C5413A",
        fontWeight: 700,
        fontSize: 14,
        padding: "9px 16px",
        borderRadius: 12,
        cursor: isPending ? "wait" : "pointer",
        opacity: isPending ? 0.5 : 1,
      }}
    >
      {isPending ? "Archivando…" : "Archivar"}
    </button>
  );
}

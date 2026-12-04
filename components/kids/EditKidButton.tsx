"use client";

import AddKidModal from "@/components/kids/AddKidModal";
import type { KidInitialValues } from "@/components/kids/AddKidModal";
import { useState } from "react";

type EditKidButtonProps = {
  kidId: string;
  rooms: { id: string; name: string }[];
  initialValues: KidInitialValues;
};

export default function EditKidButton({
  kidId,
  rooms,
  initialValues,
}: EditKidButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          border: "1.5px solid #ECE0D0",
          background: "#FFFDF9",
          color: "#6E6359",
          fontWeight: 700,
          fontSize: 14,
          padding: "9px 16px",
          borderRadius: 12,
          cursor: "pointer",
        }}
      >
        Editar
      </button>

      {isOpen ? (
        <AddKidModal
          rooms={rooms}
          defaultRoomId={initialValues.roomId}
          kidId={kidId}
          initialValues={initialValues}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </>
  );
}

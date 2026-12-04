"use client";

import AddKidModal from "@/components/kids/AddKidModal";
import { useState } from "react";

type AddKidButtonProps = {
  rooms: { id: string; name: string }[];
  defaultRoomId: string;
};

export default function AddKidButton({
  rooms,
  defaultRoomId,
}: AddKidButtonProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "11px 18px",
          borderRadius: 14,
          background: "linear-gradient(180deg,#F4977E,#EE8164)",
          color: "#fff",
          fontWeight: 800,
          fontSize: 14.5,
          border: "none",
          cursor: "pointer",
          boxShadow: "0 8px 18px -8px rgba(238,129,100,.7)",
        }}
      >
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
        Agregar niño
      </button>

      {isOpen ? (
        <AddKidModal
          rooms={rooms}
          defaultRoomId={defaultRoomId}
          onClose={() => setIsOpen(false)}
        />
      ) : null}
    </>
  );
}

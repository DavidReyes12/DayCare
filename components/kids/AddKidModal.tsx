"use client";

import { createKid } from "@/app/kids/actions";
import { useActionState, useEffect, useState } from "react";

type RoomOption = { id: string; name: string };

type AddKidFormState = {
  fullName: string;
  birthDate: string;
  roomId: string;
  allergies: string;
  medicalNotes: string;
};

type AddKidModalProps = {
  rooms: RoomOption[];
  defaultRoomId: string;
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "13px 16px",
  borderRadius: 14,
  border: "1.5px solid #EADFD0",
  background: "#fff",
  fontSize: 15,
  color: "#3F362E",
};

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 800,
  letterSpacing: ".7px",
  color: "#94887B",
  marginBottom: 8,
  display: "block",
};

export default function AddKidModal({ rooms, defaultRoomId }: AddKidModalProps) {
  const [state, formAction, isPending] = useActionState(createKid, {
    error: null,
  });
  const [isOpen, setIsOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState<AddKidFormState>({
    fullName: "",
    birthDate: "",
    roomId: defaultRoomId,
    allergies: "",
    medicalNotes: "",
  });

  const emptyForm = (): AddKidFormState => ({
    fullName: "",
    birthDate: "",
    roomId: defaultRoomId,
    allergies: "",
    medicalNotes: "",
  });

  const close = () => {
    setIsOpen(false);
    setSubmitted(false);
    setForm(emptyForm());
  };

  const openModal = () => {
    setSubmitted(false);
    setForm(emptyForm());
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setSubmitted(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Close only when the last submit succeeded: a derived value, no effect.
  const isSaved = submitted && !isPending && state.error === null;
  const showModal = isOpen && !isSaved;

  const canSave =
    form.fullName.trim() !== "" &&
    form.birthDate !== "" &&
    form.roomId !== "";

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      close();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={openModal}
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

      {showModal ? (
        <div
          onClick={handleBackdropClick}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(63,54,46,.45)",
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 24,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 520,
              background: "#FBF4EC",
              border: "1px solid #ECE0D0",
              borderRadius: 24,
              boxShadow: "0 20px 50px -24px rgba(63,54,46,.35)",
              overflow: "hidden",
            }}
          >
            <form
              action={formAction}
              onSubmit={() => setSubmitted(true)}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "20px 26px",
                  borderBottom: "1px solid #ECE0D0",
                }}
              >
                <button
                  type="button"
                  onClick={close}
                  style={{
                    color: "#94887B",
                    fontWeight: 700,
                    fontSize: 15,
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: 0,
                  }}
                >
                  Cancelar
                </button>
                <span
                  style={{
                    fontFamily: "Fredoka",
                    fontWeight: 600,
                    fontSize: 18,
                    color: "#3F362E",
                  }}
                >
                  Agregar niño
                </span>
                <button
                  type="submit"
                  disabled={!canSave || isPending}
                  style={{
                    color: "#D9583C",
                    fontWeight: 800,
                    fontSize: 15,
                    background: "none",
                    border: "none",
                    cursor: canSave && !isPending ? "pointer" : "not-allowed",
                    padding: 0,
                    opacity: canSave && !isPending ? 1 : 0.5,
                  }}
                >
                  {isPending ? "Guardando…" : "Guardar"}
                </button>
              </div>

              <div style={{ padding: "24px 26px" }}>
                <label htmlFor="kid-full-name" style={labelStyle}>
                  NOMBRE COMPLETO *
                </label>
                <input
                  id="kid-full-name"
                  name="full_name"
                  value={form.fullName}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, fullName: event.target.value }))
                  }
                  required
                  placeholder="Ej. Martina López"
                  style={{ ...inputStyle, marginBottom: 18 }}
                />

                <div
                  style={{
                    display: "flex",
                    gap: 14,
                    marginBottom: 18,
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <label htmlFor="kid-birth-date" style={labelStyle}>
                      FECHA DE NACIMIENTO *
                    </label>
                    <input
                      id="kid-birth-date"
                      name="birth_date"
                      type="date"
                      value={form.birthDate}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          birthDate: event.target.value,
                        }))
                      }
                      required
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ flex: 1 }}>
                    <label htmlFor="kid-room" style={labelStyle}>
                      SALA *
                    </label>
                    <select
                      id="kid-room"
                      name="room_id"
                      value={form.roomId}
                      onChange={(event) =>
                        setForm((prev) => ({
                          ...prev,
                          roomId: event.target.value,
                        }))
                      }
                      required
                      style={{
                        ...inputStyle,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      {rooms.map((room) => (
                        <option key={room.id} value={room.id}>
                          {room.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <label htmlFor="kid-allergies" style={labelStyle}>
                  ALERGIAS (ETIQUETAS)
                </label>
                <input
                  id="kid-allergies"
                  name="allergies"
                  value={form.allergies}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      allergies: event.target.value,
                    }))
                  }
                  placeholder="Ej. Maní, Lactosa"
                  style={{ ...inputStyle, marginBottom: 18 }}
                />

                <label htmlFor="kid-medical-notes" style={labelStyle}>
                  NOTAS MÉDICAS
                </label>
                <textarea
                  id="kid-medical-notes"
                  name="medical_notes"
                  value={form.medicalNotes}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      medicalNotes: event.target.value,
                    }))
                  }
                  placeholder="Indicaciones, medicación, contactos…"
                  style={{
                    ...inputStyle,
                    minHeight: 90,
                    resize: "vertical",
                    lineHeight: 1.5,
                    fontFamily: "inherit",
                  }}
                />

                {state.error ? (
                  <p
                    role="alert"
                    style={{
                      margin: "14px 0 0",
                      color: "#C5413A",
                      fontSize: 14,
                      fontWeight: 700,
                    }}
                  >
                    {state.error}
                  </p>
                ) : null}
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

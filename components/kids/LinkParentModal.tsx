"use client";

import { inviteParent, type InviteState } from "@/app/kids/[id]/actions";
import {
  formatExpiry,
  RELATIONSHIP_LABELS,
  RELATIONSHIPS,
  type Relationship,
} from "@/lib/invitation";
import { useActionState, useEffect, useState } from "react";

type LinkParentFormState = {
  parentName: string;
  email: string;
  relationship: Relationship;
};

const INITIAL_FORM: LinkParentFormState = {
  parentName: "",
  email: "",
  relationship: "mother",
};

const INITIAL_STATE: InviteState = {
  error: null,
  code: null,
  emailSent: false,
  expiresAt: null,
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

type LinkParentModalProps = {
  kidName: string;
  childId: string;
};

export default function LinkParentModal({
  kidName,
  childId,
}: LinkParentModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<LinkParentFormState>(INITIAL_FORM);
  const [state, formAction, isPending] = useActionState(
    inviteParent,
    INITIAL_STATE
  );

  const close = () => {
    setIsOpen(false);
    setForm(INITIAL_FORM);
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (state.error === null && state.emailSent) {
      // The action result is the only success signal; there is no submit event
      // to close from. Reopening later still works because state stops changing.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsOpen(false);
      setForm(INITIAL_FORM);
    }
  }, [state]);

  const canSubmit =
    !isPending && form.parentName.trim() !== "" && form.email.trim() !== "";

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !isPending) {
      close();
    }
  };

  const getPillStyle = (relationship: Relationship): React.CSSProperties => {
    const selected = form.relationship === relationship;
    return {
      flex: 1,
      padding: 11,
      borderRadius: 999,
      border: selected ? "1.5px solid #9FB8EC" : "1.5px solid #ECE0D0",
      background: selected ? "#CCD8F4" : "#FFFDF9",
      color: selected ? "#4E72C8" : "#6E6359",
      fontWeight: 800,
      fontSize: 14,
      cursor: "pointer",
    };
  };

  const showManualCode =
    state.error === null && !state.emailSent && state.code !== null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "8px 0 0",
          background: "none",
          border: "none",
          cursor: "pointer",
        }}
      >
        <span
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: "1.5px dashed #D8CBBA",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#B0A290",
            flex: "none",
          }}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <span style={{ fontWeight: 800, fontSize: 14.5, color: "#C5503A" }}>
          Vincular otro padre
        </span>
      </button>

      {isOpen ? (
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
              maxWidth: 480,
              background: "#FBF4EC",
              border: "1px solid #ECE0D0",
              borderRadius: 24,
              boxShadow: "0 20px 50px -24px rgba(63,54,46,.35)",
              overflow: "hidden",
            }}
          >
            <form action={formAction}>
              <input type="hidden" name="child_id" value={childId} />
              <input
                type="hidden"
                name="relationship"
                value={form.relationship}
              />

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "20px 26px",
                  borderBottom: "1px solid #ECE0D0",
                }}
              >
                <div>
                  <div
                    style={{
                      fontFamily: "Fredoka",
                      fontWeight: 600,
                      fontSize: 18,
                      color: "#3F362E",
                    }}
                  >
                    Vincular padre
                  </div>
                  <div style={{ fontSize: 13, color: "#A89A8B" }}>
                    a {kidName}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={close}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    background: "#F0E6D8",
                    color: "#94887B",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    border: "none",
                    cursor: "pointer",
                  }}
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div style={{ padding: "22px 26px" }}>
                <div
                  style={{
                    display: "flex",
                    gap: 11,
                    background: "#E3ECFB",
                    borderRadius: 14,
                    padding: "13px 16px",
                    marginBottom: 20,
                  }}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#4E72C8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ flex: "none", marginTop: 1 }}
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4M12 8h.01" />
                  </svg>
                  <span style={{ fontSize: 13.5, color: "#3F5694", lineHeight: 1.45 }}>
                    Le enviaremos un correo con un código para que active su cuenta.
                    Solo verá el feed de {kidName}.
                  </span>
                </div>

                <label style={labelStyle}>
                  NOMBRE DEL PADRE/MADRE *
                </label>
                <input
                  name="parent_name"
                  value={form.parentName}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, parentName: event.target.value }))
                  }
                  required
                  placeholder="Ej. Diego Fernández"
                  style={{ ...inputStyle, marginBottom: 18 }}
                />

                <label style={labelStyle}>
                  EMAIL *
                </label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, email: event.target.value }))
                  }
                  required
                  placeholder="correo@ejemplo.com"
                  style={{ ...inputStyle, marginBottom: 18 }}
                />

                <label style={labelStyle}>
                  PARENTESCO
                </label>
                <div
                  style={{
                    display: "flex",
                    gap: 9,
                    marginBottom: 20,
                  }}
                >
                  {RELATIONSHIPS.map((relationship) => (
                    <button
                      key={relationship}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({ ...prev, relationship }))
                      }
                      style={getPillStyle(relationship)}
                    >
                      {RELATIONSHIP_LABELS[relationship]}
                    </button>
                  ))}
                </div>

                {state.error ? (
                  <p
                    role="alert"
                    style={{
                      margin: "0 0 18px",
                      padding: "11px 14px",
                      borderRadius: 12,
                      background: "#FBE3DC",
                      color: "#B0432C",
                      fontSize: 13.5,
                      fontWeight: 700,
                    }}
                  >
                    {state.error}
                  </p>
                ) : null}

                {showManualCode ? (
                  <div
                    style={{
                      background: "#FBF1D6",
                      border: "1.5px dashed #E6D08A",
                      borderRadius: 16,
                      padding: 18,
                      textAlign: "center",
                      marginBottom: 20,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 12,
                        fontWeight: 800,
                        letterSpacing: ".7px",
                        color: "#A88526",
                        marginBottom: 8,
                      }}
                    >
                      CÓDIGO DE INVITACIÓN
                    </div>
                    <div
                      style={{
                        fontFamily: "Fredoka",
                        fontWeight: 600,
                        fontSize: 34,
                        letterSpacing: 7,
                        color: "#8A7234",
                      }}
                    >
                      {state.code}
                    </div>
                    <div style={{ fontSize: 13, color: "#A88526", marginTop: 6 }}>
                      {state.expiresAt
                        ? `Vence el ${formatExpiry(state.expiresAt)}`
                        : "Vence en 7 días"}
                    </div>
                    <p
                      style={{
                        margin: "10px 0 0",
                        fontSize: 13,
                        color: "#A88526",
                        lineHeight: 1.45,
                      }}
                    >
                      No se pudo enviar el correo; compartilo manualmente o
                      reenviá.
                    </p>
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={!canSubmit}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 9,
                    width: "100%",
                    padding: 14,
                    borderRadius: 14,
                    background: "linear-gradient(180deg,#F4977E,#EE8164)",
                    color: "#fff",
                    fontWeight: 800,
                    fontSize: 15.5,
                    border: "none",
                    cursor: canSubmit ? "pointer" : "not-allowed",
                    boxShadow: "0 10px 22px -8px rgba(238,129,100,.7)",
                    opacity: canSubmit ? 1 : 0.5,
                  }}
                >
                  <svg
                    width="19"
                    height="19"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m22 2-7 20-4-9-9-4z" />
                    <path d="M22 2 11 13" />
                  </svg>
                  {isPending ? "Enviando…" : "Enviar invitación"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}

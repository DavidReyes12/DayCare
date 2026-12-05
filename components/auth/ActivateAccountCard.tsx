"use client";

import { activateAccount, type LoginState } from "@/app/(auth)/actions";
import Link from "next/link";
import { useActionState } from "react";

type InvitationPreview = {
  kidName: string;
  roomName: string;
  avatarLetter: string;
  avatarBg: string;
  avatarColor: string;
};

type ActivateAccountCardProps = {
  initialCode: string;
  invitation: InvitationPreview | null;
};

const INITIAL_STATE: LoginState = { error: null };

const fieldLabelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: ".7px",
  color: "#94887B",
  marginBottom: 8,
};

export default function ActivateAccountCard({
  initialCode,
  invitation,
}: ActivateAccountCardProps) {
  const [state, formAction, isPending] = useActionState(
    activateAccount,
    INITIAL_STATE
  );

  return (
    <>
      <div
        style={{
          width: 58,
          height: 58,
          borderRadius: 18,
          background: "linear-gradient(155deg,#F8C3A8,#F2937A)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          marginBottom: 22,
          boxShadow: "0 12px 26px -10px rgba(238,129,100,.65)",
        }}
      >
        <svg
          width="30"
          height="30"
          viewBox="0 0 24 24"
          fill="none"
          stroke="#fff"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
      </div>
      <h1
        style={{
          fontFamily: "Fredoka",
          fontWeight: 600,
          fontSize: 32,
          lineHeight: 1.15,
          margin: "0 0 8px",
          color: "#3F362E",
        }}
      >
        Bienvenida a OpenDayCare
      </h1>
      <p
        style={{
          margin: "0 0 26px",
          color: "#94887B",
          fontSize: 15.5,
          lineHeight: 1.55,
        }}
      >
        Te invitaron a seguir el día de tu hijo. Creá tu contraseña para activar
        la cuenta.
      </p>

      {invitation ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            background: "#fff",
            border: "1.5px solid #EADFD0",
            borderRadius: 16,
            padding: "14px 16px",
            marginBottom: 22,
          }}
        >
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: "50%",
              background: invitation.avatarBg,
              color: invitation.avatarColor,
              fontFamily: "Fredoka",
              fontWeight: 600,
              fontSize: 19,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "none",
            }}
          >
            {invitation.avatarLetter}
          </div>
          <div>
            <div style={{ fontSize: 13, color: "#94887B" }}>
              Te invitaron a seguir a
            </div>
            <div
              style={{
                fontFamily: "Fredoka",
                fontWeight: 600,
                fontSize: 17,
                color: "#3F362E",
              }}
            >
              {invitation.kidName} · Sala {invitation.roomName}
            </div>
          </div>
        </div>
      ) : null}

      <form action={formAction}>
        <label style={{ ...fieldLabelStyle, display: "block" }}>
          CÓDIGO DE INVITACIÓN
        </label>
        <input
          name="code"
          defaultValue={initialCode}
          required
          maxLength={5}
          autoComplete="one-time-code"
          placeholder="ABC23"
          style={{
            width: "100%",
            padding: "14px 16px",
            borderRadius: 14,
            border: "1.5px solid #EADFD0",
            background: "#fff",
            fontSize: 18,
            letterSpacing: 3,
            fontWeight: 700,
            color: "#3F362E",
            marginBottom: 18,
            fontFamily: "Fredoka",
            textTransform: "uppercase",
          }}
        />

        <label htmlFor="activate-email" style={{ ...fieldLabelStyle, display: "block" }}>
          EMAIL
        </label>
        <input
          id="activate-email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="correo@ejemplo.com"
          style={{
            width: "100%",
            padding: "14px 16px",
            borderRadius: 14,
            border: "1.5px solid #EADFD0",
            background: "#fff",
            fontSize: 15,
            color: "#3F362E",
            marginBottom: 18,
          }}
        />

        <label htmlFor="activate-password" style={{ ...fieldLabelStyle, display: "block" }}>
          CREAR CONTRASEÑA
        </label>
        <input
          id="activate-password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          placeholder="Mínimo 8 caracteres"
          style={{
            width: "100%",
            padding: "14px 16px",
            borderRadius: 14,
            border: "1.5px solid #F2A78E",
            background: "#fff",
            fontSize: 15,
            color: "#3F362E",
            marginBottom: 18,
          }}
        />

        <label
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 12,
            background: "#FBF1D6",
            borderRadius: 14,
            padding: "14px 16px",
            marginBottom: 24,
            cursor: "pointer",
          }}
        >
          <input
            type="checkbox"
            name="consent"
            required
            style={{
              flex: "none",
              width: 24,
              height: 24,
              margin: 0,
              marginTop: 1,
              accentColor: "#5FB97E",
              cursor: "pointer",
            }}
          />
          <span style={{ fontSize: 14, color: "#8A7234", lineHeight: 1.45 }}>
            Autorizo a la guardería a tomar y compartir fotos de mi hijo dentro
            de la app.
          </span>
        </label>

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

        <button
          type="submit"
          disabled={isPending}
          style={{
            display: "block",
            textAlign: "center",
            width: "100%",
            padding: 15,
            borderRadius: 15,
            background: "linear-gradient(180deg,#F4977E,#EE8164)",
            color: "#fff",
            fontWeight: 800,
            fontSize: 16,
            border: "none",
            boxShadow: "0 10px 22px -8px rgba(238,129,100,.7)",
            cursor: isPending ? "wait" : "pointer",
            opacity: isPending ? 0.7 : 1,
          }}
        >
          {isPending ? "Activando…" : "Activar mi cuenta"}
        </button>
      </form>

      <p
        style={{
          textAlign: "center",
          margin: "22px 0 0",
          color: "#94887B",
          fontSize: 14.5,
        }}
      >
        ¿Ya tenés cuenta?{" "}
        <Link href="/login" style={{ color: "#C5503A", fontWeight: 800 }}>
          Iniciar sesión
        </Link>
      </p>
    </>
  );
}

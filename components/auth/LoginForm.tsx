"use client";

import { useActionState } from "react";
import { signIn, type LoginState } from "@/app/(auth)/actions";

const initialState: LoginState = { error: null };

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(signIn, initialState);

  // React emits method="POST" for function actions; declaring method="post"
  // here causes a hydration mismatch (server "POST" vs client "post").
  return (
    <form action={formAction}>
      <div
        style={{
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: ".7px",
          color: "#94887B",
          marginBottom: 8,
        }}
      >
        EMAIL
      </div>
      <input
        name="email"
        type="email"
        required
        autoComplete="email"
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
      <div
        style={{
          fontSize: 12,
          fontWeight: 700,
          letterSpacing: ".7px",
          color: "#94887B",
          marginBottom: 8,
        }}
      >
        CONTRASEÑA
      </div>
      <input
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="••••••••"
        style={{
          width: "100%",
          padding: "14px 16px",
          borderRadius: 14,
          border: "1.5px solid #EADFD0",
          background: "#fff",
          fontSize: 15,
          color: "#3F362E",
          marginBottom: 10,
        }}
      />
      {state.error !== null && (
        <p
          role="alert"
          style={{
            margin: "0 0 10px",
            color: "#C5503A",
            fontSize: 13.5,
            fontWeight: 700,
          }}
        >
          {state.error}
        </p>
      )}
      <div style={{ textAlign: "right", marginBottom: 20 }}>
        <span
          style={{
            color: "#C5503A",
            fontSize: 13.5,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ¿Olvidaste tu contraseña?
        </span>
      </div>
      <button
        type="submit"
        disabled={isPending}
        style={{
          display: "block",
          textAlign: "center",
          width: "100%",
          padding: 15,
          border: "none",
          borderRadius: 15,
          background: "linear-gradient(180deg,#F4977E,#EE8164)",
          color: "#fff",
          fontWeight: 800,
          fontSize: 16,
          fontFamily: "inherit",
          cursor: isPending ? "not-allowed" : "pointer",
          opacity: isPending ? 0.75 : 1,
          boxShadow: "0 10px 22px -8px rgba(238,129,100,.7)",
        }}
      >
        {isPending ? "Iniciando sesión…" : "Iniciar sesión"}
      </button>
    </form>
  );
}

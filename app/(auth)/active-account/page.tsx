import type { Metadata } from "next";
import ActivateAccountCard from "@/components/auth/ActivateAccountCard";
import { INVITATION_CODE_PATTERN } from "@/lib/invitation";
import { createAdminClient } from "@/utils/supabase/admin";
import { kidAvatar } from "@/utils/kids";
import { connection } from "next/server";
import { Suspense } from "react";

export const metadata: Metadata = {
  title: "OpenDayCare · Activar cuenta",
  description: "Activá tu cuenta para seguir el día de tu hijo.",
};

// Validates the code against current time; blocking render is expected here.
export const instant = false;

type InvitationPreview = {
  kidName: string;
  roomName: string;
  avatarLetter: string;
  avatarBg: string;
  avatarColor: string;
};

async function ActivationForm({
  searchParams,
}: {
  searchParams: PageProps<"/active-account">["searchParams"];
}) {
  await connection();

  const params = await searchParams;
  const rawCode =
    typeof params.code === "string" ? params.code.trim().toUpperCase() : "";
  const initialCode = INVITATION_CODE_PATTERN.test(rawCode) ? rawCode : "";

  let invitation: InvitationPreview | null = null;

  if (initialCode) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("invitations")
      .select("expires_at, child:children(full_name, room:rooms(name))")
      .eq("code", initialCode)
      .eq("status", "pending")
      .maybeSingle();

    if (data && new Date(data.expires_at) > new Date()) {
      const child = (
        Array.isArray(data.child) ? data.child[0] : data.child
      ) as
        | {
            full_name: string;
            room: { name: string } | { name: string }[] | null;
          }
        | null;

      if (child?.full_name) {
        const room = Array.isArray(child.room) ? child.room[0] : child.room;
        const avatar = kidAvatar(child.full_name);

        invitation = {
          kidName: child.full_name,
          roomName: room?.name ?? "Sin sala",
          ...avatar,
        };
      }
    }
  }

  return (
    <ActivateAccountCard initialCode={initialCode} invitation={invitation} />
  );
}

export default function ActiveAccountPage({
  searchParams,
}: PageProps<"/active-account">) {
  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#FBF4EC",
        padding: 40,
      }}
    >
      <div style={{ width: "100%", maxWidth: 440 }}>
        <Suspense
          fallback={<ActivateAccountCard initialCode="" invitation={null} />}
        >
          <ActivationForm searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

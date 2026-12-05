import type { KidInitialValues } from "@/components/kids/AddKidModal";
import ArchiveKidButton from "@/components/kids/ArchiveKidButton";
import EditKidButton from "@/components/kids/EditKidButton";
import KidAllergyAlert from "@/components/kids/KidAllergyAlert";
import KidInfoCard from "@/components/kids/KidInfoCard";
import type { KidInfoRow } from "@/components/kids/KidInfoCard";
import KidProfileHeader from "@/components/kids/KidProfileHeader";
import LinkedParentsCard from "@/components/kids/LinkedParentsCard";
import type {
  LinkedParent,
  PendingInvitation,
} from "@/components/kids/LinkedParentsCard";
import Sidebar from "@/components/layout/Sidebar";
import { createClient } from "@/utils/supabase/server";
import { kidAge, kidAvatar } from "@/utils/kids";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

type KidProfileRow = {
  id: string;
  full_name: string;
  birth_date: string;
  enrolled_at: string;
  medical_notes: string | null;
  allergy_tags: string[];
  room: { id: string; name: string } | null;
};

const currentUser = {
  name: "Caro Giménez",
  role: "Maestra · Soles",
  avatarLetter: "C",
};

const formatDate = (isoDate: string) =>
  new Date(`${isoDate}T00:00:00`).toLocaleDateString("es", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });

// Depends on session cookies and today's date, so it cannot be prerendered.
export const instant = false;

export default async function KidProfilePage({
  params,
}: PageProps<"/kids/[id]">) {
  await connection();

  const { id } = await params;
  const supabase = await createClient();

  const [{ data }, { data: rooms }, { data: parents }, { data: invitations }] =
    await Promise.all([
      supabase
        .from("children")
        .select(
          "id, full_name, birth_date, enrolled_at, medical_notes, allergy_tags, room:rooms(id, name)"
        )
        .eq("id", id)
        .eq("status", "active")
        .maybeSingle(),
      supabase.from("rooms").select("id, name").order("name"),
      supabase
        .from("parent_children")
        .select("full_name, relationship")
        .eq("child_id", id)
        .order("created_at"),
      supabase
        .from("invitations")
        .select("full_name, email, code, expires_at")
        .eq("child_id", id)
        .eq("status", "pending")
        .order("created_at"),
    ]);

  const kid = data as KidProfileRow | null;

  if (!kid) {
    notFound();
  }

  const roomList: { id: string; name: string }[] = rooms ?? [];
  const roomName = kid.room?.name ?? "Sin sala";
  const avatar = kidAvatar(kid.full_name);
  const allergyTags = kid.allergy_tags ?? [];

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const alertText = [
    allergyTags.length > 0
      ? `Alergias: ${allergyTags
          .map((tag) => tag.charAt(0).toUpperCase() + tag.slice(1))
          .join(", ")}`
      : "",
    kid.medical_notes ?? "",
  ]
    .filter(Boolean)
    .join(" · ");

  const infoRows: KidInfoRow[] = [
    { label: "Fecha de nacimiento", value: formatDate(kid.birth_date) },
    { label: "Sala", value: roomName },
    { label: "Ingreso", value: formatDate(kid.enrolled_at) },
  ];

  const initialValues: KidInitialValues = {
    fullName: kid.full_name,
    birthDate: kid.birth_date,
    roomId: kid.room?.id ?? "",
    allergies: allergyTags.join(", "),
    medicalNotes: kid.medical_notes ?? "",
  };

  const linkedParents: LinkedParent[] = (parents ?? []).map((row) => ({
    fullName: row.full_name,
    relationship: row.relationship,
  }));

  const pendingInvitations: PendingInvitation[] = (invitations ?? []).map(
    (row) => ({
      fullName: row.full_name,
      email: row.email,
      code: row.code,
      expiresAt: row.expires_at,
    })
  );

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#F6ECDF" }}>
      <Sidebar
        roomName="Sala Soles"
        user={{ ...currentUser, logoutHref: "/auth/signout" }}
        activeItem="kids"
      />
      <main style={{ flex: 1, minWidth: 0, height: "100vh", overflowY: "auto" }}>
        <div
          style={{
            maxWidth: 820,
            width: "100%",
            margin: "0 auto",
            padding: "34px 40px 80px",
          }}
        >
          <Link
            href="/kids"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              color: "#94887B",
              fontWeight: 700,
              fontSize: 14,
              marginBottom: 20,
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
              <path d="m15 18-6-6 6-6" />
            </svg>
            Volver a Niños
          </Link>

          <div
            style={{
              display: "flex",
              gap: 26,
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                flex: 1,
                minWidth: 300,
                display: "flex",
                flexDirection: "column",
                gap: 18,
              }}
            >
              <KidProfileHeader
                name={kid.full_name}
                subtitle={`${kidAge(kid.birth_date, today)} años · Sala ${roomName}`}
                avatarLetter={avatar.avatarLetter}
                avatarBg={avatar.avatarBg}
                avatarColor={avatar.avatarColor}
                actions={
                  <>
                    <EditKidButton
                      kidId={kid.id}
                      rooms={roomList}
                      initialValues={initialValues}
                    />
                    <ArchiveKidButton kidId={kid.id} name={kid.full_name} />
                  </>
                }
              />

              {alertText ? <KidAllergyAlert note={alertText} /> : null}

              <KidInfoCard rows={infoRows} />
            </div>

            <LinkedParentsCard
              parents={linkedParents}
              invitations={pendingInvitations}
              kidName={kid.full_name}
              childId={kid.id}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

import KidsBoard from "@/components/kids/KidsBoard";
import type { Kid, Room } from "@/components/kids/KidsBoard";
import KidsHeader from "@/components/kids/KidsHeader";
import Sidebar from "@/components/layout/Sidebar";
import { createClient } from "@/utils/supabase/server";
import { connection } from "next/server";

type KidRow = {
  id: string;
  full_name: string;
  birth_date: string;
  allergy_tags: string[];
  medical_notes: string | null;
  room_id: string;
};

// The list depends on session cookies and today's date, so it cannot be
// prerendered. Blocking navigation is fine: there is no static shell to show.
export const instant = false;

const currentUser = {
  name: "Caro Giménez",
  role: "Maestra · Soles",
  avatarLetter: "C",
};

export default async function KidsPage() {
  // Ages are relative to today, so this page must render per request.
  await connection();

  const supabase = await createClient();

  const [{ data: rooms }, { data: children }, { data: parentLinks }] =
    await Promise.all([
      supabase.from("rooms").select("id, name").order("name"),
      supabase
        .from("children")
        .select("id, full_name, birth_date, allergy_tags, medical_notes, room_id")
        .eq("status", "active")
        .order("full_name"),
      supabase.from("parent_children").select("child_id"),
    ]);

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const roomList: Room[] = rooms ?? [];
  const defaultRoomId =
    roomList.find((room) => room.name === "Soles")?.id ??
    roomList[0]?.id ??
    "";

  const parentsByChild = new Map<string, number>();
  for (const link of parentLinks ?? []) {
    parentsByChild.set(link.child_id, (parentsByChild.get(link.child_id) ?? 0) + 1);
  }

  const kids: Kid[] = (children ?? []).map((kid: KidRow) => ({
    id: kid.id,
    fullName: kid.full_name,
    birthDate: kid.birth_date,
    allergyTags: kid.allergy_tags ?? [],
    medicalNotes: kid.medical_notes ?? "",
    roomId: kid.room_id,
    parentsCount: parentsByChild.get(kid.id) ?? 0,
  }));

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        background: "#F6ECDF",
      }}
    >
      <Sidebar
        roomName="Sala Soles"
        user={{ ...currentUser, logoutHref: "/auth/signout" }}
        activeItem="kids"
      />

      <main
        style={{
          flex: 1,
          minWidth: 0,
          height: "100vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            maxWidth: 880,
            width: "100%",
            margin: "0 auto",
            padding: "34px 40px 80px",
          }}
        >
          <KidsHeader rooms={roomList} defaultRoomId={defaultRoomId} />

          <KidsBoard rooms={roomList} kids={kids} today={today} />
        </div>
      </main>
    </div>
  );
}

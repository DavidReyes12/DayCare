import KidsBoard from "@/components/kids/KidsBoard";
import type { Kid, Room } from "@/components/kids/KidsBoard";
import KidsHeader from "@/components/kids/KidsHeader";
import Sidebar from "@/components/layout/Sidebar";
import { createClient } from "@/utils/supabase/server";
import { io } from "next/cache";

type KidRow = {
  id: string;
  full_name: string;
  birth_date: string;
  allergy_tags: string[];
  room_id: string;
};

const currentUser = {
  name: "Caro Giménez",
  role: "Maestra · Soles",
  avatarLetter: "C",
};

export default async function KidsPage() {
  const supabase = await createClient();

  const [{ data: rooms }, { data: children }] = await Promise.all([
    supabase.from("rooms").select("id, name").order("name"),
    supabase
      .from("children")
      .select("id, full_name, birth_date, allergy_tags, room_id")
      .eq("status", "active")
      .order("full_name"),
  ]);

  // Ages are relative to today, so this page must render per request.
  await io();

  const roomList: Room[] = rooms ?? [];
  const kids: Kid[] = (children ?? []).map((kid: KidRow) => ({
    id: kid.id,
    fullName: kid.full_name,
    birthDate: kid.birth_date,
    allergyTags: kid.allergy_tags ?? [],
    roomId: kid.room_id,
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
          <KidsHeader />

          <KidsBoard rooms={roomList} kids={kids} />
        </div>
      </main>
    </div>
  );
}

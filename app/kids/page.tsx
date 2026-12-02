import KidCard from "@/components/kids/KidCard";
import KidsHeader from "@/components/kids/KidsHeader";
import KidsRoomDivider from "@/components/kids/KidsRoomDivider";
import KidsSearchBar from "@/components/kids/KidsSearchBar";
import Sidebar from "@/components/layout/Sidebar";
import { createClient } from "@/utils/supabase/server";
import { kidAge, kidAvatar } from "@/utils/kids";
import { io } from "next/cache";

type Room = {
  id: string;
  name: string;
};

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
  const kids: KidRow[] = children ?? [];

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

          <KidsSearchBar />

          {roomList.map((room) => {
            const roomKids = kids.filter((kid) => kid.room_id === room.id);

            return (
              <section key={room.id} style={{ marginBottom: 26 }}>
                <KidsRoomDivider
                  roomLabel={`SALA ${room.name.toUpperCase()}`}
                  kidCount={roomKids.length}
                />

                {roomKids.length === 0 ? (
                  <p
                    style={{
                      margin: 0,
                      padding: "14px 16px",
                      color: "#A89A8B",
                      fontSize: 14,
                    }}
                  >
                    Aún no hay niños en esta sala
                  </p>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, 1fr)",
                      gap: 14,
                    }}
                  >
                    {roomKids.map((kid) => {
                      const avatar = kidAvatar(kid.full_name);
                      const allergy = kid.allergy_tags[0];

                      return (
                        <KidCard
                          key={kid.id}
                          id={kid.id}
                          name={kid.full_name}
                          avatarLetter={avatar.avatarLetter}
                          avatarBg={avatar.avatarBg}
                          avatarColor={avatar.avatarColor}
                          meta={`${kidAge(kid.birth_date)} años`}
                          badge={
                            allergy
                              ? {
                                  label: allergy.toUpperCase(),
                                  variant: "allergy",
                                }
                              : undefined
                          }
                        />
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </main>
    </div>
  );
}

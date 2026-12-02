"use client";

import KidCard from "@/components/kids/KidCard";
import KidsRoomDivider from "@/components/kids/KidsRoomDivider";
import KidsSearchBar from "@/components/kids/KidsSearchBar";
import { kidAge, kidAvatar } from "@/utils/kids";

export type Room = { id: string; name: string };

export type Kid = {
  id: string;
  fullName: string;
  birthDate: string;
  allergyTags: string[];
  roomId: string;
};

type KidsBoardProps = {
  rooms: Room[];
  kids: Kid[];
  today: string;
};

export default function KidsBoard({ rooms, kids, today }: KidsBoardProps) {
  return (
    <>
      <KidsSearchBar />

      {rooms.map((room) => {
        const roomKids = kids.filter((kid) => kid.roomId === room.id);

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
                  const avatar = kidAvatar(kid.fullName);
                  const allergy = kid.allergyTags[0];

                  return (
                    <KidCard
                      key={kid.id}
                      id={kid.id}
                      name={kid.fullName}
                      avatarLetter={avatar.avatarLetter}
                      avatarBg={avatar.avatarBg}
                      avatarColor={avatar.avatarColor}
                      meta={`${kidAge(kid.birthDate, today)} años`}
                      badge={
                        allergy
                          ? { label: allergy.toUpperCase(), variant: "allergy" }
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
    </>
  );
}

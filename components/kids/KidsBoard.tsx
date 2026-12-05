"use client";

import KidCard from "@/components/kids/KidCard";
import KidsRoomDivider from "@/components/kids/KidsRoomDivider";
import KidsSearchBar from "@/components/kids/KidsSearchBar";
import AddKidModal from "@/components/kids/AddKidModal";
import type { KidInitialValues } from "@/components/kids/AddKidModal";
import { kidAge, kidAvatar } from "@/utils/kids";
import { useState } from "react";

export type Room = { id: string; name: string };

export type Kid = {
  id: string;
  fullName: string;
  birthDate: string;
  allergyTags: string[];
  medicalNotes: string;
  roomId: string;
  parentsCount: number;
};

type KidsBoardProps = {
  rooms: Room[];
  kids: Kid[];
  today: string;
};

const normalizeName = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export default function KidsBoard({ rooms, kids, today }: KidsBoardProps) {
  const [editingKid, setEditingKid] = useState<Kid | null>(null);
  const [query, setQuery] = useState("");

  const normalizedQuery = normalizeName(query.trim());
  const filteredKids = normalizedQuery
    ? kids.filter((kid) => normalizeName(kid.fullName).includes(normalizedQuery))
    : kids;

  const initialValues: KidInitialValues | undefined = editingKid
    ? {
        fullName: editingKid.fullName,
        birthDate: editingKid.birthDate,
        roomId: editingKid.roomId,
        allergies: editingKid.allergyTags.join(", "),
        medicalNotes: editingKid.medicalNotes,
      }
    : undefined;

  return (
    <>
      <KidsSearchBar onChange={setQuery} />

      {rooms.map((room) => {
        const roomKids = filteredKids.filter((kid) => kid.roomId === room.id);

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
                      meta={`${kidAge(kid.birthDate, today)} años · ${kid.parentsCount} ${
                        kid.parentsCount === 1
                          ? "padre vinculado"
                          : "padres vinculados"
                      }`}
                      badge={
                        allergy
                          ? { label: allergy.toUpperCase(), variant: "allergy" }
                          : undefined
                      }
                      onEdit={() => setEditingKid(kid)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        );
      })}

      {editingKid ? (
        <AddKidModal
          rooms={rooms}
          defaultRoomId={editingKid.roomId}
          kidId={editingKid.id}
          initialValues={initialValues}
          onClose={() => setEditingKid(null)}
        />
      ) : null}
    </>
  );
}

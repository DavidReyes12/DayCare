import AddKidButton from "@/components/kids/AddKidButton";

type KidsHeaderProps = {
  rooms: { id: string; name: string }[];
  defaultRoomId: string;
};

export default function KidsHeader({ rooms, defaultRoomId }: KidsHeaderProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "space-between",
        gap: 16,
        marginBottom: 22,
      }}
    >
      <div>
        <div
          style={{
            fontSize: 12.5,
            fontWeight: 800,
            letterSpacing: ".8px",
            color: "#D9583C",
            marginBottom: 4,
          }}
        >
          GESTIÓN
        </div>
        <h1
          style={{
            fontFamily: "Fredoka",
            fontWeight: 600,
            fontSize: 30,
            margin: 0,
            color: "#3F362E",
          }}
        >
          Niños
        </h1>
      </div>
      <AddKidButton rooms={rooms} defaultRoomId={defaultRoomId} />
    </div>
  );
}

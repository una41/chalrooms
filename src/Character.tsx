import { OriginalArt } from "./OriginalArt";
export function Character({ female = false }: { female?: boolean }) {
  return (
    <OriginalArt
      name={female ? "girl" : "boy"}
      label={female ? "여자 캐릭터" : "남자 캐릭터"}
    />
  );
}

/** 학습자 ID 버튼: 누르면 그 학습자 화면으로 바뀐다 */
export function LearnerLink({
  id,
  onPick,
}: {
  id: string;
  onPick: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(id)}
      className="min-h-7 border-0 bg-transparent p-0 font-semibold text-foreground underline decoration-zinc-300 underline-offset-[3px] hover:text-primary hover:decoration-current"
    >
      {id}
    </button>
  );
}

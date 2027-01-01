/** A shortcut such as "Mod Shift P", drawn as separate keys. */
export default function Keys({ keys }: { keys: string }) {
  return (
    <span className="inline-flex gap-1 whitespace-nowrap">
      {keys.split(" ").map((key) => (
        <kbd key={key} className="rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-xs text-white">
          {key}
        </kbd>
      ))}
    </span>
  );
}

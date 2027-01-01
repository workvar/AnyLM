// Collects command output without letting a chatty process fill memory. Keeps
// the start and the end, because build and test errors are usually last.
const HEAD_CHARS = 6000;
const TAIL_CHARS = 12_000;

function createOutputBuffer() {
  let head = "";
  let tail = "";
  let dropped = 0;

  return {
    add(text: string): void {
      const room = HEAD_CHARS - head.length;
      if (room > 0) {
        head += text.slice(0, room);
        text = text.slice(room);
      }
      tail += text;
      if (tail.length > TAIL_CHARS) {
        dropped += tail.length - TAIL_CHARS;
        tail = tail.slice(-TAIL_CHARS);
      }
    },
    text(): string {
      const middle = dropped ? `\n…(${dropped} characters left out)…\n` : "";
      return (head + middle + tail).trim();
    },
  };
}

export { createOutputBuffer };

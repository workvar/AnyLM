import Image from "next/image";
import DownloadButton from "@/components/download/DownloadButton";
import { REPO_URL } from "@/lib/config";
import type { Release } from "@/lib/releases";

export default function Hero({ release }: { release: Release | null }) {
  return (
    <section className="px-6 pb-12 pt-28 sm:pt-32">
      <div className="mx-auto max-w-6xl">
        <h1 className="font-display max-w-4xl text-balance text-4xl font-semibold tracking-tight text-white sm:text-6xl">
          The AI code editor that runs on your machine
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[var(--color-mist)]">
          AnyLM is a free, open source development IDE built on Ollama. Models read your project, write
          code, run it and test it in a browser, and your code never leaves your computer to get there.
        </p>
        <div className="mt-8 flex flex-wrap items-start gap-3">
          <DownloadButton release={release} />
          <a href={REPO_URL} target="_blank" rel="noreferrer" className="btn-ghost">
            View the source
          </a>
        </div>
        <Image
          src="/screenshots/editor.webp"
          alt="AnyLM with a project open: the file explorer, pricing.ts in the editor with AI-written lines marked, and a chat beside it"
          width={2160}
          height={1310}
          priority
          sizes="(min-width: 1152px) 1152px, 100vw"
          className="mt-14 h-auto w-full rounded-lg border border-white/10"
        />
        <p className="mt-3 text-sm text-[var(--color-mist)]">
          The purple bar marks lines a model wrote. Shown with a sample project.
        </p>
      </div>
    </section>
  );
}

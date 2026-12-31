interface Template extends ProjectTemplate {
  /** File contents by path. {{name}} becomes a package-safe project name. */
  files: Record<string, string>;
}
export type { Template };

// What a Dev tools handler receives, and the shape of a module's handlers.
interface DevContext {
  project: Project;
  /** The project's folder; exists on disk. */
  root: string;
  progress: (scope: string, text: string, done?: number, total?: number) => void;
}

type DevHandler<K extends DevMethod> = (
  context: DevContext,
  args: DevMethods[K]["args"]
) => DevMethods[K]["result"] | Promise<DevMethods[K]["result"]>;

type DevHandlers = { [K in DevMethod]?: DevHandler<K> };

export type { DevContext, DevHandlers };

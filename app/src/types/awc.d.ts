// The package's own types need a newer module resolution than this project uses.
declare module "@awc-ui/core/components/*" {
  export const defineCustomElement: () => void;
}

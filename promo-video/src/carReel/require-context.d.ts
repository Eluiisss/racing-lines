// Rspack/webpack `require.context`: bundles every file matching `filter` under `directory` at build
// time (the site's car records). Not available in plain Node.
declare namespace NodeJS {
  interface Require {
    context(
      directory: string,
      useSubdirectories: boolean,
      filter: RegExp,
    ): {
      keys(): string[];
      (id: string): unknown;
    };
  }
}

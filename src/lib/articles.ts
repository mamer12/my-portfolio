/** The facts of the articles. Their words are in components/articles, in English only. Pure, so the tests can load it. */
export interface Article {
  readonly path: `/writing/${string}`;
  readonly title: string;
  /** For search engines and shared links. */
  readonly description: string;
  /** ISO date. */
  readonly published: string;
  readonly picture: { readonly src: string; readonly alt: string; readonly width: number; readonly height: number };
  /** 1200 by 630, as a JPEG: some sites show no other kind. */
  readonly share: string;
  readonly repo: string;
}

export const articles = {
  devFactory: {
    path: "/writing/dev-factory",
    title: "Silence is not “finished”: what I learned building a dashboard for AI coding agents",
    description: "Dev Factory shows AI coding agents as people at work in a 3D town. The hard part was not the 3D. It was telling the truth about who is done.",
    published: "2026-12-31",
    picture: { src: "/work/dev-factory-town.webp", alt: "The Dev Factory town seen from above, with one building for each project", width: 1200, height: 750 },
    share: "/work/dev-factory-share.jpg",
    repo: "https://github.com/mamer12/dev-factory",
  },
} as const satisfies Record<string, Article>;

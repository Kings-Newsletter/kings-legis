export type Metadata = Record<string, any>;
export namespace MetadataRoute {
  export type Sitemap = Array<{ url: string; lastModified?: Date; changeFrequency?: string; priority?: number }>;
}
export type Viewport = { themeColor?: string };

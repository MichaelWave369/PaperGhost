export type PublicationFormat = 'pdf' | 'epub' | 'cbz' | 'markdown' | 'text' | 'image';
export type PageSkin = 'book' | 'newspaper' | 'magazine' | 'comic' | 'archive';

export interface ReadingBookmark {
  id: string;
  page: number;
  locator?: string;
  label: string;
  createdAt: string;
}

export interface Publication {
  id: string;
  title: string;
  fileName: string;
  format: PublicationFormat;
  size: number;
  hash: string;
  importedAt: string;
  updatedAt: string;
  page: number;
  locator?: string;
  comicDirection?: 'ltr' | 'rtl';
  comicSpread?: boolean;
  bookmarks?: ReadingBookmark[];
  skin: PageSkin;
}

export type ReadingAnchor =
  | { kind: 'page'; sourceSha256: string; page: number }
  | { kind: 'epub'; sourceSha256: string; cfi: string }
  | { kind: 'text'; sourceSha256: string; start: number; end: number; quote: string };

export interface PersonalNote {
  id: string;
  publicationId: string;
  text: string;
  createdAt: string;
  anchor?: ReadingAnchor;
}

export interface InkReceipt {
  id: string;
  publicationId: string;
  kind: 'import' | 'note' | 'export';
  sourceSha256: string;
  at: string;
  detail: string;
}

export const PAGE_SKINS: PageSkin[] = ['book', 'newspaper', 'magazine', 'comic', 'archive'];

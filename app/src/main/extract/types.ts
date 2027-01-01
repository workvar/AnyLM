// What every file reader returns: named sections of plain text.
type FileKind = "text" | "table" | "document" | "slides" | "pdf" | "image";

interface Section {
  /** Where this came from in the file, such as "Page 3"; may be empty. */
  label: string;
  text: string;
  /** Tables only: column headings, repeated in every chunk of the rows. */
  header?: string;
  /** Tables only: the spreadsheet row number of each line of `text`. */
  rowNumbers?: number[];
}

interface ExtractedFile {
  kind: FileKind;
  sections: Section[];
}

interface ExtractOptions {
  /** Model tried first when an image has to be described. */
  model?: string;
}

export type { FileKind, Section, ExtractedFile, ExtractOptions };

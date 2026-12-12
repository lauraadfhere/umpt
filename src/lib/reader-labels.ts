type Translator = (key: string, values?: Record<string, string | number>) => string;

/** Labels shared by the standalone reader page and the same-page modal launcher. */
export function bookReaderLabels(t: Translator, title: string) {
  return {
    backToBook: t("readerBack"),
    prevPage: t("readerPrev"),
    nextPage: t("readerNext"),
    pageOf: t("readerPageOf", { current: "{current}", total: "{total}" }),
    pagesOf: t("readerPagesOf", { from: "{from}", to: "{to}", total: "{total}" }),
    previewEnd: t("previewEnd"),
    buyNow: t("buyNow"),
    noBuyLink: t("noBuyLink"),
    fontIncrease: t("readerFontIncrease"),
    fontDecrease: t("readerFontDecrease"),
    noPreview: t("readerNoPreview"),
    pdfFrame: t("previewFrameTitle", { title }),
  };
}

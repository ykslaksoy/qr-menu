/** Hazır ürün görseli yüklenemezse kategori emojisi */
export function hazirGorselKategoriEmoji(kategori?: string): string {
  switch (kategori) {
    case "icecek":
      return "🥤";
    case "yemek":
      return "🍽️";
    case "tatli":
      return "🍰";
    default:
      return "🖼️";
  }
}
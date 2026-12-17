export function cardImage(scryfallId: string, size: 'normal' | 'large' | 'art_crop'): string {
  return `https://cards.scryfall.io/${size}/front/${scryfallId[0]}/${scryfallId[1]}/${scryfallId}.jpg`
}

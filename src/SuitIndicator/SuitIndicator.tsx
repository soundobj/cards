import { briscaDeck } from "../spanishDeck/games/brisca/brisca";
import type { BriscaCard } from "../spanishDeck/games/brisca/brisca";
import { suits } from "../spanishDeck/spanishDeck";
import "./SuitIndicator.css";

type SuitIndicatorProps = {
  gameSuitCard: BriscaCard;
};

export function SuitIndicator({ gameSuitCard }: SuitIndicatorProps) {
  const firstSuitCard = briscaDeck.find((card) => card.suit === gameSuitCard.suit);
  const suitName = suits.find((suit) => suit.id === gameSuitCard.suit)?.name;

  if (!firstSuitCard?.img) return null;

  return (
    <div
      aria-label={`${suitName ?? gameSuitCard.suit} is the game suit`}
      className="suit-indicator"
      role="img"
    >
      <img alt="" src={firstSuitCard.img} />
    </div>
  );
}

export default SuitIndicator;

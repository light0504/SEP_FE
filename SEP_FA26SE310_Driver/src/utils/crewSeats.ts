import type { CrewPassenger } from '../types/crew';

export function blocksBoarding(passenger: CrewPassenger, from: number, to: number) {
  const onBoard = passenger.status === 'CHECKED_IN' && !passenger.alightedAt;
  if (onBoard && passenger.alightingPosition <= from) return true;
  return (passenger.status === 'RESERVED' || onBoard)
    && passenger.boardingPosition < to && passenger.alightingPosition > from;
}

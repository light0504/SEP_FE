export interface PassengerEta {
  stopName: string;
  status: 'WAITING' | 'ARRIVED' | 'ESTIMATED' | 'UNAVAILABLE' | 'FINISHED';
  arrivalAt: string | null;
}

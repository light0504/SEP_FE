import type { ApiTrip } from './transport'

export interface CrewReport {
  reportId: number; tripId: number; tripCode: string; routeName: string; vehicle: string;
  reporter: string; reporterRole: string; category: string; priority: string; location: string; description: string;
  status: string; createdAt: string; resolution: string | null; resolvedBy: string | null; updatedAt: string | null;
  cancellationRequested: boolean; cancellationDecision: 'PENDING' | 'APPROVED' | 'DECLINED' | null;
  departureAt: string; tripStatus: ApiTrip['status']; executionStatus: ApiTrip['executionStatus'];
}

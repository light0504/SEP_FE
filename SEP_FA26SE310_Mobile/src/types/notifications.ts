export interface NotificationVersion {
  notificationId: number;
  createdAt: string;
}
export interface PassengerNotice extends NotificationVersion {
  message: string;
  tripId: number;
  semesterId: number;
  readAt: string | null;
}
export interface UnreadNotifications { unreadCount: number }

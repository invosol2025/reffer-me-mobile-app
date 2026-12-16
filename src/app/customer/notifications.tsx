import { Redirect } from 'expo-router';

// Notifications are deferred; keep old links within the customer workspace.
export default function NotificationsRoute() {
  return <Redirect href="/customer/overview" />;
}

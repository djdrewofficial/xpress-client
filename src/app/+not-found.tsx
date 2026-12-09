import { Redirect } from 'expo-router';

/** Unknown routes (including claimed https paths the app does not handle) go home. */
export default function NotFound() {
  return <Redirect href="/" />;
}

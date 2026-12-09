import { Stack } from 'expo-router';

import { JoinGate } from '@/components/JoinGate';
import { NotificationPopupHost } from '@/components/notifications/NotificationPopupHost';
import { PushRegistration } from '@/components/notifications/PushRegistration';
import { OnboardingGate } from '@/components/onboarding/OnboardingGate';
import { SocialPrompt } from '@/components/SocialPrompt';
import { StaffMfaRequiredHost } from '@/components/StaffMfaRequiredHost';
import { EventProvider } from '@/lib/events';

// Everyone enters through the planner tabs; staff without a chosen event are
// bounced to the events list from there. Pin it so adding /events can't change it.
export const unstable_settings = { initialRouteName: '(tabs)' };

export default function AppLayout() {
  return (
    <EventProvider>
      <JoinGate>
        <OnboardingGate>
          <Stack screenOptions={{ headerShown: false }} />
          {/* Push + popups only after sign-in (this layout is gated). */}
          <PushRegistration />
          <NotificationPopupHost />
          {/* Staff MFA gate from XOS /api/mobile/* (`code: "mfa_required"`). */}
          <StaffMfaRequiredHost />
          {/* Shows ~24h after first sign-in to collect IG/TikTok handles. */}
          <SocialPrompt />
        </OnboardingGate>
      </JoinGate>
    </EventProvider>
  );
}

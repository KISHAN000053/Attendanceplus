// App bootstrap: always open the home flow directly so startup never waits on onboarding or remote state.

import { Redirect } from "expo-router";

export default function Index() {
  return <Redirect href="/(tabs)/today" />;
}

export const ONBOARDING_STORAGE_KEY = "attendance_plus_onboarding_done";

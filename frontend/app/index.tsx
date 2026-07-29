// App bootstrap: routes to onboarding on first launch, else to the tabs.

import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { useTheme } from "@/src/theme/ThemeContext";
import { storage } from "@/src/utils/storage";

const ONBOARDING_KEY = "attendance_plus_onboarding_done";

export default function Index() {
  const { colors } = useTheme();
  const [ready, setReady] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    (async () => {
      const val = await storage.getItem<boolean>(ONBOARDING_KEY, false);
      setDone(val === true);
      setReady(true);
    })();
  }, []);

  if (!ready) {
    return (
      <View
        style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface }}
      >
        <ActivityIndicator color={colors.brandPrimary} />
      </View>
    );
  }

  return <Redirect href={done ? "/(tabs)/today" : "/onboarding/welcome"} />;
}

export const ONBOARDING_STORAGE_KEY = ONBOARDING_KEY;

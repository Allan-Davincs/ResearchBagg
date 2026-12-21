import { useEffect } from 'react';
import * as Google from 'expo-auth-session/providers/google';
import * as WebBrowser from 'expo-web-browser';

import { useSessionStore } from '@/store/session-store';

WebBrowser.maybeCompleteAuthSession();

const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const androidClientId = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID;
const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;

function configured(value: string | undefined) {
  return Boolean(value && !value.startsWith('replace-with-'));
}

export const googleSignInConfigured = configured(webClientId) || configured(androidClientId) || configured(iosClientId);

export function useGoogleSignIn(onSuccess: () => void) {
  const loginWithGoogle = useSessionStore((s) => s.loginWithGoogle);
  const [request, response, promptAsync] = Google.useIdTokenAuthRequest({
    clientId: configured(webClientId) ? webClientId : undefined,
    webClientId: configured(webClientId) ? webClientId : undefined,
    androidClientId: configured(androidClientId) ? androidClientId : undefined,
    iosClientId: configured(iosClientId) ? iosClientId : undefined,
  });

  useEffect(() => {
    if (response?.type !== 'success') return;
    const idToken = response.params.id_token ?? response.authentication?.idToken;
    if (!idToken) {
      useSessionStore.setState({ authError: 'Google did not return a sign-in token. Try again.' });
      return;
    }
    loginWithGoogle(idToken)
      .then(onSuccess)
      .catch(() => undefined);
  }, [response, loginWithGoogle, onSuccess]);

  return {
    ready: Boolean(request) && googleSignInConfigured,
    prompt: async () => {
      if (!googleSignInConfigured) {
        useSessionStore.setState({
          authError: 'Google sign-in is not configured for this app. Add the Google client IDs to Mobile-Ui/.env.',
        });
        return;
      }
      await promptAsync();
    },
  };
}

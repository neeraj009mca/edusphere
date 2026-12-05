import React, {useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import * as Auth from 'expo-auth-session';
import * as Browser from 'expo-web-browser';
import {cognitoLogoutUrl} from '../../packages/shared/logout';
import {MobileWorkspace} from './MobileWorkspace';

Browser.maybeCompleteAuthSession();

const managedLogout = process.env.EXPO_PUBLIC_COGNITO_LOGOUT_URL || '';
const issuer = process.env.EXPO_PUBLIC_OIDC_ISSUER || 'https://identity.example.invalid';
const api = process.env.EXPO_PUBLIC_API_URL || 'https://api.example.invalid';
const client = process.env.EXPO_PUBLIC_OIDC_CLIENT || 'edusphere-mobile';
const redirectUri = Auth.makeRedirectUri({scheme: 'edusphere', path: 'oauthredirect'});

function ActionButton({label, onPress, disabled = false}: {label: string; onPress: () => void; disabled?: boolean}) {
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.button, disabled && styles.disabled]}>
    <Text style={styles.buttonText}>{label}</Text>
  </Pressable>;
}

export default function App() {
  const [discovery,setDiscovery]=useState<Auth.DiscoveryDocument|null>(null);
  const [discoveryAttempt,setDiscoveryAttempt]=useState(0);
  const [authRequest, response, prompt] = Auth.useAuthRequest({
    clientId: client,
    redirectUri,
    scopes: (process.env.EXPO_PUBLIC_OIDC_SCOPE || 'openid profile').split(/\s+/),
    usePKCE: true,
    responseType: Auth.ResponseType.Code,
  }, discovery);
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [expires, setExpires] = useState(0);
  const seenCode = useRef('');
  useEffect(()=>{let active=true;setDiscovery(null);setError('');Auth.fetchDiscoveryAsync(issuer).then(d=>{if(active)setDiscovery(d)}).catch(()=>{if(active)setError('Cannot reach the identity server. Verify Keycloak, EXPO_PUBLIC_OIDC_ISSUER and emulator networking.');});return()=>{active=false}},[discoveryAttempt]);

  useEffect(() => {
    if (response?.type !== 'success' || !discovery || !authRequest?.codeVerifier) return;
    if (seenCode.current === response.params.code) return;
    seenCode.current = response.params.code;
    Auth.exchangeCodeAsync({
      clientId: client,
      code: response.params.code,
      redirectUri,
      extraParams: {code_verifier: authRequest.codeVerifier},
    }, discovery).then(result => {
      setToken(result.accessToken);
      setExpires(Date.now() + Math.max(1, (result.expiresIn ?? 300) - 5) * 1000);
      setError('');
    }).catch(() => setError('Sign-in failed. Check identity-provider configuration and try again.'));
  }, [response, discovery, authRequest]);

  useEffect(() => {
    if (!token || !expires) return;
    const timer = setTimeout(() => {
      setToken('');
      setExpires(0);
      setError('Your session expired. Sign in again.');
    }, Math.max(0, expires - Date.now()));
    return () => clearTimeout(timer);
  }, [token, expires]);

  async function signOut() {
    setToken('');
    setExpires(0);
    setError('');
    if (!managedLogout) return;
    setBusy(true);
    try {
      const url = cognitoLogoutUrl(managedLogout, client, redirectUri);
      const result = await Browser.openAuthSessionAsync(url, redirectUri);
      if (result.type !== 'success') setError('Local session cleared. Provider sign-out was not confirmed. Sign out in your browser before using a shared device.');
    } catch {
      setError('Local session cleared. Provider sign-out failed. Sign out in your browser before using a shared device.');
    } finally {
      setBusy(false);
    }
  }

  if (token) return <MobileWorkspace base={api} token={token} onSignOut={() => {void signOut()}}/>;

  return <ScrollView contentContainerStyle={styles.container}>
    <View style={styles.hero}>
      <View style={styles.logo}><Text style={styles.logoText}>E</Text></View>
      <View style={{flex: 1}}>
        <Text accessibilityRole="header" style={styles.title}>EduSphere</Text>
        <Text style={styles.subtitle}>Your school workspace</Text>
      </View>
    </View>
    {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    <ActionButton
      label={busy ? 'Signing in…' : 'Sign in securely'}
      disabled={!authRequest || busy}
      onPress={() => {setError('');setBusy(true);void prompt().catch(()=>setError('Unable to open sign-in. Check identity connectivity.')).finally(()=>setBusy(false))}}
    />
    {!discovery&&<ActionButton label="Retry identity connection" disabled={busy} onPress={()=>setDiscoveryAttempt(n=>n+1)}/>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: {padding: 24, paddingTop: 60, backgroundColor: '#f5f7fb', flexGrow: 1},
  hero: {flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18, padding: 18, borderRadius: 18, backgroundColor: '#13274a'},
  logo: {width: 49, height: 49, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#5340a0'},
  logoText: {fontSize: 17, fontWeight: '700', color: 'white'},
  title: {fontSize: 25, fontWeight: '700', color: 'white'},
  subtitle: {color: 'white', marginTop: 3},
  button: {backgroundColor: '#3155a6', padding: 12, borderRadius: 12, marginVertical: 4, alignItems: 'center'},
  buttonText: {color: 'white', fontWeight: '600'},
  disabled: {opacity: 0.5},
  error: {color: '#812519', marginVertical: 8},
});

/** Build a Cognito managed-login logout URL from trusted deployment configuration.
 * This clears the provider browser session, not all issued access tokens.
 */
export function cognitoLogoutUrl(endpoint:string,clientId:string,returnUri:string):string {
 const url=new URL(endpoint);
 if(url.protocol!=='https:'||url.pathname!=='/logout'||url.username||url.password||url.search||url.hash)throw new Error('Invalid managed logout endpoint');
 if(!/^[A-Za-z0-9_-]{1,128}$/.test(clientId))throw new Error('Invalid managed logout client');
 const redirect=new URL(returnUri);
 if(redirect.username||redirect.password||redirect.search||redirect.hash||!(redirect.protocol==='https:'||returnUri==='edusphere://oauthredirect'))throw new Error('Invalid sign-out return URI');
 url.searchParams.set('client_id',clientId);
 url.searchParams.set('logout_uri',returnUri);
 return url.toString();
}

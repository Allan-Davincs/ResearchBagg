# ResearchBag Mobile UI

ResearchBag is an Expo mobile app for university students and researchers. It includes:

- **Discover:** browse, read, save, comment on, share, and download published research.
- **Labs:** browse datasets and research information, and save Labs sources to a draft.
- **BagBox:** create private drafts, upload PDFs and supporting files, invite contributors, and publish.
- **Profile:** edit the profile, change the password, view saved items, and manage settings.

The app loads its data from the ResearchBag API in `../Bakend-Api`. The API is served through Nginx, and its routes start with `/api/v1`.

This guide covers installation from scratch, environment configuration, running on each device, Google sign-in, the PDF reader, success messages, and troubleshooting.

Backend setup is documented in [`../Bakend-Api/README.md`](../Bakend-Api/README.md).

## Requirements

| Requirement | Notes |
|---|---|
| Node.js | Node.js 22 or newer |
| npm | Installed with Node.js |
| ResearchBag API | Running and reachable through Nginx |
| Android | Android Studio emulator, a physical Android device, or a development build |
| iOS | iOS simulator on macOS, or a physical iPhone |
| Web | A desktop browser |

Check Node.js and npm:

```powershell
node -v
npm -v
```

## Project structure

```text
Mobile-Ui
├── .env                         Local public configuration
├── .env.example                 Template for mobile configuration
├── app.json                     Expo app name, scheme, Android package, and plugins
├── eas.json                     EAS build profiles
├── package.json
├── assets                       Images, icons, and videos
└── src
    ├── app                      Screens and navigation handled by Expo Router
    │   ├── (auth)               Welcome, sign-up, verification, login, password reset, profile setup
    │   ├── (tabs)/discover      Published research
    │   ├── (tabs)/labs          Labs datasets and research information
    │   ├── (tabs)/bagbox        Drafts, contributors, invitations, preview, publishing
    │   ├── (tabs)/profile       Profile, saved items, password, settings
    │   ├── pdf/[paperId].tsx    PDF reader
    │   ├── authors/[id].tsx     Author profile
    │   └── notifications.tsx    Notifications
    ├── components               Shared interface components, PDF viewer, success message
    ├── lib
    │   ├── api.ts               API client, stored tokens, and token refresh
    │   ├── google-auth.ts       Google sign-in
    │   ├── download-pdf.ts      PDF download
    │   └── pdfjs                Bundled PDF.js files used by the in-app reader
    ├── store
    │   ├── session-store.ts     Sign-in, account, and profile actions
    │   ├── app-store.ts         Research, drafts, Labs, comments, and saved items
    │   └── feedback-store.ts    Success messages
    ├── theme                    Colors, fonts, and spacing
    └── types                    Data models
```

## 1. Install dependencies

```powershell
cd D:\projects\ResearchBagg\Mobile-Ui
npm install
```

If installation fails with `unable to verify the first certificate`, use the Windows certificate store:

```powershell
$env:NODE_OPTIONS='--use-system-ca'
npm install
```

Install Expo packages with versions compatible with the installed Expo SDK using:

```powershell
npx expo install <package-name>
```

## 2. Start the API

The app needs the API. Follow `../Bakend-Api/README.md` to start PostgreSQL, Redis, the API, and Nginx.

Check the API from PowerShell:

```powershell
curl.exe http://localhost/health
curl.exe "http://localhost/api/v1/research?limit=1"
```

The health check returns:

```json
{"status":"ok","service":"researchbag-api"}
```

## 3. Create `Mobile-Ui/.env`

Copy the example:

```powershell
cd D:\projects\ResearchBagg\Mobile-Ui
Copy-Item .env.example .env
```

Open `.env` and set the values.

```env
# Base URL of the ResearchBag API, including /api/v1.
EXPO_PUBLIC_API_URL=http://localhost/api/v1

# Google OAuth client IDs.
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=<android-client-id>.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<ios-client-id>.apps.googleusercontent.com

# Public link used when sharing a paper.
EXPO_PUBLIC_SHARE_BASE_URL=https://researchbag.example
```

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_API_URL` | Address of the API, including `/api/v1` |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google web OAuth client ID |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | Google Android OAuth client ID |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google iOS OAuth client ID |
| `EXPO_PUBLIC_SHARE_BASE_URL` | Address placed in shared paper links |

Variables beginning with `EXPO_PUBLIC_` are included in the app and can be read by users. Put only public values here. Keep these values in `Bakend-Api/.env`:

- Google client secret
- Database connection string and password
- Supabase service role key
- Cloudflare R2 secret access key
- Resend API key
- Signing secrets

### Choose the API address

| Where the app runs | Through Nginx | Directly on the API |
|---|---|---|
| Web browser on this computer | `http://localhost/api/v1` | `http://localhost:4000/api/v1` |
| Android emulator | `http://10.0.2.2/api/v1` | `http://10.0.2.2:4000/api/v1` |
| iOS simulator | `http://localhost/api/v1` | `http://localhost:4000/api/v1` |
| Physical phone on the same Wi-Fi | `http://<computer-wi-fi-ip>/api/v1` | `http://<computer-wi-fi-ip>:4000/api/v1` |
| Production server | `https://api.your-domain.com/api/v1` | |

The Android emulator uses `10.0.2.2` to reach the computer. Inside the emulator, `localhost` refers to the emulator itself.

If `EXPO_PUBLIC_API_URL` is not set, the app uses `http://10.0.2.2/api/v1` on Android and `http://localhost/api/v1` on other platforms.

Find the computer's Wi-Fi address:

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object InterfaceAlias -eq 'Wi-Fi'
```

Example for a phone when the Wi-Fi address is `192.168.1.19`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.19/api/v1
```

The Wi-Fi address can change when the computer joins another network. Update `.env` if it changes.

After changing `.env`, stop Expo and start it again with the cache cleared:

```powershell
npx expo start -c
```

## 4. Run the app

```powershell
cd D:\projects\ResearchBagg\Mobile-Ui
npx expo start -c
```

In the Expo terminal:

| Key | Action |
|---|---|
| `a` | Open on the Android emulator |
| `w` | Open in the web browser |
| `i` | Open on the iOS simulator, on macOS |
| `r` | Reload the app |

You can also start a platform directly:

```powershell
npm run android
npm run web
npm run ios
```

### Android emulator

1. Install Android Studio.
2. Create and start a virtual device in **Device Manager**.
3. Set `EXPO_PUBLIC_API_URL=http://10.0.2.2/api/v1`.
4. Start Expo and press `a`.

### Physical Android phone with Expo Go

1. Install Expo Go on the phone.
2. Connect the phone and computer to the same Wi-Fi network.
3. Set `EXPO_PUBLIC_API_URL` to the computer's Wi-Fi address followed by `/api/v1`.
4. Start Expo and scan the QR code with Expo Go.

### Development build

Google sign-in on Android should be tested with a development build that uses the package name `tz.researchbag.app`.

Build an installable Android APK with the preview profile in `eas.json`:

```powershell
cd D:\projects\ResearchBagg\Mobile-Ui
npx eas-cli build -p android --profile preview
```

Build a production Android App Bundle:

```powershell
npx eas-cli build -p android --profile production
```

### Web

```powershell
npx expo start --web
```

The web app runs at `http://localhost:8081` by default. That origin is included in the API's default `CORS_ORIGINS`.

## 5. Connect a physical phone to the API

1. Connect the phone and the computer to the same Wi-Fi network.
2. Start Nginx and the API.
3. On the phone browser, open `http://<computer-wi-fi-ip>/health`.
4. Confirm that it shows `{"status":"ok","service":"researchbag-api"}`.
5. Put `http://<computer-wi-fi-ip>/api/v1` in `EXPO_PUBLIC_API_URL`.
6. Restart Expo with `npx expo start -c`.

If the health page does not open on the phone, allow inbound TCP port 80 in Windows Firewall. Run PowerShell as Administrator:

```powershell
New-NetFirewallRule -DisplayName "ResearchBag Nginx" -Direction Inbound -Protocol TCP -LocalPort 80 -Action Allow
```

If the app connects directly to port 4000, allow port 4000 as well.

## 6. Accounts and sign-in

### Sign up with email

1. Open the sign-up screen and enter a name, email, and password.
2. The API sends a 6-digit verification code to the email address.
3. Enter the code on the verification screen.
4. When the code is accepted, the app shows **Email verified** with a check mark.
5. Select **Continue to profile setup**.
6. Complete the researcher profile, or select **Skip**.

If the code does not arrive, select **Resend** after the countdown ends. The screen confirms that a new code was sent.

During API development with `EMAIL_DRIVER=log`, the verification code is printed in the API log:

```powershell
wsl -d Ubuntu -u root -- journalctl -u researchbag-api -f
```

### Sign in

Sign in with the email or username and password. The app shows **Signed in successfully.**

### Password reset

On the login screen, select **Forgot password?** and enter the account email. The app confirms that a reset link has been sent if the email is registered.

### Guest access

Guests can browse Discover and Labs and read published PDFs inside the app. Saving, commenting, downloading, and BagBox ask the guest to sign in or create an account.

## 7. Google sign-in

The app requests a Google ID token and sends it to `POST /api/v1/auth/google`. The API verifies the token.

1. Create the Google OAuth clients as described in the Google sign-in section of `../Bakend-Api/README.md`.
2. Add the client IDs to `Mobile-Ui/.env`:

   ```env
   EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=<web-client-id>.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=<android-client-id>.apps.googleusercontent.com
   EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=<ios-client-id>.apps.googleusercontent.com
   ```

3. Add the same client IDs to `Bakend-Api/.env` as `GOOGLE_WEB_CLIENT_ID`, `GOOGLE_ANDROID_CLIENT_ID`, and `GOOGLE_IOS_CLIENT_ID`.
4. Restart the API.
5. Restart Expo with `npx expo start -c`.
6. Select **Sign in with Google** or **Sign up with Google**.

The Android OAuth client must use:

- Package name: `tz.researchbag.app`
- SHA-1 fingerprint of the certificate that signs the installed Android app

Read the SHA-1 fingerprint of the Windows debug keystore:

```powershell
& "D:\AndroidStudio\jbr\bin\keytool.exe" -list -v -keystore "$env:USERPROFILE\.android\debug.keystore" -alias androiddebugkey -storepass android -keypass android
```

The debug keystore fingerprint on this computer is:

```text
96:7D:FA:EF:4D:04:CA:75:02:27:A2:9E:EE:BB:0C:EF:F5:FE:51:35
```

For an EAS build:

```powershell
npx eas-cli credentials -p android
```

## 8. PDF reader

Open a published paper in Discover and select **Read**.

- On Android and iOS, the PDF is displayed inside the app.
- The reader shows **Page X of Y**.
- Use the previous and next arrow buttons to change pages.
- Pinch to zoom.
- **Open in browser** opens the PDF outside the app.
- On the web, the PDF is shown with the browser's PDF viewer.

The reader downloads the PDF through a short-lived viewing link from the API and renders it with PDF.js inside the app.

**Download** requires sign-in. On Android and iOS, the app downloads the PDF to the device and opens the share options so the file can be saved. The app then shows a success message.

## 9. Success messages

A green message with a check mark appears near the bottom of the screen after successful actions. It disappears after a few seconds. Tap it to dismiss it sooner.

| Action | Message |
|---|---|
| Sign in with email | Signed in successfully. |
| Sign in with Google | Signed in with Google successfully. |
| Resend verification code | A new verification code was sent to your email. |
| Complete profile setup | Your profile is set up. Welcome to ResearchBag. |
| Update profile | Profile updated successfully. |
| Change password | Password updated successfully. |
| Request password reset | If that email is registered, a reset link has been sent. |
| Create draft | New draft created. |
| Upload main PDF | Main PDF uploaded successfully. |
| Upload supporting file | Supporting file uploaded successfully. |
| Resolve edit conflict | Edit conflict resolved. |
| Publish paper | Paper published successfully. |
| Unpublish paper | Paper unpublished. It is back in your drafts. |
| Send invitation | Invitation sent successfully. |
| Accept invitation | Invitation accepted successfully. |
| Decline invitation | Invitation declined. |
| Revoke invitation | Invitation revoked. |
| Update contributor permissions | Contributor permissions updated. |
| Remove contributor | Contributor removed from the draft. |
| Accept author credit | Author credit accepted successfully. |
| Post comment | Comment posted successfully. |
| Post reply | Reply posted successfully. |
| Save paper | Paper saved successfully. |
| Save Labs item | Labs item saved successfully. |
| Remove saved item | Removed from saved items. |
| Add Labs source to draft | Labs source added to your draft. |
| Submit report | Report submitted successfully. |
| Copy share link | Link copied successfully. |
| Download PDF on Android or iOS | PDF downloaded. You can save it from the share options. |
| Download PDF on the web | Download started. |

Email verification also has its own success screen titled **Email verified**.

Draft editing shows its save state in the draft screen as **Saving...**, **Saved just now**, or **Offline, will sync**.

## 10. App screens

| Area | Screens |
|---|---|
| Authentication | Welcome, sign up, verify email, log in, forgot password, profile setup |
| Discover | Published research list, search, filters, research details, comments |
| PDF | In-app PDF reader |
| Labs | Labs list, search, dataset details, Labs paper details |
| BagBox | Draft list, draft editor, contributors, invitations, preview and publishing, published papers |
| Profile | Profile, edit profile, change password, saved items, settings |
| Other | Author profile, notifications |

## 11. Build checks

```powershell
cd D:\projects\ResearchBagg\Mobile-Ui
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

Create an Android JavaScript bundle to check that the app can be bundled:

```powershell
npx expo export --platform android --output-dir .expo/android-export
```

## Troubleshooting

| Problem | How to check | Fix |
|---|---|---|
| Lists are empty or the app says data could not be loaded | `curl.exe http://localhost/health` | Start the API and Nginx. See `../Bakend-Api/README.md`. |
| Android emulator cannot reach the API | `EXPO_PUBLIC_API_URL` | Use `http://10.0.2.2/api/v1`. |
| Physical phone cannot reach the API | Open `http://<computer-wi-fi-ip>/health` in the phone browser | Use the Wi-Fi address in `EXPO_PUBLIC_API_URL`, use the same Wi-Fi network, and allow inbound TCP port 80 in Windows Firewall. |
| API requests return `404` | API address | End `EXPO_PUBLIC_API_URL` with `/api/v1`. |
| API requests return `502 Bad Gateway` | API service | Start or restart `researchbag-api` in Ubuntu and check its log. |
| Web app requests fail with a CORS error | API `CORS_ORIGINS` | Add the web app origin, such as `http://localhost:8081`, to `CORS_ORIGINS` in `Bakend-Api/.env`, then restart the API. |
| Changes in `.env` do not appear | Expo startup | Stop Expo and run `npx expo start -c`. |
| `npm install` fails with a certificate error | npm output | Set `$env:NODE_OPTIONS='--use-system-ca'` and install again. |
| Expo Go cannot open the project | Expo Go version | Update Expo Go so it supports the Expo SDK used by the project, or use a development build. |
| Google sign-in says it is not configured | `Mobile-Ui/.env` | Add the Google client IDs and restart Expo with `-c`. |
| Google sign-in fails on Android | Google Cloud Android client | Use package name `tz.researchbag.app` and the SHA-1 fingerprint of the installed app. Test with a development build. |
| Google sign-in fails because the API cannot verify it | `Bakend-Api/.env` | Add the same client IDs to the API and restart it. |
| Verification code does not arrive | API email settings | Configure Resend on the API. During development, set `EMAIL_DRIVER=log` and read the code from the API log. |
| Verification code is rejected | Code and time | Enter the latest code. Use **Resend** to request a new code if it expired. |
| PDF does not open | Paper file and API storage | Confirm that the paper has a PDF and that Cloudflare R2 or local storage is configured on the API. |
| PDF link fails on a phone when local storage is used | API `API_PUBLIC_URL` | Set `API_PUBLIC_URL` to the address the phone uses to reach the API. |
| Download asks the user to sign in | Account state | Sign in. Downloads require an account. |
| Upload fails | File size and API storage | Keep files within `MAX_UPLOAD_BYTES`, and check the API storage configuration. |
| Publishing is blocked | Draft readiness checklist | Add the title, abstract, main PDF, and at least one tag. Confirm authorship and resolve contributor credits. |
| Session ends unexpectedly | Sign-in state | Sign in again. Refresh tokens rotate, and reuse of an old refresh token ends the sessions. |
| TypeScript reports errors in existing screens | `npx tsc --noEmit` | Review the listed files. Earlier checks reported type errors in `src/app/(auth)/welcome.tsx`, `src/app/(tabs)/_layout.tsx`, `src/app/(tabs)/discover/[paperId].tsx`, `src/components/paper-engagement.tsx`, and `src/components/settings-popup.tsx`. |

## Stop the app

In the Expo terminal, press `Ctrl+C`.

To stop the backend services, follow the stop section in `../Bakend-Api/README.md`.

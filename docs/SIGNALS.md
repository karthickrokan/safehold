# Device signals: what's simulated and what a real bank SDK would use

The `/scenario` page (and the toggles above `/demo`) **stands in for the bank's Android safety SDK**. In production, these signals would be read on the phone by the bank's own app, turned into yes/no risk flags on the device, and sent to the bank **signed with a Play Integrity token**, never through an open endpoint like the demo's `POST /api/signals` (which only works when `DEMO_MODE=true`).

Only flags leave the phone. Never phone numbers, contacts, call logs, screen contents or app lists. See `PRIVACY.md`.

**How this was checked:** each API below was checked on 13 Dec 2026 against the official pages on developer.android.com. Anything the official page did **not** state is marked **⚠ unconfirmed**. Please double-check those points before claiming them in Q&A.

---

## Summary

| SafeHold signal (demo) | Points | Real Android source | Confidence |
|---|---|---|---|
| On a call with an unknown number for > 20 min | +30 | `TelephonyCallback.CallStateListener` (call state) + the app's own timer; "unknown" from a contacts lookup or `CallScreeningService` | Call state: ✅ confirmed. "Unknown number": ⚠ needs extra permissions or a role, see below |
| Screen being shared or recorded | +25 | Android 15 `WindowManager.addScreenRecordingCallback`; Android 14 `Activity.ScreenCaptureCallback` (screenshots only); Play Integrity `appAccessRiskVerdict` = `…_CAPTURING` | ✅ API names confirmed; ⚠ whether casting / MediaProjection sharing is covered by the recording callback is not stated |
| Sideloaded app with accessibility access | +25 | `AccessibilityManager.getEnabledAccessibilityServiceList(int)` + `PackageManager.getInstallSourceInfo(String)`; Play Integrity `appAccessRiskVerdict` = `UNKNOWN_CONTROLLING` | ✅ confirmed |
| No signals received | +15 | Missing or invalid Play Integrity token / SDK did not report | ✅ design choice (fail closed) |

---

## 1. Call state: "on a call with an unknown number for more than 20 minutes"

**Confirmed (developer.android.com/reference/android/telephony/TelephonyCallback.CallStateListener):**
- `TelephonyCallback.CallStateListener` → `onCallStateChanged(int state)` with `TelephonyManager.CALL_STATE_IDLE`, `CALL_STATE_RINGING` and `CALL_STATE_OFFHOOK`.
- Requires the `READ_PHONE_STATE` permission.
- It **does not give the phone number.** It only reports the state.

**How the SDK would use it:** start a timer at `CALL_STATE_OFFHOOK` and stop it at `CALL_STATE_IDLE`. Report "on a call for N minutes" when the customer opens a payment screen.

**"Unknown number":** ⚠ **unconfirmed / needs design work.** The call-state callback doesn't include the number. Options, each with trade-offs:
- `CallScreeningService` (requires the user to grant the call-screening role to the bank app; it sees incoming call details), or
- reading the number with call-log permission and checking it against contacts (`READ_CALL_LOG` + `READ_CONTACTS`). These are sensitive permissions that Google Play restricts; a bank would need a policy exception.
- Simplest privacy-friendly option: treat **any** call longer than 20 minutes during a payment as the signal, and drop "unknown". This is likely what we would ship first.

**Also relevant ⚠ unconfirmed for this doc:** Google has announced in-call scam protections in recent Android versions and Google Play services (e.g. warnings when screen sharing a banking app during a call with an unknown contact, and blocking sideloading or new accessibility grants during calls). We did not verify the exact versions or countries, so we don't claim them. They point in the same direction as SafeHold.

## 2. Screen being shared or recorded

**Confirmed (developer.android.com/about/versions/15/features, section "Screen recording detection"):**
- Android 15 adds `WindowManager.addScreenRecordingCallback(Executor, Consumer<Integer>)` and `removeScreenRecordingCallback(...)`.
- The callback reports transitions between visible and not visible in a screen recording, e.g. `SCREEN_RECORDING_STATE_VISIBLE`. The app counts as visible when its activities are being recorded.
- ⚠ **Permission not stated on that page.** (We believe it is `DETECT_SCREEN_RECORDING`, an install-time permission, but we did not confirm this on the official page.)
- ⚠ **Not stated** whether screen *sharing / casting* through MediaProjection (as used by video-call apps) triggers the callback. The page only describes recording. Test on a device before claiming it.

**Confirmed (developer.android.com/about/versions/14/features/screenshot-detection):**
- Android 14: `Activity.ScreenCaptureCallback`, registered with `registerScreenCaptureCallback(Executor, callback)` in `onStart()` and removed in `onStop()`. Install-time permission `android.permission.DETECT_SCREEN_CAPTURE`.
- It detects **screenshots** taken with the hardware button combination only, not ongoing sharing. Useful as a weak extra signal only.

**Strongest option, confirmed (developer.android.com/google/play/integrity/verdicts):** Play Integrity's `environmentDetails.appAccessRiskVerdict.appsDetected` can include `KNOWN_CAPTURING` / `UNKNOWN_CAPTURING` (apps that may be capturing the screen). This is opt-in in the Play Console. It needs Play Integrity library 1.4.0+ for standard requests and Android 6 (API 23)+, so it also covers phones older than Android 15.

**Also used today by Indian bank apps (not an API call):** `FLAG_SECURE` on payment screens makes them appear black in recordings and casts. That protects the *content* but doesn't tell the bank that someone is watching, which is why SafeHold wants the detection signal as well.

## 3. Sideloaded app with accessibility access

Remote-access and screen-reader malware abuses Android accessibility services to read and tap the screen.

**Confirmed (developer.android.com/reference/android/view/accessibility/AccessibilityManager):**
- `getEnabledAccessibilityServiceList(int feedbackTypeFlags)` returns `List<AccessibilityServiceInfo>` for **enabled** services (pass e.g. `AccessibilityServiceInfo.FEEDBACK_ALL_MASK`).
- `getInstalledAccessibilityServiceList()` lists installed (not necessarily enabled) services.

**Confirmed (developer.android.com/reference/android/content/pm/InstallSourceInfo):**
- `PackageManager.getInstallSourceInfo(String packageName)` returns `InstallSourceInfo` with `getInstallingPackageName()`, `getInitiatingPackageName()`, `getOriginatingPackageName()` and `getPackageSource()` (values `PACKAGE_SOURCE_STORE`, `_LOCAL_FILE`, `_DOWNLOADED_FILE`, `_OTHER`, `_UNSPECIFIED`).
- ⚠ API level for `getPackageSource()` was not confirmed in our check (we believe `getInstallSourceInfo` is API 30 and `getPackageSource` API 33).

**Rule:** an enabled accessibility service whose app was **not** installed by a known store (`getInstallingPackageName()` isn't `com.android.vending` or an OEM store) → flag `sideloadedAccessibilityApp = true`.

**Note ⚠:** on Android 11+, package visibility limits which other apps a bank app can see; it may need a `<queries>` declaration. `QUERY_ALL_PACKAGES` is restricted on Google Play.

**Simpler and Google-backed option, confirmed:** Play Integrity `appAccessRiskVerdict` = `UNKNOWN_CONTROLLING` (an app not installed from Play that may control the device) or `UNKNOWN_OVERLAYS`. This gives the bank the signal **without** listing the user's apps, which is better for privacy.

## 4. Proving the signals are real: Play Integrity

**Confirmed (developer.android.com/google/play/integrity/verdicts):** the verdict has `requestDetails`, `appIntegrity` (`PLAY_RECOGNIZED`…), `deviceIntegrity` (`MEETS_DEVICE_INTEGRITY` by default; `MEETS_BASIC_INTEGRITY` / `MEETS_STRONG_INTEGRITY` opt-in), `accountDetails`, and (opt-in) `environmentDetails` with `appAccessRiskVerdict` and `playProtectVerdict` (`NO_ISSUES`, `NO_DATA`, `POSSIBLE_RISK`, `MEDIUM_RISK`, `HIGH_RISK`, `UNEVALUATED`).

**How SafeHold would use it in production:**
1. When the customer taps **Send money**, the bank app asks Play Integrity for a token, with a `requestHash` = hash of (the transfer draft + the device flags).
2. The flags + token go to the bank. The bank server decodes the token with Google, checks that `requestHash` matches (so the flags weren't edited), `appRecognitionVerdict = PLAY_RECOGNIZED`, and that the device integrity label is present.
3. If the token is missing, invalid or the app isn't recognised → **"No signals received" (+15)**, the same fail-closed rule the demo has.

This is why the demo's open `POST /api/signals` endpoint is disabled unless `DEMO_MODE=true`.

## Sources

- https://developer.android.com/about/versions/15/features (Screen recording detection)
- https://developer.android.com/about/versions/14/features/screenshot-detection
- https://developer.android.com/reference/android/telephony/TelephonyCallback.CallStateListener
- https://developer.android.com/reference/android/view/accessibility/AccessibilityManager
- https://developer.android.com/reference/android/content/pm/PackageManager
- https://developer.android.com/reference/android/content/pm/InstallSourceInfo
- https://developer.android.com/google/play/integrity/verdicts

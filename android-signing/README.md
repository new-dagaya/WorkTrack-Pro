# Android Release Signing (`worktrack-release.keystore`)

Consistent release signing ensures every OTA update installs smoothly over the previous WorkTrack APK without signature conflicts.

## How GitHub Actions resolves the keystore
1. **GitHub Secret override (recommended for private/protected repos)**:
   Add these repository secrets under **Settings → Secrets and variables → Actions**:
   - `WORKTRACK_KEYSTORE_B64`: base64-encoded contents of your `worktrack-release.keystore`
   - `WORKTRACK_KEYSTORE_PASS`: keystore password
   - `WORKTRACK_KEY_ALIAS`: key alias (default: `worktrack`)
   - `WORKTRACK_KEY_PASS`: key password
2. **Committed keystore fallback**:
   If `WORKTRACK_KEYSTORE_B64` is not set and `android-signing/worktrack-release.keystore` exists, CI uses it directly with the configured password/alias environment variables.
3. **First-run auto-generation**:
   If neither exists, the workflow generates `android-signing/worktrack-release.keystore` with `keytool` and attempts to commit it back to the repository with `[skip ci]`.

# Android app

The web game in a full-screen WebView, with its files and fonts inside the APK, so it needs no network.

```
powershell -ExecutionPolicy Bypass -File android\build.ps1            # build android\build\OldGangster.apk
powershell -ExecutionPolicy Bypass -File android\build.ps1 -Install   # and install it over adb
```

It needs a JDK, the Android SDK (`platforms`, `build-tools`, `platform-tools`) under `ANDROID_BUILD_ROOT`.
The first build makes a signing key there. Back it up and never commit it: without it, a new build can't
update the installed app, and uninstalling loses the standings.

Fonts: Limelight and Libre Franklin from Google Fonts, under the SIL Open Font License.

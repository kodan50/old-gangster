<# Builds the Android app from the web game, using only the SDK and JDK (no Gradle).
   -Install also puts it on the phone that adb is connected to.
   Tools are looked for in ANDROID_BUILD_ROOT, which also holds the signing key. Keep that key: Android
   only installs an update over the app, keeping its standings, if it is signed with the same one. #>
param([switch]$Install)
$ErrorActionPreference = 'Stop'
$root = if ($env:ANDROID_BUILD_ROOT) { $env:ANDROID_BUILD_ROOT } else { 'E:\My Programs\AndroidBuild' }
$env:JAVA_HOME = (Get-ChildItem "$root\jdk" -Directory | Sort-Object Name | Select-Object -Last 1).FullName
$tools = (Get-ChildItem "$root\sdk\build-tools" -Directory | Sort-Object { [version]$_.Name } | Select-Object -Last 1).FullName
$platform = (Get-ChildItem "$root\sdk\platforms" -Directory | Sort-Object Name | Select-Object -Last 1).FullName
$android = $PSScriptRoot; $game = Split-Path $android; $out = "$android\build"
$apk = "$out\OldGangster.apk"

function Invoke-Tool { & $args[0] @($args | Select-Object -Skip 1); if ($LASTEXITCODE) { throw "$($args[0]) failed" } }

if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory "$out\assets", "$out\classes", "$out\dex" | Out-Null

# The game, with the web fonts swapped for the copies shipped in the app.
Copy-Item "$game\engine.js", "$game\ai.js", "$game\ui.js", "$game\log.js", "$android\fonts\*" "$out\assets"
$utf8 = New-Object System.Text.UTF8Encoding $false
$html = [IO.File]::ReadAllText("$game\index.html", $utf8)
$link = '<link rel="stylesheet" href="https://fonts.googleapis.com[^>]*>'
if ($html -notmatch $link) { throw 'The font link in index.html was not found.' }
# Saving the log to a file needs a browser, so that button is hidden here.
$html = $html -replace $link, '<link rel="stylesheet" href="fonts.css"><style>#log-save{display:none}</style>'
[IO.File]::WriteAllText("$out\assets\index.html", $html, $utf8)

$key = "$root\old-gangster.keystore"; $pass = "$root\old-gangster.keystore.pass"
if (-not (Test-Path $key)) {
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    [IO.File]::WriteAllText($pass, [Convert]::ToBase64String($bytes))
    Invoke-Tool "$env:JAVA_HOME\bin\keytool.exe" -genkeypair -keystore $key -alias oldgangster -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Old Gangster' '-storepass:file' $pass '-keypass:file' $pass
}

$count = & git -C $game rev-list --count HEAD
Invoke-Tool "$tools\aapt2.exe" compile --dir "$android\res" -o "$out\res.zip"
Invoke-Tool "$tools\aapt2.exe" link -o "$out\unaligned.apk" -I "$platform\android.jar" --manifest "$android\AndroidManifest.xml" -A "$out\assets" --min-sdk-version 26 --target-sdk-version 35 --version-code $count --version-name "1.$count" "$out\res.zip"
$sources = (Get-ChildItem "$android\src" -Recurse -Filter *.java).FullName
Invoke-Tool "$env:JAVA_HOME\bin\javac.exe" --release 11 -classpath "$platform\android.jar" -d "$out\classes" $sources
$classes = (Get-ChildItem "$out\classes" -Recurse -Filter *.class).FullName
Invoke-Tool "$tools\d8.bat" --release --min-api 26 --lib "$platform\android.jar" --output "$out\dex" $classes
Push-Location "$out\dex"
try { Invoke-Tool "$tools\aapt.exe" add "$out\unaligned.apk" classes.dex | Out-Null } finally { Pop-Location }
Invoke-Tool "$tools\zipalign.exe" -f -p 4 "$out\unaligned.apk" "$out\aligned.apk"
Invoke-Tool "$tools\apksigner.bat" sign --ks $key --ks-key-alias oldgangster --ks-pass "file:$pass" --out $apk "$out\aligned.apk"
Invoke-Tool "$tools\apksigner.bat" verify $apk
"Built $apk (version 1.$count, $([math]::Round((Get-Item $apk).Length / 1KB)) KB)"

if ($Install) { Invoke-Tool "$root\sdk\platform-tools\adb.exe" install -r $apk }

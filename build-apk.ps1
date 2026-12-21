param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('Passenger', 'Driver', 'GPS')]
    [string]$App,
    [switch]$Prebuild,
    [switch]$Check
)

$ErrorActionPreference = 'Stop'
$config = @{
    Passenger = @{ Folder = 'SEP_FA26SE310_Mobile'; Name = 'FBus Passenger.apk'; Package = 'vn.fbus.passenger' }
    Driver = @{ Folder = 'SEP_FA26SE310_Driver'; Name = 'FBus Driver.apk'; Package = 'vn.fbus.driver' }
    GPS = @{ Folder = 'SEP_FA26SE310_GPS'; Name = 'FBus GPS.apk'; Package = 'vn.fbus.gps' }
}[$App]

$project = Join-Path $PSScriptRoot $config.Folder
$android = Join-Path $project 'android'
$destination = Join-Path 'E:\APK' $config.Name

if (-not (Test-Path -LiteralPath (Join-Path $project 'credentials.json'))) {
    throw "Missing credentials.json in $project"
}
$credentials = (Get-Content -LiteralPath (Join-Path $project 'credentials.json') -Raw | ConvertFrom-Json).android.keystore
$keystore = Join-Path $project $credentials.keystorePath
if (-not (Test-Path -LiteralPath $keystore)) {
    throw "Missing release keystore in $project"
}

if (-not $env:JAVA_HOME -or -not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {
    $env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
}
if (-not (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin\java.exe'))) {
    throw 'Set JAVA_HOME to the installed JDK.'
}
if (-not $env:ANDROID_HOME) {
    $env:ANDROID_HOME = if ($env:ANDROID_SDK_ROOT) { $env:ANDROID_SDK_ROOT } else { Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
}
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (-not (Test-Path -LiteralPath (Join-Path $env:ANDROID_HOME 'cmake\3.31.6\bin\cmake.exe'))) {
    throw 'Install CMake 3.31.6 in the Android SDK first.'
}
$env:Path = "$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
$env:CI = '1'

$buildTools = Get-ChildItem -LiteralPath (Join-Path $env:ANDROID_HOME 'build-tools') -Directory |
    Where-Object { (Test-Path -LiteralPath (Join-Path $_.FullName 'apksigner.bat')) -and (Test-Path -LiteralPath (Join-Path $_.FullName 'aapt.exe')) } |
    Sort-Object Name -Descending | Select-Object -First 1
if (-not $buildTools) {
    throw 'Android SDK Build Tools are missing.'
}
$apksigner = Join-Path $buildTools.FullName 'apksigner.bat'
$aapt = Join-Path $buildTools.FullName 'aapt.exe'

function Get-ApkSignerDigest([string]$File) {
    $verification = & $apksigner verify --print-certs $File
    if ($LASTEXITCODE -ne 0) { throw "Invalid APK signature: $File" }
    $digest = [regex]::Match(($verification -join "`n"), 'certificate SHA-256 digest:\s*([0-9a-fA-F]+)').Groups[1].Value
    if (-not $digest) { throw "Missing APK certificate: $File" }
    return $digest
}

# Configure only the local Gradle invocation; Expo and EAS can keep their own signing configuration.
$init = New-TemporaryFile
try {
    @"
gradle.beforeProject { project ->
    project.pluginManager.withPlugin('com.android.application') {
        project.extensions.getByName('androidComponents').finalizeDsl { android ->
            def root = project.rootProject.projectDir.parentFile
            def key = new groovy.json.JsonSlurper().parse(new File(root, 'credentials.json')).android.keystore
            def release = android.signingConfigs.maybeCreate('release')
            release.storeFile = new File(root, key.keystorePath)
            release.storePassword = key.keystorePassword
            release.keyAlias = key.keyAlias
            release.keyPassword = key.keyPassword
            android.buildTypes.getByName('release').signingConfig = release
            android.externalNativeBuild.cmake.version = '3.31.6'
            android.defaultConfig.externalNativeBuild.cmake.arguments.add('-DCMAKE_OBJECT_PATH_MAX=240')
        }
    }
}
"@ | Set-Content -LiteralPath $init.FullName -Encoding ASCII

    Push-Location -LiteralPath $project
    try {
        if (-not (Test-Path -LiteralPath (Join-Path $project 'node_modules\expo\bin\cli'))) {
            & npm.cmd ci
            if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
        }
        if ($Prebuild -or -not (Test-Path -LiteralPath (Join-Path $android 'gradlew.bat'))) {
            & npx.cmd expo prebuild --platform android --no-install
            if ($LASTEXITCODE -ne 0) { throw 'Expo prebuild failed.' }
        }

        Push-Location -LiteralPath $android
        try {
            $task = if ($Check) { ':app:signingReport' } else { ':app:assembleRelease' }
            & .\gradlew.bat $task --init-script $init.FullName '-Pandroid.cmakeVersion=3.31.6' '-PreactNativeArchitectures=arm64-v8a' '-Pandroid.enableMinifyInReleaseBuilds=true' --max-workers=2 --console=plain
            if ($LASTEXITCODE -ne 0) { throw "Gradle failed: $App" }
        } finally {
            Pop-Location
        }
    } finally {
        Pop-Location
    }

    if ($Check) { return }
    $apk = Join-Path $android 'app\build\outputs\apk\release\app-release.apk'
    if (-not (Test-Path -LiteralPath $apk -PathType Leaf)) { throw "APK not found: $apk" }
    $badging = & $aapt dump badging $apk
    if ($LASTEXITCODE -ne 0 -or ($badging -join " ") -notmatch [regex]::Escape("package: name='$($config.Package)'")) {
        throw "Unexpected package in $apk"
    }
    $signer = Get-ApkSignerDigest $apk
    if ((Test-Path -LiteralPath $destination) -and $signer -ne (Get-ApkSignerDigest $destination)) {
        throw "Release signing certificate differs from the existing APK: $destination"
    }
    New-Item -ItemType Directory -Path (Split-Path -Parent $destination) -Force | Out-Null
    Copy-Item -LiteralPath $apk -Destination $destination -Force
    if ((Get-FileHash -LiteralPath $apk).Hash -ne (Get-FileHash -LiteralPath $destination).Hash) {
        throw "APK copy did not match: $destination"
    }
    Write-Host "APK: $destination"
} finally {
    Remove-Item -LiteralPath $init.FullName -Force
}

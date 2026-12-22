$ErrorActionPreference = 'Stop'

npm.cmd run build:native
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& "$PSScriptRoot/../android/gradlew.bat" -p "$PSScriptRoot/../android" assembleRelease --console=plain
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

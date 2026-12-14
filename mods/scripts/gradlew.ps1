# Runs the Gradle wrapper with Temurin JDK 21 from the tools folder (<Tools>\jdk-21), so a newer default Java on
# the PATH does not matter. JAVA_HOME changes only while Gradle runs. Every argument goes to Gradle.
#
#   .\scripts\gradlew.ps1 build
#   .\scripts\gradlew.ps1 :cosmiocraft:runClient
#
# The tools folder is COSMIOCRAFT_MODS_TOOLS, else cosmiocraft-mods-tools next to the pack repository.
# Windows PowerShell 5.1 or later, ASCII only.

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'testserver-common.ps1')

$paths = Get-TestServerPaths
$previousJavaHome = $env:JAVA_HOME
$code = 1
try {
    $env:JAVA_HOME = $paths.Jdk
    & (Join-Path $paths.Repo 'gradlew.bat') -p $paths.Repo @args
    $code = $LASTEXITCODE
} finally {
    $env:JAVA_HOME = $previousJavaHome
}
exit $code

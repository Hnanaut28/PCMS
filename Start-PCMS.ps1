[CmdletBinding(DefaultParameterSetName='Start')]
param(
    [Parameter(ParameterSetName='Start')][switch]$NoBrowser,
    [Parameter(ParameterSetName='Start')][switch]$Build,
    [Parameter(ParameterSetName='Start')][switch]$Reconnect,
    [switch]$BackendOnly,
    [switch]$FrontendOnly,
    [Parameter(ParameterSetName='Stop')][switch]$Stop,
    [Parameter(ParameterSetName='Accounts')][switch]$Accounts,
    [Parameter(ParameterSetName='Grant',Mandatory)][string]$Grant,
    [Parameter(ParameterSetName='Grant',Mandatory)][ValidateSet('manager','warehouse','accountant')][string]$Role,
    [Parameter(ParameterSetName='Revoke',Mandatory)][string]$Revoke
)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$work=(New-Item -ItemType Directory -Force '.pcms-runtime/online').FullName
. "$PSScriptRoot\Database\Neon.ps1"
$jar=Join-Path $PSScriptRoot 'pcms-backend\build\libs\pcms-backend.jar'
$frontend=Join-Path $PSScriptRoot 'pcms-frontend'
$vite=Join-Path $frontend 'node_modules\vite\bin\vite.js'
$legacyJar=Join-Path $PSScriptRoot 'pcms-backend\build\libs\pcms-online-exec.jar'
$oldModuleJar=Join-Path $PSScriptRoot 'pcms-backend\pcms-backend-resource\build\libs\pcms-online-exec.jar'
$previousJar=Join-Path $PSScriptRoot 'pcms-backend\target\pcms-online-exec.jar'
$base='http://127.0.0.1:5173'
$api='http://127.0.0.1:8080'
$target=ConvertFrom-StringData (Get-Content Database/neon.properties -Raw)
function Open-PcmsBrowser {
    if($NoBrowser){return}
    foreach($root in @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA)){
        if(!$root){continue}
        $chrome=Join-Path $root 'Google\Chrome\Application\chrome.exe'
        if(Test-Path -LiteralPath $chrome -PathType Leaf){
            Start-Process -FilePath $chrome -ArgumentList $base
            return
        }
    }
    Start-Process -FilePath $base
}
function New-PcmsSecret {
    $bytes=New-Object byte[] 27
    $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
    try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
    [Convert]::ToBase64String($bytes).Replace('+','-').Replace('/','_')
}
function Test-PcmsOnline {
    try{$h=Invoke-RestMethod "$api/api/health" -TimeoutSec 6;return ($h.app -eq 'pcms-v8' -and $h.mode -eq 'online')}catch{return $false}
}
function Get-PcmsServer {
    if(Test-Path "$work/java.pid"){
        $javaId=[int](Get-Content "$work/java.pid")
        $proc=Get-CimInstance Win32_Process -Filter "ProcessId=$javaId"
        if($proc -and $proc.Name -eq 'java.exe' -and $proc.CommandLine -and
           ($proc.CommandLine.Contains($jar) -or $proc.CommandLine.Contains($legacyJar) -or $proc.CommandLine.Contains($oldModuleJar) -or $proc.CommandLine.Contains($previousJar))){return $proc}
    }
}
function Stop-PcmsServer {
    $proc=Get-PcmsServer
    if($proc){
        Stop-Process -Id $proc.ProcessId -ErrorAction Stop
        Wait-Process -Id $proc.ProcessId -Timeout 15 -ErrorAction SilentlyContinue
    }
}
function Build-Pcms {
    Push-Location pcms-backend
    try{
        & .\gradlew.bat build --console=plain
        if($LASTEXITCODE -or !(Test-Path $jar)){throw 'Build failed. Check JDK 17 and Gradle access.'}
    }finally{Pop-Location}
}

function Test-PcmsPort([int]$Port) {
    $tcp=New-Object Net.Sockets.TcpClient
    try{$tcp.Connect('127.0.0.1',$Port); return $true}
    catch [Net.Sockets.SocketException]{return $false}
    finally{$tcp.Dispose()}
}
function Test-PcmsFrontend {
    try{
        $html=(Invoke-WebRequest $base -UseBasicParsing -TimeoutSec 3).Content
        return ($html.Contains('src/main.js') -and $html.Contains('services/pcms-http.js'))
    }catch{return $false}
}
function Stop-PcmsFrontend {
    if(!(Test-Path "$work/vite.pid")){return}
    $nodeId=[int](Get-Content "$work/vite.pid")
    $proc=Get-CimInstance Win32_Process -Filter "ProcessId=$nodeId"
    if($proc -and $proc.Name -eq 'node.exe' -and $proc.CommandLine -and $proc.CommandLine.Contains($vite)){
        Stop-Process -Id $nodeId -ErrorAction Stop
        Wait-Process -Id $nodeId -Timeout 15 -ErrorAction SilentlyContinue
    }
}
function Start-PcmsFrontend {
    if(Test-PcmsPort 5173){
        if(Test-PcmsFrontend){return}
        throw 'Port 5173 is in use by another app.'
    }
    Push-Location $frontend
    try{
        if(!(Get-Command node.exe -ErrorAction SilentlyContinue)){throw 'Install Node.js 22.12+ with npm.'}
        if(!(Test-Path $vite) -or $Build){
            & npm.cmd ci --ignore-scripts --no-audit --no-fund
            if($LASTEXITCODE){throw 'Cannot install frontend packages.'}
        }
        $web=Start-Process node.exe -WindowStyle Hidden -PassThru -WorkingDirectory $frontend -ArgumentList """$vite""" -RedirectStandardOutput "$work/vite.log" -RedirectStandardError "$work/vite.err"
        $web.Id | Set-Content "$work/vite.pid"
        for($i=0;$i -lt 15;$i++){
            if($web.HasExited){break}
            if((Test-PcmsPort 5173) -and (Test-PcmsFrontend)){return}
            Start-Sleep -Milliseconds 500
        }
        Stop-PcmsFrontend
        throw "Frontend failed. Check $work/vite.err"
    }finally{Pop-Location}
}
function Start-PcmsBackend {
    $existing=Get-PcmsServer
    if($existing -and !$existing.CommandLine.Contains($jar)){Stop-PcmsServer}
    if(Test-PcmsPort 8080){
        if(!(Test-PcmsOnline)){throw 'Port 8080 is busy or PCMS cannot connect to Neon.'}
        if($Build -or $Reconnect){throw 'Stop the manually started backend before rebuilding or reconnecting.'}
        return
    }
    if($Build -or !(Test-Path $jar)){Build-Pcms}
    if($Reconnect){
        $cli=Get-PcmsNeonCli -Directory $work
        Get-PcmsNeonPassword -Cli $cli -Target $target -Reconnect | Out-Null
    }
    $server=Start-Process java -WindowStyle Hidden -PassThru -WorkingDirectory $PSScriptRoot -ArgumentList "-jar ""$jar""" -RedirectStandardOutput "$work/java.log" -RedirectStandardError "$work/java.err"
    $server.Id | Set-Content "$work/java.pid"
    Write-Host 'Waiting for backend. Approve Neon login in your browser if prompted.'
    for($i=0;$i -lt 330;$i++){
        if($server.HasExited){break}
        if((Test-PcmsPort 8080) -and (Test-PcmsOnline)){return}
        Start-Sleep 1
    }
    Stop-PcmsServer
    throw "Backend failed. Check Neon access and $work/java.err or $work/java.log"
}
if($BackendOnly -and $FrontendOnly){throw 'Choose one component or omit both flags.'}
if($FrontendOnly -and $Reconnect){throw 'Reconnect requires the backend.'}
if($Stop){
    if(!$BackendOnly){Stop-PcmsFrontend}
    if(!$FrontendOnly){Stop-PcmsServer}
    return
}
if($Accounts){
    if(!(Test-Path "$work/initial.xml")){throw 'Initial logins are available only on the original owner PC. Use your assigned personal account.'}
    Import-Clixml "$work/initial.xml" | ForEach-Object {Write-Host $_.UserName $_.GetNetworkCredential().Password}
    return
}
if($Grant -or $Revoke){
    if(!(Test-Path $jar)){Build-Pcms}
    try{
        $env:PCMS_ONLINE_HOST=$target.host
        $env:PCMS_ONLINE_PORT=$target.port
        $env:PCMS_ONLINE_DATABASE=$target.database
        $member=if($Grant){$Grant}else{$Revoke}
        if($member -cnotmatch '^[a-z][a-z0-9_]{2,29}$' -or $member -in 'manager','accountant','warehouse'){throw 'Use a unique personal login in lowercase.'}
        $secret=Read-Host 'Neon password of pcms_owner (hidden, never saved)' -AsSecureString
        $env:PCMS_OWNER_PASSWORD=[pscredential]::new('pcms_owner',$secret).GetNetworkCredential().Password
        if($Grant){
            $env:PCMS_NEW_APP_PASSWORD=New-PcmsSecret
            & java -jar $jar --team grant $member $Role.ToLowerInvariant()
            if($LASTEXITCODE){throw 'Grant failed.'}
            Write-Host 'Send these private credentials only to the named developer. Save them now.'
            Write-Host "PCMS login: $member ($Role)"
            Write-Host "PCMS initial password: $env:PCMS_NEW_APP_PASSWORD"
        }else{
            & java -jar $jar --team revoke $member
            if($LASTEXITCODE){throw 'Revoke failed.'}
            Write-Host "PCMS account disabled for $member. Remove Neon and GitHub access separately."
        }
        return
    }finally{
        $env:PCMS_OWNER_PASSWORD=$null
        $env:PCMS_NEW_APP_PASSWORD=$null
    }
}
if(!$FrontendOnly){
    if($Build -or $Reconnect){Stop-PcmsServer}
    Start-PcmsBackend
    Write-Host "Backend: $api/api/health"
}
if(!$BackendOnly){
    if($Build){Stop-PcmsFrontend}
    Start-PcmsFrontend
    Write-Host "Frontend: $base"
    Open-PcmsBrowser
}

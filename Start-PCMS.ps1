[CmdletBinding(DefaultParameterSetName='Start')]
param(
    [Parameter(ParameterSetName='Start')][switch]$NoBrowser,
    [Parameter(ParameterSetName='Start')][switch]$Build,
    [Parameter(ParameterSetName='Start')][switch]$Reconnect,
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
$jar=Join-Path $PSScriptRoot 'pcms-backend\target\pcms-online-exec.jar'
$base='http://127.0.0.1:5174'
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
    try{$h=Invoke-RestMethod "$base/api/health" -TimeoutSec 6;return ($h.app -eq 'pcms-v8' -and $h.mode -eq 'online')}catch{return $false}
}
function Get-PcmsServer {
    if(Test-Path "$work/java.pid"){
        $javaId=[int](Get-Content "$work/java.pid")
        $proc=Get-CimInstance Win32_Process -Filter "ProcessId=$javaId"
        if($proc -and $proc.Name -eq 'java.exe' -and $proc.CommandLine.Contains($jar)){return $proc}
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
        & .\mvnw.cmd package
        if($LASTEXITCODE -or !(Test-Path $jar)){throw 'Build failed. Check JDK 17 and Maven access.'}
    }finally{Pop-Location}
}
if($Stop){Stop-PcmsServer;return}
if($Accounts){
    if(!(Test-Path "$work/initial.xml")){throw 'Initial logins are available only on the original owner PC. Use your assigned personal account.'}
    Import-Clixml "$work/initial.xml" | ForEach-Object {Write-Host $_.UserName $_.GetNetworkCredential().Password}
    return
}
if($Build -or $Reconnect){Stop-PcmsServer}
if(!$Grant -and !$Revoke -and (Get-PcmsServer)){
    if(!(Test-PcmsOnline)){throw 'Check the network or restart using -Stop.'}
    Open-PcmsBrowser
    return
}
if($Build -or !(Test-Path $jar)){Build-Pcms}
Write-Host "Neon: $($target.host):$($target.port) / $($target.database)"
try{
    $env:PCMS_ONLINE_HOST=$target.host
    $env:PCMS_ONLINE_PORT=$target.port
    $env:PCMS_ONLINE_DATABASE=$target.database
    if($Grant -or $Revoke){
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
    }
    $cli=Get-PcmsNeonCli -Directory $work
    $env:PCMS_DB_USER=$target.username
    $env:PCMS_DB_PASSWORD=Get-PcmsNeonPassword -Cli $cli -Target $target -Reconnect:$Reconnect
    $tcp=New-Object Net.Sockets.TcpClient
    try{$tcp.Connect('127.0.0.1',5174)}catch [Net.Sockets.SocketException]{}finally{$busy=$tcp.Connected;$tcp.Dispose()}
    if($busy){throw 'Port 5174 is already in use. Stop the other copy first.'}
    $server=Start-Process java -WindowStyle Hidden -PassThru -ArgumentList "-jar ""$jar""" -RedirectStandardOutput "$work/java.log" -RedirectStandardError "$work/java.err"
    $server.Id | Set-Content "$work/java.pid"
    $ready=$false
    for($i=0;$i -lt 12;$i++){
        if($server.HasExited){break}
        if(Test-PcmsOnline){$ready=$true;break}
        Start-Sleep 1
    }
    if(!$ready){
        if(!$server.HasExited){Stop-Process -Id $server.Id}
        throw "Connection failed. Check login, TLS, Internet and $work/java.log"
    }
    Write-Host "PCMS online: $base"
    Open-PcmsBrowser
}finally{
    foreach($key in 'PCMS_OWNER_PASSWORD','PCMS_NEW_APP_PASSWORD','PCMS_DB_PASSWORD','PCMS_DB_USER','PCMS_ONLINE_HOST','PCMS_ONLINE_PORT','PCMS_ONLINE_DATABASE'){
        [Environment]::SetEnvironmentVariable($key,$null,'Process')
    }
}

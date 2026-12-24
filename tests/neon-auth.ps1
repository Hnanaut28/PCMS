# Pure PowerShell contract test. No real password, CLI, network or database.
$ErrorActionPreference='Stop'
. "$PSScriptRoot/../Database/Neon.ps1"
$target=ConvertFrom-StringData (Get-Content "$PSScriptRoot/../Database/neon.properties" -Raw)
$script:logins=0
$script:deny=$false
$script:answer="postgresql://pcms_app:example%40%2F%3A%2B%23@$($target.host)/pcms_v8?sslmode=verify-full"
function Invoke-TestNeon {
    $global:LASTEXITCODE=0
    switch($args[0]){
        'profile' {
            if($script:logins -eq 0){return '[{"name":"DEFAULT","auth":"-"}]'}
            return '[{"name":"DEFAULT","auth":"-"},{"name":"pcms-v8","auth":"OAuth"}]'
        }
        'login' {$script:logins++;return}
        'connection-string' {
            if($args -notcontains 'pcms_app' -or $args -notcontains $target.project -or $args -notcontains 'pcms-v8'){throw 'Missing fixed role, profile or project'}
            if($script:deny){$global:LASTEXITCODE=1;return}
            return $script:answer
        }
        default { throw 'Unexpected operation' }
    }
}
for($i=0;$i -lt 3;$i++){
    $result=Get-PcmsNeonPassword -Cli Invoke-TestNeon -Target $target -Reconnect:($i -eq 2)
    if($result -cne 'example@/:+#' -or $script:logins -ne (1+[int]($i -eq 2))){throw 'Login or decoding failure'}
}
foreach($bad in @($answer.Replace('pcms_app','pcms_owner'),$answer.Replace($target.host,'invalid.example'),$answer.Replace('pcms_v8','other'),$answer.Replace($target.host,"$($target.host):1234"),'bad value')){
    $failed=$false
    try{ConvertFrom-PcmsNeonUrl $bad $target|Out-Null}catch{$failed=$true}
    if(!$failed){throw 'Unexpected connection accepted'}
}
$script:deny=$true
$blocked=$false
try{Get-PcmsNeonPassword -Cli Invoke-TestNeon -Target $target | Out-Null}catch{$blocked=$true}
if(!$blocked){throw 'Access denial ignored'}
Write-Host 'OK: browser prompt, session reuse, reconnect, URL validation, permission denial.'

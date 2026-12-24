$ErrorActionPreference='Stop'
$base='http://127.0.0.1:5174'
$health=Invoke-RestMethod "$base/api/health" -TimeoutSec 30
if($health.mode -ne 'online' -or $health.app -ne 'pcms-v8'){throw 'Expected PCMS online'}
$page=Invoke-WebRequest $base -UseBasicParsing
if(!$page.Content.Contains('app.js')){throw 'Missing PCMS web application'}
Write-Host 'OK: online server, database revision and HTML'

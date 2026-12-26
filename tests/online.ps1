$ErrorActionPreference='Stop'
$base='http://127.0.0.1:5173'
foreach($url in @('http://127.0.0.1:8080',$base)){
    $health=Invoke-RestMethod "$url/api/health" -TimeoutSec 30
    if($health.mode -ne 'online' -or $health.app -ne 'pcms-v8'){throw "Expected PCMS online at $url"}
}
$page=Invoke-WebRequest $base -UseBasicParsing
if(!$page.Content.Contains('src/main.js')){throw 'Missing PCMS web application'}
Write-Host 'OK: backend, Neon, frontend and API proxy'

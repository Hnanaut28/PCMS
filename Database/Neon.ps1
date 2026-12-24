# Dot-sourced by Start-PCMS.ps1. Never emit the connection URL to the terminal.
function Get-PcmsNeonCli {
    param([string]$Directory)
    $version='9.3.2'
    $sha='9aedbc702ccd6afa0de85af0de493945206046e044f44ec389fb6c24c73dc3f9'
    $cli=Join-Path $Directory "neonctl-$version.exe"
    if(!(Test-Path -LiteralPath $cli)){
        Write-Host "Downloading verified Neon CLI v$version for Windows x64..."
        $tmp=Join-Path $Directory "$([guid]::NewGuid()).tmp"
        try{
            [Net.ServicePointManager]::SecurityProtocol=[Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
            $ProgressPreference='SilentlyContinue'
            Invoke-WebRequest -UseBasicParsing -Uri "https://github.com/neondatabase/neonctl/releases/download/v$version/neonctl-win-x64.exe" -OutFile $tmp -TimeoutSec 240
            if((Get-FileHash -LiteralPath $tmp -Algorithm SHA256).Hash -ne $sha){throw 'Unexpected Neon CLI checksum. Download rejected.'}
            Move-Item -LiteralPath $tmp -Destination $cli
        }finally{
            if(Test-Path -LiteralPath $tmp){Remove-Item -LiteralPath $tmp}
        }
    }
    if((Get-FileHash -LiteralPath $cli -Algorithm SHA256).Hash -ne $sha){throw 'Neon CLI checksum mismatch. Refusing to run.'}
    return $cli
}

function ConvertFrom-PcmsNeonUrl {
    param([string]$InputUrl,[hashtable]$Target)
    $uri=$null
    if(![uri]::TryCreate($InputUrl.Trim(),[UriKind]::Absolute,[ref]$uri) -or
        $uri.Scheme -notin 'postgresql','postgres' -or $uri.Host -ne $Target.host -or
        ($uri.Port -gt 0 -and $uri.Port -ne [int]$Target.port) -or
        $uri.AbsolutePath -cne "/$($Target.database)"){
        throw 'Neon returned an unexpected database. Check Database/neon.properties.'
    }
    $parts=$uri.UserInfo -split ':',2
    if($parts.Count -ne 2 -or $parts[0] -cne 'pcms_app' -or $Target.username -cne 'pcms_app' -or !$parts[1]){
        throw 'Neon did not provide a password for pcms_app.'
    }
    return [uri]::UnescapeDataString($parts[1])
}

function Get-PcmsNeonPassword {
    param([string]$Cli,[hashtable]$Target,[switch]$Reconnect)
    $profileName='pcms-v8'
    $profiles=& $Cli profile list -o json 2>$null
    if($LASTEXITCODE){throw 'Cannot check the Neon CLI profile.'}
    $signedIn=@(($profiles -join " ") | ConvertFrom-Json | ForEach-Object {$_} |
        Where-Object {$_.name -eq $profileName -and $_.auth -and $_.auth -ne '-'})
    if($Reconnect -or !$signedIn.Count){
        Write-Host 'Sign in to Neon in your browser using the email invited to PCMS-v8.'
        & $Cli login --profile $profileName | Out-Host
        if($LASTEXITCODE){throw 'Neon sign-in failed or was cancelled.'}
    }
    # Keep stdout private. Pass the profile explicitly so another project's API key is not used.
    $reply=& $Cli connection-string $Target.branch --project-id $Target.project --database-name $Target.database --role-name $Target.username --profile $profileName --ssl verify-full 2>$null
    if($LASTEXITCODE){
        throw 'Cannot obtain the PCMS database connection. Accept the Neon invitation and check access to pcms_app. Use Start-PCMS.cmd -Reconnect to change accounts.'
    }
    $urls=@($reply | Where-Object {$_ -match '^postgres(ql)?://'})
    if($urls.Count -ne 1){throw 'No unique PostgreSQL URL returned by Neon.'}
    ConvertFrom-PcmsNeonUrl -InputUrl $urls[0] -Target $Target
}

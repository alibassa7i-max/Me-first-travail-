$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
Write-Host 'NEXUS BRIDGE | Test prive de 60 minutes' -ForegroundColor Cyan
$target = Read-Host 'Compte SSH (exemple utilisateur@serveur)'
if ($target -notmatch '^[a-zA-Z0-9_][a-zA-Z0-9_.-]*@[a-zA-Z0-9][a-zA-Z0-9.-]*$') { throw 'Compte ou adresse incorrecte' }
$port = Read-Host 'Port SSH (Entree = 22)'
if (!$port) { $port = '22' }
if ($port -notmatch '^\d{1,5}$' -or [int]$port -lt 1 -or [int]$port -gt 65535) { throw 'Port incorrect' }
$opts = @('-T','-p',$port,'-o','ExitOnForwardFailure=yes','-o','ForwardAgent=no','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=3','-L','127.0.0.1:18765:127.0.0.1:18765')
$key = Read-Host 'Chemin de cle SSH existante (Entree = connexion habituelle)'
if ($key) { $opts += @('-i',(Resolve-Path -LiteralPath $key).Path) }
$token = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$html = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $PSScriptRoot 'index.html')))
$src = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'server.py'))
$src += "`nimport base64`nrun('$token',base64.b64decode('$html'))"
Write-Host 'Verifie la cle du serveur avant de confirmer. Laisse cette fenetre ouverte.'
$src | ssh.exe @opts $target 'python3 -u -' | ForEach-Object {
    if ($_ -eq 'Nexus Bridge ready') {
        Start-Process "http://127.0.0.1:18765/#$token"
    } else { Write-Host $_ }
}
if ($LASTEXITCODE -ne 0) { Write-Host 'Session terminee ou connexion interrompue.' }

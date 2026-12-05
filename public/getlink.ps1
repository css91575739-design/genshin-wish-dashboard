$ErrorActionPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$cnFolder = "$([char]0x539F)$([char]0x795E)"
$logPaths = @(
    "$env:USERPROFILE\AppData\LocalLow\miHoYo\Genshin Impact\output_log.txt",
    "$env:USERPROFILE\AppData\LocalLow\miHoYo\$cnFolder\output_log.txt"
)

$gameDir = $null
foreach ($lp in $logPaths) {
    if (Test-Path $lp) {
        $match = Select-String -Path $lp -Pattern '([A-Za-z]:[/\\].+?[/\\](GenshinImpact|YuanShen)_Data)' | Select-Object -First 1
        if ($match) {
            $gameDir = $match.Matches[0].Value
            break
        }
    }
}

if (-not $gameDir) {
    Write-Host '[Genshin Lucks] Genshin Impact log not found. Open Wish -> History in-game first.' -ForegroundColor Red
    return
}

$cacheRoot = Join-Path $gameDir 'webCaches'
$latestVer = Get-ChildItem -Path $cacheRoot -Directory | Sort-Object LastWriteTime -Descending | Select-Object -First 1
$data2 = if ($latestVer) { Join-Path $latestVer.FullName 'Cache\Cache_Data\data_2' } else { $null }

if (-not $data2 -or -not (Test-Path $data2)) {
    Write-Host '[Genshin Lucks] WebCache not found. Open Wish -> History in-game first.' -ForegroundColor Red
    return
}

$tmp = Join-Path $env:TEMP "gl_cache_$(Get-Random).tmp"
Copy-Item -Path $data2 -Destination $tmp -Force
$raw = [System.IO.File]::ReadAllText($tmp, [System.Text.Encoding]::GetEncoding(28591))
Remove-Item $tmp -Force

$cands = @($raw -split '1/0/' | Where-Object { $_ -match '^https://.+?getGachaLog\?.+?authkey=' })
[array]::Reverse($cands)

$found = $false
foreach ($c in $cands) {
    $u = ($c -replace '[\x00-\x1f\s"].*$', '') -replace '#/log$', ''
    $res = Invoke-RestMethod -Uri "$u&gacha_type=301&size=1" -TimeoutSec 5
    if ($res -and ($res.retcode -eq 0 -or $res.retcode -eq -110)) {
        Set-Clipboard -Value $u
        Write-Host '[Genshin Lucks] Link copied to clipboard! Paste it back to Genshin Lucks.' -ForegroundColor Green
        $found = $true
        break
    }
}

if (-not $found) {
    Write-Host '[Genshin Lucks] Valid wish link not found or expired. Re-open Wish -> History in-game and try again.' -ForegroundColor Red
}
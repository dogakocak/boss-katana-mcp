# Opens the WebView2 debug port on 127.0.0.1 for BOSS TONE STUDIO for KATANA Gen 3 only.
# Takes effect the next time BOSS TONE STUDIO starts.
param([string]$Port = '9222')

if ($Port -notmatch '^[0-9]+\z' -or [double]$Port -lt 1 -or [double]$Port -gt 65535) {
    throw 'Port must be an integer from 1 to 65535.'
}

$key  = 'HKCU:\Software\Policies\Microsoft\Edge\WebView2\AdditionalBrowserArguments'
$name = 'BOSS TONE STUDIO for KATANA Gen 3.exe'
New-Item -Path $key -Force | Out-Null
New-ItemProperty -Path $key -Name $name -Value "--remote-debugging-port=$([int]$Port)" -PropertyType String -Force | Out-Null
Write-Output "Enabled. Restart BOSS TONE STUDIO if it is open."

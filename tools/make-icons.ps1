Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
New-Item -ItemType Directory -Force (Join-Path $root 'icons') | Out-Null

function New-Icon([int]$size, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap($size, $size)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'
  $g.Clear([System.Drawing.Color]::FromArgb(255, 124, 92, 255))  # violet #7c5cff
  $white = [System.Drawing.Brushes]::White
  $dark = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 13, 16, 33))  # bleu nuit #0d1021
  $m = [float]($size * 0.16)
  $w = [float](($size - 2 * $m) / 5)
  $top = [float]($size * 0.28)
  $h = [float]($size * 0.5)
  for ($i = 0; $i -lt 5; $i++) {
    $g.FillRectangle($white, [float]($m + $i * $w + $size * 0.006), $top, [float]($w - $size * 0.012), $h)
  }
  foreach ($i in 1, 2, 4) {
    $g.FillRectangle($dark, [float]($m + $i * $w - $w * 0.3), $top, [float]($w * 0.6), [float]($h * 0.6))
  }
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
}

New-Icon 192 (Join-Path $root 'icons/icon-192.png')
New-Icon 512 (Join-Path $root 'icons/icon-512.png')
Write-Host 'Icônes générées dans icons/'

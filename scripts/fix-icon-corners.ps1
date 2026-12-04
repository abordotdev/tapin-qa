Add-Type -AssemblyName System.Drawing
$dir = "c:\repos\tapin\public\icons"
$teal = [System.Drawing.Color]::FromArgb(255, 95, 158, 148)

# Fill only pixels OUTSIDE the circle. Never touch the mark interior (no white-threshold redraw).
function Fill-OutsideCircle([string]$path) {
  $bmp = New-Object System.Drawing.Bitmap $path
  $cx = ($bmp.Width - 1) / 2.0
  $cy = ($bmp.Height - 1) / 2.0
  $r = [Math]::Min($bmp.Width, $bmp.Height) / 2.0
  $r2 = $r * $r
  for ($y = 0; $y -lt $bmp.Height; $y++) {
    for ($x = 0; $x -lt $bmp.Width; $x++) {
      $dx = $x - $cx
      $dy = $y - $cy
      if (($dx * $dx) + ($dy * $dy) -gt $r2) {
        $bmp.SetPixel($x, $y, $teal)
      }
    }
  }
  $tmp = $path + ".tmp.png"
  $bmp.Save($tmp, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
  Move-Item -Force $tmp $path
  Write-Output ("{0} {1}" -f (Split-Path $path -Leaf), (Get-Item $path).Length)
}

Fill-OutsideCircle (Join-Path $dir "icon-192.png")
Fill-OutsideCircle (Join-Path $dir "icon-512.png")
Fill-OutsideCircle (Join-Path $dir "tapin-mark.png")
Fill-OutsideCircle (Join-Path $dir "apple-touch-icon.png")

@'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="Tap In">
  <rect width="512" height="512" fill="#5F9E94"/>
  <circle cx="256" cy="256" r="256" fill="#5F9E94"/>
  <g fill="none" stroke="#FFFFFF" stroke-width="22" stroke-linecap="round" stroke-linejoin="round">
    <path d="M248 340 v-120"/>
    <path d="M248 220 c0-28 18-46 40-46 22 0 40 18 40 46 v78"/>
    <path d="M208 300 c0-22 14-36 32-36"/>
    <path d="M188 318 c0-18 12-30 28-30"/>
    <path d="M172 340 c0-14 10-24 24-24"/>
    <path d="M248 340 c8 36 40 58 78 52"/>
    <path d="M268 168 c18-22 52-22 70 0"/>
  </g>
</svg>
'@ | Set-Content -Path (Join-Path $dir "tapin-mark.svg") -Encoding utf8

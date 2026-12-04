Add-Type -AssemblyName System.Drawing
$dir = "c:\repos\tapin\public\icons"

function Save-TapInIcon([int]$size, [string]$path) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = "AntiAlias"
  $g.Clear([System.Drawing.Color]::FromArgb(255, 95, 158, 148))
  $penWidth = [Math]::Max(2, [int]($size * 22 / 512 * 1.12))
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), $penWidth
  $pen.StartCap = "Round"
  $pen.EndCap = "Round"
  $pen.LineJoin = "Round"
  # Original mark scaled 1.12 around center (same paths as tapin-mark.svg)
  $s = ($size / 512.0) * 1.12
  $ox = $size / 2 - 256 * $s
  $oy = $size / 2 - 256 * $s
  function X([double]$v) { return $ox + $v * $s }
  function Y([double]$v) { return $oy + $v * $s }
  $g.DrawLine($pen, (X 248), (Y 340), (X 248), (Y 220))
  $g.DrawBezier($pen, (X 248), (Y 220), (X 248), (Y 192), (X 266), (Y 174), (X 288), (Y 174))
  $g.DrawBezier($pen, (X 288), (Y 174), (X 310), (Y 174), (X 328), (Y 192), (X 328), (Y 220))
  $g.DrawLine($pen, (X 328), (Y 220), (X 328), (Y 298))
  $g.DrawBezier($pen, (X 208), (Y 300), (X 208), (Y 278), (X 222), (Y 264), (X 240), (Y 264))
  $g.DrawBezier($pen, (X 188), (Y 318), (X 188), (Y 300), (X 200), (Y 288), (X 216), (Y 288))
  $g.DrawBezier($pen, (X 172), (Y 340), (X 172), (Y 326), (X 182), (Y 316), (X 196), (Y 316))
  $g.DrawBezier($pen, (X 248), (Y 340), (X 256), (Y 376), (X 288), (Y 398), (X 326), (Y 392))
  $g.DrawBezier($pen, (X 268), (Y 168), (X 286), (Y 146), (X 320), (Y 146), (X 338), (Y 168))
  $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
  $pen.Dispose()
  Write-Output ((Get-Item $path).Length)
}

Save-TapInIcon 192 (Join-Path $dir "icon-192.png")
Save-TapInIcon 512 (Join-Path $dir "icon-512.png")
Save-TapInIcon 192 (Join-Path $dir "tapin-mark.png")
Save-TapInIcon 180 (Join-Path $dir "apple-touch-icon.png")

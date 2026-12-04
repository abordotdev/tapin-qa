# Raster exports of public/icons/tapin-mark.svg, using identical vector geometry.
Add-Type -AssemblyName System.Drawing
$iconRoot = Join-Path $PSScriptRoot '../public/icons'
function Export-BrandIcon([int]$size, [string]$name) {
  $bitmap = New-Object System.Drawing.Bitmap $size, $size
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.Color]::FromArgb(95, 158, 148))
  $graphics.ScaleTransform($size / 512.0, $size / 512.0)
  $graphics.TranslateTransform(-7, 14)
  $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::White), 19
  $pen.StartCap = $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $ring = New-Object System.Drawing.Drawing2D.GraphicsPath
  $ring.AddLine(173, 190, 173, 165)
  $ring.AddArc(173, 107, 116, 116, 180, 180)
  $ring.AddLine(289, 165, 289, 190)
  $graphics.DrawPath($pen, $ring)
  $hand = New-Object System.Drawing.Drawing2D.GraphicsPath
  $hand.AddLine(235, 377, 159, 294)
  $hand.AddBezier(159, 294, 135, 267, 166, 241, 186, 262)
  $hand.AddLine(186, 262, 209, 286)
  $hand.AddLine(209, 286, 209, 169)
  $hand.AddArc(209, 147, 44, 44, 180, 180)
  $hand.AddLine(253, 169, 253, 273)
  $hand.AddLine(253, 273, 253, 236)
  $hand.AddArc(253, 215, 42, 42, 180, 180)
  $hand.AddLine(295, 236, 295, 278)
  $hand.AddLine(295, 278, 295, 253)
  $hand.AddArc(295, 232, 42, 42, 180, 180)
  $hand.AddLine(337, 253, 337, 285)
  $hand.AddLine(337, 285, 337, 271)
  $hand.AddArc(337, 251, 40, 40, 180, 180)
  $hand.AddLine(377, 271, 377, 347)
  $graphics.DrawPath($pen, $hand)
  $bitmap.Save((Join-Path $iconRoot $name), [System.Drawing.Imaging.ImageFormat]::Png)
  $hand.Dispose(); $ring.Dispose(); $pen.Dispose(); $graphics.Dispose(); $bitmap.Dispose()
}
Export-BrandIcon 192 'mark-r5.png'
Export-BrandIcon 192 'app-192-r5.png'
Export-BrandIcon 512 'app-512-r5.png'
Export-BrandIcon 180 'apple-r5.png'

Add-Type -AssemblyName System.Drawing

function New-ToroGalloIcon {
    param(
        [int]$Size,
        [string]$OutPath
    )

    $bmp = New-Object System.Drawing.Bitmap($Size, $Size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    $rect = New-Object System.Drawing.Rectangle(0, 0, $Size, $Size)
    $bg = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rect,
        [System.Drawing.Color]::FromArgb(255, 30, 18, 11),
        [System.Drawing.Color]::FromArgb(255, 18, 13, 9),
        45.0
    )
    $g.FillRectangle($bg, $rect)

    # Ember glow
    $glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
    $glowRect = New-Object System.Drawing.RectangleF(($Size * 0.10), ($Size * 0.10), ($Size * 0.80), ($Size * 0.80))
    $glowPath.AddEllipse($glowRect)
    $glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
    $glowBrush.CenterColor = [System.Drawing.Color]::FromArgb(95, 217, 67, 39)
    $glowBrush.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 217, 67, 39))
    $g.FillPath($glowBrush, $glowPath)

    # Outer ring
    $ringPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(235, 240, 181, 77), ($Size * 0.011))
    $ringRect = New-Object System.Drawing.RectangleF(($Size * 0.13), ($Size * 0.13), ($Size * 0.74), ($Size * 0.74))
    $g.DrawEllipse($ringPen, $ringRect)

    # Inner dashed-ish ring
    $innerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(70, 240, 181, 77), [Math]::Max(1.0, ($Size * 0.003)))
    $innerRect = New-Object System.Drawing.RectangleF(($Size * 0.085), ($Size * 0.085), ($Size * 0.83), ($Size * 0.83))
    $g.DrawEllipse($innerPen, $innerRect)

    # TG monogram
    $monoSize = [float]($Size * 0.40)
    $fontFamily = 'Impact'
    try { $monoFont = New-Object System.Drawing.Font($fontFamily, $monoSize, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel) }
    catch { $monoFont = New-Object System.Drawing.Font('Arial', $monoSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel) }

    $cream = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 248, 236, 219))
    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center

    $monoRect = New-Object System.Drawing.RectangleF(0, ($Size * 0.33), $Size, ($Size * 0.36))
    $g.DrawString('TG', $monoFont, $cream, $monoRect, $sf)

    # Divider
    $dividerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(180, 240, 181, 77), [Math]::Max(1.0, ($Size * 0.004)))
    $g.DrawLine($dividerPen, ($Size * 0.40), ($Size * 0.665), ($Size * 0.60), ($Size * 0.665))

    # 1979
    $smallFont = New-Object System.Drawing.Font('Arial', [float]($Size * 0.072), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $amber = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 240, 181, 77))
    $yearRect = New-Object System.Drawing.RectangleF(0, ($Size * 0.70), $Size, ($Size * 0.10))
    $g.DrawString('1979', $smallFont, $amber, $yearRect, $sf)

    # Top label
    $labelFont = New-Object System.Drawing.Font('Arial', [float]($Size * 0.042), [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $muted = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(210, 185, 163, 142))
    $labelRect = New-Object System.Drawing.RectangleF(0, ($Size * 0.245), $Size, ($Size * 0.06))
    $g.DrawString('TORO GALLO', $labelFont, $muted, $labelRect, $sf)

    # Bottom label
    $bottomRect = New-Object System.Drawing.RectangleF(0, ($Size * 0.795), $Size, ($Size * 0.06))
    $g.DrawString('YARITAGUA', $labelFont, $muted, $bottomRect, $sf)

    $bmp.Save($OutPath, [System.Drawing.Imaging.ImageFormat]::Png)

    $g.Dispose()
    $bg.Dispose()
    $ringPen.Dispose()
    $innerPen.Dispose()
    $dividerPen.Dispose()
    $monoFont.Dispose()
    $smallFont.Dispose()
    $labelFont.Dispose()
    $cream.Dispose()
    $amber.Dispose()
    $muted.Dispose()
    $glowBrush.Dispose()
    $glowPath.Dispose()
    $bmp.Dispose()
}

$root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
$imgDir = Join-Path $root 'assets\img'
if (-not (Test-Path $imgDir)) { New-Item -ItemType Directory -Path $imgDir | Out-Null }
New-ToroGalloIcon -Size 192 -OutPath (Join-Path $imgDir 'icon-192.png')
New-ToroGalloIcon -Size 512 -OutPath (Join-Path $imgDir 'icon-512.png')
Write-Output 'Iconos generados.'

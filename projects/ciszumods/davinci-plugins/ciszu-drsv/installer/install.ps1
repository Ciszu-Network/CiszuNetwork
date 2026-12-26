# ============================================================================
# Ciszu DRSV — Instalador para DaVinci Resolve (Windows / PowerShell)
# Proyecto oficial de Ciszu Network (CiszuMods / DaVinci Plugins).
# Cierra DaVinci Resolve antes de ejecutarlo y vuelve a abrirlo al terminar.
# ============================================================================
param(
  [switch]$DryRun,
  [switch]$KeepLegacy
)

$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
if (Test-Path (Join-Path $ScriptDir 'fuses\CiszuDRSV.fuse')) {
  $Root = $ScriptDir
} elseif (Test-Path (Join-Path $ScriptDir '..\fuses\CiszuDRSV.fuse')) {
  $Root = (Resolve-Path (Join-Path $ScriptDir '..')).Path
} else {
  Write-Error 'No se encontró fuses\CiszuDRSV.fuse junto al instalador.'
  exit 1
}

$AppDataFusion = Join-Path $env:APPDATA 'Blackmagic Design\DaVinci Resolve\Support\Fusion'
$LegacyFusion = Join-Path $env:APPDATA 'Blackmagic Design\DaVinci Resolve\Fusion'
$ResolveFusion = $AppDataFusion
if (-not (Test-Path (Join-Path $AppDataFusion 'Fuses')) -and (Test-Path $LegacyFusion)) {
  $ResolveFusion = $LegacyFusion
}
if ($env:CISZU_RESOLVE_FUSION_DIR) { $ResolveFusion = $env:CISZU_RESOLVE_FUSION_DIR }

function Copy-InstalledFile([string]$Src, [string]$Dst) {
  if ($DryRun) { Write-Host "  [dry-run] copiar $Src -> $Dst"; return }
  $dir = Split-Path -Parent $Dst
  if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
  Copy-Item -LiteralPath $Src -Destination $Dst -Force
}

$BackupDir = Join-Path $ResolveFusion ("CiszuDRSV-backup\" + (Get-Date -Format 'yyyyMMdd-HHmmss'))

Write-Host 'Ciszu DRSV 2.3.0 — instalación para DaVinci Resolve'
Write-Host "  Origen : $Root"
Write-Host "  Destino: $ResolveFusion"

Write-Host '[1/6] Fuse principal'
Copy-InstalledFile (Join-Path $Root 'fuses\CiszuDRSV.fuse') (Join-Path $ResolveFusion 'Fuses\Miscellaneous\CiszuDRSV.fuse')

Write-Host '[2/6] Plantillas Edición (Efecto + Generador) y Fusion'
$TplDst = Join-Path $ResolveFusion 'Templates\Edit\Effects\Ciszu'
Copy-InstalledFile (Join-Path $Root 'templates\Edit\Effects\Ciszu\CiszuDRSV.setting') (Join-Path $TplDst 'CiszuDRSV.setting')
$Png = Join-Path $Root 'templates\Edit\Effects\Ciszu\CiszuDRSV.png'
if (Test-Path $Png) { Copy-InstalledFile $Png (Join-Path $TplDst 'CiszuDRSV.png') }
$GenDir = Join-Path $Root 'templates\Edit\Generators\Ciszu'
if (Test-Path (Join-Path $GenDir 'CiszuDRSV.setting')) {
  $GenDst = Join-Path $ResolveFusion 'Templates\Edit\Generators\Ciszu'
  Copy-InstalledFile (Join-Path $GenDir 'CiszuDRSV.setting') (Join-Path $GenDst 'CiszuDRSV.setting')
  if (Test-Path (Join-Path $GenDir 'CiszuDRSV.png')) { Copy-InstalledFile (Join-Path $GenDir 'CiszuDRSV.png') (Join-Path $GenDst 'CiszuDRSV.png') }
}
$FusDir = Join-Path $Root 'templates\Fusion\Tools\Ciszu'
if (Test-Path (Join-Path $FusDir 'CiszuDRSV.setting')) {
  $FusDst = Join-Path $ResolveFusion 'Templates\Fusion\Tools\Ciszu'
  Copy-InstalledFile (Join-Path $FusDir 'CiszuDRSV.setting') (Join-Path $FusDst 'CiszuDRSV.setting')
  if (Test-Path (Join-Path $FusDir 'CiszuDRSV.png')) { Copy-InstalledFile (Join-Path $FusDir 'CiszuDRSV.png') (Join-Path $FusDst 'CiszuDRSV.png') }
}

Write-Host '[3/6] Extras (Sync Timeline y Scripts)'
$Fit = Join-Path $Root 'extras\ciszu_drsv_fit.py'
if (Test-Path $Fit) {
  Copy-InstalledFile $Fit (Join-Path $ResolveFusion 'Scripts\Ciszu\ciszu_drsv_fit.py')
  Copy-InstalledFile $Fit (Join-Path $ResolveFusion 'Scripts\Utility\Ciszu DRSV - Sync Timeline.py')
}

Write-Host '[4/6] Carpetas de caché y presets'
if (-not $DryRun) {
  New-Item -ItemType Directory -Path (Join-Path $env:USERPROFILE '.cache\ciszu-drsv') -Force | Out-Null
  New-Item -ItemType Directory -Path (Join-Path $env:USERPROFILE '.config\ciszu-drsv') -Force | Out-Null
}

Write-Host '[5/6] Versión anterior (CiszuMusicVisualizer / Visualizador Musical)'
if (-not $KeepLegacy) {
  $LegacyFiles = @(
    (Join-Path $ResolveFusion 'Fuses\Miscellaneous\CiszuMusicVisualizer.fuse'),
    (Join-Path $ResolveFusion 'Fuses\CiszuMusicVisualizer.fuse'),
    (Join-Path $ResolveFusion 'Templates\Edit\Effects\Ciszu\VisualizadorMusical.setting'),
    (Join-Path $ResolveFusion 'Templates\Edit\Effects\Ciszu\VisualizadorMusical.png')
  )
  foreach ($File in $LegacyFiles) {
    if (Test-Path $File) {
      if ($DryRun) {
        Write-Host "  [dry-run] respaldar y retirar $File"
      } else {
        if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }
        Copy-Item -LiteralPath $File -Destination $BackupDir -Force
        Remove-Item -LiteralPath $File -Force
      }
    }
  }
}

if ($DryRun) {
  Write-Host 'Simulación completada. No se modificó ningún archivo.'
  exit 0
}

Write-Host ''
Write-Host 'Instalación completada.'
Write-Host '  1. Reinicia DaVinci Resolve.'
Write-Host '  2. Edición: Efectos > Ciszu > Ciszu DRSV (o Generadores > Ciszu > Ciszu DRSV).'
Write-Host '  3. Fusion: Add Tool > Fuses > Ciszu DRSV o Plantillas > Herramientas > Ciszu DRSV.'
Write-Host '  4. Coloca tu audio en la pista de audio de la timeline y ejecuta Workspace > Scripts > Ciszu DRSV - Sync Timeline.'
Write-Host '  5. El plugin usará automáticamente el audio de la timeline (Audio: Auto Timeline).'
Write-Host ''
Write-Host 'Créditos: Ciszuko Antony / Ciszu Network — https://www.ciszu.run.place'

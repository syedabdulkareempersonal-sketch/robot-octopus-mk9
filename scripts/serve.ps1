param(
  [int]$StartPort = 8000,
  [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'

$rootDir = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$rootPrefix = $rootDir.TrimEnd('\', '/') + [System.IO.Path]::DirectorySeparatorChar

$mimeTypes = @{
  '.html'  = 'text/html; charset=utf-8'
  '.htm'   = 'text/html; charset=utf-8'
  '.js'    = 'application/javascript; charset=utf-8'
  '.mjs'   = 'application/javascript; charset=utf-8'
  '.css'   = 'text/css; charset=utf-8'
  '.json'  = 'application/json; charset=utf-8'
  '.svg'   = 'image/svg+xml'
  '.png'   = 'image/png'
  '.jpg'   = 'image/jpeg'
  '.jpeg'  = 'image/jpeg'
  '.webp'  = 'image/webp'
  '.ico'   = 'image/x-icon'
  '.ttf'   = 'font/ttf'
  '.otf'   = 'font/otf'
  '.woff'  = 'font/woff'
  '.woff2' = 'font/woff2'
  '.wav'   = 'audio/wav'
  '.mp3'   = 'audio/mpeg'
  '.mp4'   = 'video/mp4'
  '.webm'  = 'video/webm'
  '.txt'   = 'text/plain; charset=utf-8'
}

$listener = $null
$boundPort = $null

for ($port = $StartPort; $port -lt ($StartPort + 100); $port++) {
  $candidate = New-Object System.Net.HttpListener
  $candidate.Prefixes.Add("http://127.0.0.1:$port/")
  try {
    $candidate.Start()
    $listener = $candidate
    $boundPort = $port
    break
  } catch {
    $candidate.Close()
  }
}

if (-not $listener) {
  Write-Error "Could not bind a local port between $StartPort and $($StartPort + 99)."
  exit 1
}

$url = "http://127.0.0.1:$boundPort/"
Write-Host ""
Write-Host "  ==========================================================" -ForegroundColor DarkYellow
Write-Host "    OCTO-SYNTH MK.IX - Biomechanical Robotics & Teardown Lab" -ForegroundColor White
Write-Host "  ==========================================================" -ForegroundColor DarkYellow
Write-Host ""
Write-Host "    Live URL : $url" -ForegroundColor Green
Write-Host "    Folder   : $rootDir" -ForegroundColor Gray
Write-Host ""
Write-Host "    Keep this window open while viewing the app." -ForegroundColor Yellow
Write-Host "    Close this window or press Ctrl+C to stop the server." -ForegroundColor Yellow
Write-Host ""

if (-not $NoBrowser) {
  Start-Process $url | Out-Null
}

try {
  while ($listener.IsListening) {
    $contextTask = $listener.GetContextAsync()
    while (-not $contextTask.AsyncWaitHandle.WaitOne(200)) {
      if (-not $listener.IsListening) { break }
    }
    if (-not $listener.IsListening) { break }

    $context = $contextTask.GetAwaiter().GetResult()
    $request = $context.Request
    $response = $context.Response

    try {
      $rawPath = [System.Uri]::UnescapeDataString($request.Url.AbsolutePath)
      if ([string]::IsNullOrWhiteSpace($rawPath) -or $rawPath -eq '/') {
        $rawPath = '/index.html'
      }

      $relPath = $rawPath.TrimStart('/').Replace('/', [System.IO.Path]::DirectorySeparatorChar)
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $rootDir $relPath))

      if (-not $fullPath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        $response.StatusCode = 403
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('403 Forbidden')
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
      } elseif (Test-Path -LiteralPath $fullPath -PathType Leaf) {
        $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
        $contentType = if ($mimeTypes.ContainsKey($ext)) { $mimeTypes[$ext] } else { 'application/octet-stream' }
        $response.ContentType = $contentType
        $response.Headers['Cache-Control'] = 'no-cache'

        $fileBytes = [System.IO.File]::ReadAllBytes($fullPath)
        $response.ContentLength64 = $fileBytes.Length
        if ($request.HttpMethod -ne 'HEAD') {
          $response.OutputStream.Write($fileBytes, 0, $fileBytes.Length)
        }
      } else {
        $response.StatusCode = 404
        $bytes = [System.Text.Encoding]::UTF8.GetBytes('404 Not Found')
        $response.OutputStream.Write($bytes, 0, $bytes.Length)
      }
    } catch {
      try {
        $response.StatusCode = 500
      } catch {}
    } finally {
      try {
        $response.OutputStream.Close()
      } catch {}
    }
  }
} finally {
  if ($listener.IsListening) {
    $listener.Stop()
  }
  $listener.Close()
}

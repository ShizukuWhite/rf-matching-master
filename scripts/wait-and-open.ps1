$rfUrl = "http://localhost:3000/"
$rfDeadline = (Get-Date).AddMinutes(3)

while ((Get-Date) -lt $rfDeadline) {
    try {
        $rfResponse = Invoke-WebRequest -UseBasicParsing -Uri $rfUrl -TimeoutSec 2
        if ($rfResponse.StatusCode -ge 200 -and $rfResponse.StatusCode -lt 500) {
            Start-Process $rfUrl
            exit 0
        }
    }
    catch {
        # The development server may still be compiling on the first launch.
    }

    Start-Sleep -Milliseconds 500
}

exit 1

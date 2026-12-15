# Testing changes

Use Go 1.26.5 or later and Node.js 24. From src, run in PowerShell.

```powershell
go mod verify
go vet ./...
go test ./...
Get-ChildItem -File -Path *.test.cjs,*.test.mjs | ForEach-Object {
  node $_.FullName
  if ($LASTEXITCODE) { throw $_.Name }
}
```

For optional local integration tests set DEMO and REPLAY_DEMO to an absolute path to a raw CS2 demo with recorded voices and positions. Run go test -count=1 ./... again. Keep fixtures and logs private.

Test both interface languages. Use fictional player names in examples. Include steps, expected behavior, actual behavior and the package edition in bug reports. See SECURITY.md for sensitive issues.

## Licensing

Submit only code you have permission to contribute under GPL-3.0-only. Preserve third-party notices and identify any new dependencies and their licenses. Keep LICENSE identical to src/LICENSE, which is embedded in the application.

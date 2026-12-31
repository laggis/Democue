//go:build !windows

package main

import "context"

func systemCards(context.Context, bool) []cardSample { return nil }

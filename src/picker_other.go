//go:build !windows

package main

import "fmt"

func pickFolder() (string, error) { return "", fmt.Errorf("picker") }

//go:build !windows

package main

import "errors"

const surWindows = false

func ouvrirNavigateur(string)    {}
func resterEveille()             {}
func poserRaccourci() error      { return errors.New("Windows seulement") }
func arreterAutres()             {}
func majInstallee()              {}
func demarrageActif() bool       { return false }
func reglerDemarrage(bool) error { return errors.New("Windows seulement") }

package main

import (
	_ "embed"
	"errors"
	"io"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"syscall"
	"unsafe"
)

const surWindows = true
const cleRun = `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`

func cache(c *exec.Cmd) *exec.Cmd { c.SysProcAttr = &syscall.SysProcAttr{HideWindow: true}; return c }
func ouvrirNavigateur(u string) {
	exec.Command("rundll32", "url.dll,FileProtocolHandler", u).Start()
}

// Empêche la mise en veille tant que le programme est ouvert (l'écran peut s'éteindre).
func resterEveille() {
	syscall.NewLazyDLL("kernel32.dll").NewProc("SetThreadExecutionState").Call(uintptr(0x80000001))
	syscall.NewLazyDLL("kernel32.dll").NewProc("SetConsoleOutputCP").Call(65001)
}
func installe() string { return filepath.Join(dossier, "PoissonDAvril.exe") }
func demarrageActif() bool {
	b, err := cache(exec.Command("reg", "query", cleRun, "/v", "PoissonDAvril")).Output()
	return err == nil && strings.Contains(string(b), "PoissonDAvril")
}
func copier() error {
	e, err := os.Executable()
	if err != nil || strings.EqualFold(e, installe()) {
		return err
	}
	s, err := os.Open(e)
	if err != nil {
		return err
	}
	defer s.Close()
	b, err := io.ReadAll(s)
	if err != nil {
		return err
	}
	return ecrireFichier(installe(), b)
}
func reglerDemarrage(oui bool) error {
	if !oui {
		return cache(exec.Command("reg", "delete", cleRun, "/v", "PoissonDAvril", "/f")).Run()
	}
	if err := copier(); err != nil {
		return err
	}
	return cache(exec.Command("reg", "add", cleRun, "/v", "PoissonDAvril", "/t", "REG_SZ", "/d", `"`+installe()+`"`, "/f")).Run()
}

// Une nouvelle version lancée à la main remplace celle du démarrage automatique.
func majInstallee() {
	if _, err := os.Stat(installe()); err == nil {
		copier()
	}
}

//go:embed poisson.ico
var icone []byte

type objet struct{ vt *[24]uintptr }

func (o *objet) appel(n int, a ...uintptr) error {
	r, _, _ := syscall.SyscallN(o.vt[n], append([]uintptr{uintptr(unsafe.Pointer(o))}, a...)...)
	if int32(r) < 0 {
		return syscall.Errno(r)
	}
	return nil
}
func guid(a uint32, b, c uint16, d ...byte) *syscall.GUID {
	g := &syscall.GUID{Data1: a, Data2: b, Data3: c}
	copy(g.Data4[:], d)
	return g
}

// Icône « Poisson d'Avril » sur le bureau, vers une copie du programme qui reste en place.
func poserRaccourci() error {
	if err := copier(); err != nil {
		return err
	}
	ic := filepath.Join(dossier, "poisson.ico")
	if err := ecrireFichier(ic, icone); err != nil {
		return err
	}
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	ole := syscall.NewLazyDLL("ole32.dll")
	ole.NewProc("CoInitializeEx").Call(0, 2)
	defer ole.NewProc("CoUninitialize").Call()
	var p *uint16
	r, _, _ := syscall.NewLazyDLL("shell32.dll").NewProc("SHGetKnownFolderPath").Call(uintptr(unsafe.Pointer(guid(0xB4BFCC3A, 0xDB2C, 0x424C, 0xB0, 0x29, 0x7F, 0xE9, 0x9A, 0x87, 0xC6, 0x41))), 0, 0, uintptr(unsafe.Pointer(&p)))
	if int32(r) < 0 || p == nil {
		return errors.New("bureau introuvable")
	}
	bureau := syscall.UTF16ToString(unsafe.Slice(p, 1024)[:longueur(p)])
	ole.NewProc("CoTaskMemFree").Call(uintptr(unsafe.Pointer(p)))
	var l, f *objet
	base := []byte{0xC0, 0, 0, 0, 0, 0, 0, 0x46}
	r, _, _ = ole.NewProc("CoCreateInstance").Call(uintptr(unsafe.Pointer(guid(0x00021401, 0, 0, base...))), 0, 1, uintptr(unsafe.Pointer(guid(0x000214F9, 0, 0, base...))), uintptr(unsafe.Pointer(&l)))
	if int32(r) < 0 || l == nil {
		return errors.New("raccourci impossible")
	}
	defer l.appel(2)
	t := func(s string) uintptr {
		u, _ := syscall.UTF16PtrFromString(s)
		garder = append(garder, u)
		return uintptr(unsafe.Pointer(u))
	}
	defer func() { garder = nil }()
	for _, err := range []error{
		l.appel(20, t(installe())),
		l.appel(9, t(dossier)),
		l.appel(7, t("Ouvrir les transmissions de la crèche")),
		l.appel(17, t(ic), 0),
		l.appel(15, 7), // fenêtre noire réduite
		l.appel(0, uintptr(unsafe.Pointer(guid(0x0000010B, 0, 0, base...))), uintptr(unsafe.Pointer(&f))),
	} {
		if err != nil {
			return err
		}
	}
	defer f.appel(2)
	return f.appel(6, t(filepath.Join(bureau, "Poisson d'Avril.lnk")), 1)
}

var garder []*uint16 // textes gardés en mémoire pendant les appels à Windows

func longueur(p *uint16) int {
	n := 0
	for n < 1023 && *(*uint16)(unsafe.Add(unsafe.Pointer(p), n*2)) != 0 {
		n++
	}
	return n
}

// Ferme les autres exemplaires de Poisson d'Avril (jamais un autre programme).
// Les données ne risquent rien : chaque note est écrite dans un fichier complet avant de remplacer l'ancien.
func arreterAutres() {
	h, err := syscall.CreateToolhelp32Snapshot(syscall.TH32CS_SNAPPROCESS, 0)
	if err != nil {
		return
	}
	defer syscall.CloseHandle(h)
	var e syscall.ProcessEntry32
	e.Size = uint32(unsafe.Sizeof(e))
	for err = syscall.Process32First(h, &e); err == nil; err = syscall.Process32Next(h, &e) {
		n := strings.ToLower(syscall.UTF16ToString(e.ExeFile[:]))
		if !strings.HasPrefix(n, "poissondavril") || e.ProcessID == uint32(os.Getpid()) {
			continue
		}
		if p, err := syscall.OpenProcess(syscall.PROCESS_TERMINATE, false, e.ProcessID); err == nil {
			syscall.TerminateProcess(p, 0)
			syscall.CloseHandle(p)
		}
	}
}

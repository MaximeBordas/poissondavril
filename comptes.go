package main

import (
	"archive/zip"
	"bytes"
	"crypto/aes"
	"crypto/cipher"
	"crypto/pbkdf2"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"
)

type compte struct {
	ID, Nom, Role, Sel, Hash string
	Partage                  bool
	Fort                     bool // mot de passe d'au moins 12 caractères : connexion possible depuis Internet
}
type reglage struct{ Cle, Sel, Copie, Internet string }

var (
	cmu     sync.RWMutex
	comptes = []compte{}
	regl    reglage
	jmu     sync.Mutex
)

const tours = 600000

func alea(n int) string { b := make([]byte, n); rand.Read(b); return hex.EncodeToString(b) }
func hacher(m, sel string) string {
	k, _ := pbkdf2.Key(sha256.New, m, []byte(sel), tours, 32)
	return hex.EncodeToString(k)
}
func chargerComptes() error {
	cmu.Lock()
	defer cmu.Unlock()
	comptes, regl = []compte{}, reglage{}
	for f, v := range map[string]any{"comptes.json": &comptes, "reglages.json": &regl} {
		b, err := os.ReadFile(dDonnees(f))
		if os.IsNotExist(err) {
			continue
		}
		if err == nil {
			err = json.Unmarshal(b, v)
		}
		if err != nil {
			return err
		}
	}
	return nil
}
func enregComptes() error { return ecrireJSON(dDonnees("comptes.json"), comptes) }
func vide() bool          { cmu.RLock(); defer cmu.RUnlock(); return len(comptes) == 0 }

var factice = alea(16)

func verifier(nom, mdp string) *compte {
	cmu.RLock()
	var c *compte
	for i := range comptes {
		if strings.EqualFold(comptes[i].Nom, strings.TrimSpace(nom)) {
			x := comptes[i]
			c = &x
		}
	}
	cmu.RUnlock()
	sel, h := factice, ""
	if c != nil {
		sel, h = c.Sel, c.Hash
	}
	if subtle.ConstantTimeCompare([]byte(hacher(mdp, sel)), []byte(h)) == 1 {
		return c
	}
	return nil
}
func mdpFaible(m string) string {
	if (enLigne || adresseInternet() != "") && !fort(m) {
		return "Le mot de passe doit avoir au moins 12 caractères."
	}
	if len([]rune(m)) < 8 {
		return "Le mot de passe doit avoir au moins 8 caractères."
	}
	l := strings.ToLower(m)
	d := map[rune]bool{}
	for _, r := range l {
		d[r] = true
	}
	if len(d) < 4 || strings.Contains("01234567890123456789 98765432109876543210 azertyuiopqsdfghjklm", l) || strings.HasPrefix(l, "motdepasse") || strings.HasPrefix(l, "password") || strings.HasPrefix(l, "poisson") {
		return "Ce mot de passe est trop facile à deviner."
	}
	return ""
}

/* ---------- Journal : qui s'est connecté, qui a effacé. Jamais de contenu. Gardé 6 mois. ---------- */
func journal(qui, quoi string) {
	jmu.Lock()
	defer jmu.Unlock()
	f, err := os.OpenFile(dDonnees("journal.txt"), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err == nil {
		fmt.Fprintf(f, "%s\t%s\t%s\n", time.Now().Format("2006-01-02 15:04"), strings.NewReplacer("\t", " ", "\n", " ", "\r", " ").Replace(qui), quoi)
		f.Close()
	}
}
func lireJournal(n int) []string {
	jmu.Lock()
	defer jmu.Unlock()
	b, _ := os.ReadFile(dDonnees("journal.txt"))
	L := strings.Split(strings.TrimSpace(string(b)), "\n")
	if len(L) > n {
		L = L[len(L)-n:]
	}
	for i, j := 0, len(L)-1; i < j; i, j = i+1, j-1 {
		L[i], L[j] = L[j], L[i]
	}
	return L
}
func menageJournal() {
	jmu.Lock()
	defer jmu.Unlock()
	b, err := os.ReadFile(dDonnees("journal.txt"))
	if err != nil {
		return
	}
	lim := time.Now().AddDate(0, -6, 0).Format("2006-01-02")
	var o []string
	for _, l := range strings.Split(string(b), "\n") {
		if l >= lim {
			o = append(o, l)
		}
	}
	ecrireFichier(dDonnees("journal.txt"), []byte(strings.Join(o, "\n")+"\n"))
}

/* ---------- Sauvegardes chiffrées (AES-256-GCM, clé tirée de la phrase de sauvegarde) ---------- */
const entete = "POISSON1"

func cleDe(phrase, sel string) []byte {
	k, _ := pbkdf2.Key(sha256.New, strings.TrimSpace(phrase), []byte(sel), tours, 32)
	return k
}
func fabriquer() ([]byte, error) {
	cmu.RLock()
	r := regl
	cmu.RUnlock()
	k, err := hex.DecodeString(r.Cle)
	if err != nil || len(k) != 32 {
		return nil, errors.New("phrase de sauvegarde absente")
	}
	var z bytes.Buffer
	w := zip.NewWriter(&z)
	mu.RLock()
	err = filepath.WalkDir(dDonnees(), func(f string, e os.DirEntry, err error) error {
		if err != nil || e.IsDir() || strings.HasSuffix(f, ".tmp") {
			return err
		}
		n, _ := filepath.Rel(dDonnees(), f)
		b, err := os.ReadFile(f)
		if err != nil {
			return err
		}
		o, err := w.Create(filepath.ToSlash(n))
		if err == nil {
			_, err = o.Write(b)
		}
		return err
	})
	mu.RUnlock()
	if err != nil {
		return nil, err
	}
	if err = w.Close(); err != nil {
		return nil, err
	}
	g, err := gcm(k)
	if err != nil {
		return nil, err
	}
	nonce := make([]byte, 12)
	rand.Read(nonce)
	sel, _ := hex.DecodeString(r.Sel)
	t := append(append([]byte(entete), sel...), nonce...)
	return g.Seal(t, nonce, z.Bytes(), []byte(entete)), nil
}
func gcm(k []byte) (cipher.AEAD, error) {
	b, err := aes.NewCipher(k)
	if err != nil {
		return nil, err
	}
	return cipher.NewGCM(b)
}
func restaurer(b []byte, phrase string) error {
	if len(b) < 60 || string(b[:8]) != entete {
		return errors.New("Ce fichier n'est pas une sauvegarde de Poisson d'Avril.")
	}
	g, err := gcm(cleDe(phrase, hex.EncodeToString(b[8:24])))
	if err != nil {
		return err
	}
	clair, err := g.Open(nil, b[24:36], b[36:], []byte(entete))
	if err != nil {
		return errors.New("Phrase de sauvegarde incorrecte, ou fichier abîmé.")
	}
	z, err := zip.NewReader(bytes.NewReader(clair), int64(len(clair)))
	if err != nil {
		return err
	}
	for _, f := range z.File {
		if !filepath.IsLocal(filepath.FromSlash(f.Name)) {
			return errors.New("Sauvegarde refusée.")
		}
		o, err := f.Open()
		if err != nil {
			return err
		}
		d, err := io.ReadAll(io.LimitReader(o, 64<<20))
		o.Close()
		if err == nil {
			err = ecrireFichier(dDonnees(filepath.FromSlash(f.Name)), d)
		}
		if err != nil {
			return err
		}
	}
	return charger()
}

var smu sync.Mutex

func sauver() (string, error) {
	smu.Lock()
	defer smu.Unlock()
	b, err := fabriquer()
	if err != nil {
		return "", err
	}
	n := "sauvegarde-" + time.Now().Format("2006-01-02") + ".poisson"
	d := filepath.Join(dossier, "sauvegardes")
	if err := ecrireFichier(filepath.Join(d, n), b); err != nil {
		return "", err
	}
	elaguer(d)
	cmu.RLock()
	c := regl.Copie
	cmu.RUnlock()
	if c != "" {
		if s, err := os.Stat(c); err != nil || !s.IsDir() {
			return "Sauvegarde faite sur ce PC, mais la clé USB ou le dossier de copie est introuvable.", nil
		}
		if err := ecrireFichier(filepath.Join(c, n), b); err != nil {
			return "Sauvegarde faite sur ce PC, mais la copie a échoué.", nil
		}
		elaguer(c)
		return "Sauvegarde faite sur ce PC et dans le dossier de copie.", nil
	}
	if enLigne {
		return "Sauvegarde faite sur le serveur. Téléchargez-la aussi pour en garder une copie ailleurs.", nil
	}
	return "Sauvegarde faite sur ce PC.", nil
}
func liste(d string) []string {
	L, _ := filepath.Glob(filepath.Join(d, "sauvegarde-????-??-??.poisson"))
	sort.Strings(L)
	return L
}
func elaguer(d string) { // on garde 30 jours, et toujours la dernière
	lim := "sauvegarde-" + time.Now().AddDate(0, 0, -30).Format("2006-01-02")
	L := liste(d)
	for len(L) > 1 && filepath.Base(L[0]) < lim {
		os.Remove(L[0])
		L = L[1:]
	}
}
func boucleSauvegarde() {
	menageJournal()
	jour := ""
	for {
		if t := time.Now(); !vide() && jour != t.Format("2006-01-02") {
			L := liste(filepath.Join(dossier, "sauvegardes"))
			hier := len(L) == 0 || filepath.Base(L[len(L)-1]) < "sauvegarde-"+t.AddDate(0, 0, -1).Format("2006-01-02")
			if hier || t.Hour() >= 18 { // rattrapage au démarrage, puis chaque soir
				if _, err := sauver(); err == nil && t.Hour() >= 18 {
					jour = t.Format("2006-01-02")
				}
			}
		}
		time.Sleep(10 * time.Minute)
	}
}

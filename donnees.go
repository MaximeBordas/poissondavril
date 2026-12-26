package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
)

type doc = map[string]any

var (
	mu      sync.RWMutex
	docs    = map[string]doc{}
	abonnes = map[chan string]bool{}
	reSeg   = regexp.MustCompile(`^[A-Za-z0-9_~-][A-Za-z0-9_~.-]{0,150}$`)
)

func dDonnees(p ...string) string {
	return filepath.Join(append([]string{dossier, "donnees"}, p...)...)
}

func cheminOK(p string, pair bool) bool {
	s := strings.Split(p, "/")
	if len(s) > 6 || (len(s)%2 == 0) != pair {
		return false
	}
	for _, x := range s {
		if !reSeg.MatchString(x) || strings.HasSuffix(x, ".") {
			return false
		}
	}
	return true
}
func fichierDoc(p string) string {
	return dDonnees(append([]string{"db"}, strings.Split(p+".json", "/")...)...)
}

func charger() error {
	racine := dDonnees("db")
	if err := os.MkdirAll(racine, 0o700); err != nil {
		return err
	}
	m := map[string]doc{}
	err := filepath.WalkDir(racine, func(f string, e os.DirEntry, err error) error {
		if err != nil || e.IsDir() || !strings.HasSuffix(f, ".json") {
			return err
		}
		b, err := os.ReadFile(f)
		if err != nil {
			return err
		}
		var d doc
		if err := json.Unmarshal(b, &d); err != nil {
			return errors.New("fichier abîmé : " + f)
		}
		r, _ := filepath.Rel(racine, f)
		m[strings.TrimSuffix(filepath.ToSlash(r), ".json")] = d
		return nil
	})
	if err != nil {
		return err
	}
	mu.Lock()
	docs = m
	mu.Unlock()
	return chargerComptes()
}

func fusion(a, b doc) doc {
	r := doc{}
	for k, v := range a {
		r[k] = v
	}
	for k, v := range b {
		if m, ok := v.(map[string]any); ok {
			anc, _ := r[k].(map[string]any)
			r[k] = fusion(anc, m)
		} else {
			r[k] = v
		}
	}
	return r
}

var errAbsent = errors.New("absent")

func ecrire(op, p string, d doc) error {
	mu.Lock()
	defer mu.Unlock()
	switch op {
	case "delete":
		if err := os.Remove(fichierDoc(p)); err != nil && !os.IsNotExist(err) {
			return err
		}
		delete(docs, p)
	case "set", "update":
		n := d
		if op == "update" {
			a, ok := docs[p]
			if !ok {
				return errAbsent
			}
			n = fusion(a, d)
		}
		if err := ecrireJSON(fichierDoc(p), n); err != nil {
			return err
		}
		docs[p] = n
	default:
		return errors.New("op")
	}
	for c := range abonnes {
		select {
		case c <- p:
		default: // appareil trop lent : il relira tout
			select {
			case <-c:
			default:
			}
			select {
			case c <- "*":
			default:
			}
		}
	}
	return nil
}

/* ---------- Droits ---------- */
const direction, equipe, cuisine = "direction", "equipe", "cuisine"

func genre(p string) string { // enfants | pieces | reglages | menus | jours | feuilles
	s := strings.Split(p, "/")
	if s[0] == "mois" && len(s) >= 3 {
		return s[2]
	}
	return s[0]
}
func peutLire(role, p string) bool {
	switch genre(p) {
	case "enfants", "menus", "jours":
		return true
	case "pieces", "feuilles":
		return role != cuisine
	case "reglages":
		return true
	}
	return false
}
func peutEcrire(role, op, p string, d doc) bool {
	if role == direction {
		switch genre(p) {
		case "enfants", "pieces", "reglages", "menus", "jours", "feuilles":
			return true
		}
		return false
	}
	switch genre(p) {
	case "menus":
		return role == cuisine && op != "delete"
	case "feuilles":
		return role == equipe && op != "delete"
	case "jours":
		_, vu := d["vu"]
		return role == equipe && op != "delete" && !vu
	case "pieces": // l'équipe peut joindre une nouvelle ordonnance, jamais une autorisation
		mu.RLock()
		_, existe := docs[p]
		mu.RUnlock()
		return role == equipe && op == "set" && !existe && d["type"] == "ord"
	}
	return false
}

// La cuisine ne reçoit que ce qui sert aux repas.
func filtre(role, p string, d doc) doc {
	if role != cuisine {
		return d
	}
	r := doc{}
	garder := func(src doc, dst doc, ks ...string) {
		for _, k := range ks {
			if v, ok := src[k]; ok {
				dst[k] = v
			}
		}
	}
	switch genre(p) {
	case "enfants":
		garder(d, r, "prenom", "nom", "sexe", "section", "semaine", "debut", "fin", "allergies", "regime", "biberon")
		if s, _ := d["pai"].(string); s != "" {
			r["pai"] = "oui"
		}
	case "jours":
		garder(d, r, "date", "enfant", "section", "ar", "dep", "prevu")
		if s, _ := d["abs"].(string); s != "" {
			r["abs"] = "Absent"
		}
		ev := doc{}
		if m, ok := d["ev"].(map[string]any); ok {
			for k, v := range m {
				if e, ok := v.(map[string]any); ok && (e["t"] == "dej" || e["t"] == "gou") {
					n := doc{}
					garder(e, n, "t", "h", "pu", "en", "pl", "de", "go")
					ev[k] = n
				}
			}
		}
		r["ev"] = ev
	case "reglages":
	default:
		return d
	}
	return r
}

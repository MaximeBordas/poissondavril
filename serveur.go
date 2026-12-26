package main

import (
	"bytes"
	"crypto/subtle"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"
)

type session struct {
	compte string
	debut  time.Time
}

var (
	semu     sync.Mutex
	sessions = map[string]session{}
	echecs   = map[string][]time.Time{}
)

const duree = 12 * time.Hour

func jetonDe(r *http.Request) string {
	c, err := r.Cookie("__Host-poisson")
	if err != nil {
		return ""
	}
	return c.Value
}
func qui(r *http.Request) (*compte, session) {
	semu.Lock()
	s, ok := sessions[jetonDe(r)]
	if ok && time.Since(s.debut) > duree {
		delete(sessions, jetonDe(r))
		ok = false
	}
	semu.Unlock()
	if !ok {
		return nil, s
	}
	cmu.RLock()
	defer cmu.RUnlock()
	for _, c := range comptes {
		if c.ID == s.compte {
			return &c, s
		}
	}
	return nil, s
}
func cookie(w http.ResponseWriter, v string, age int) {
	http.SetCookie(w, &http.Cookie{Name: "__Host-poisson", Value: v, Path: "/", HttpOnly: true, Secure: true, SameSite: http.SameSiteStrictMode, MaxAge: age})
}
func bloque(k string) bool {
	semu.Lock()
	defer semu.Unlock()
	var n []time.Time
	for _, t := range echecs[k] {
		if time.Since(t) < time.Minute {
			n = append(n, t)
		}
	}
	if len(n) == 0 {
		delete(echecs, k)
	} else {
		echecs[k] = n
	}
	return len(n) >= 5
}
func echec(ks ...string) {
	semu.Lock()
	for _, k := range ks {
		echecs[k] = append(echecs[k], time.Now())
	}
	semu.Unlock()
}
func rep(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}
func non(w http.ResponseWriter, code int, m string) { rep(w, code, doc{"erreur": m}) }
func lire(w http.ResponseWriter, r *http.Request, v any) bool {
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10)).Decode(v) != nil {
		non(w, 400, "Demande illisible.")
		return false
	}
	return true
}

func routes() http.Handler {
	m := http.NewServeMux()
	avec := func(roles string, f func(http.ResponseWriter, *http.Request, *compte, session)) http.HandlerFunc {
		return func(w http.ResponseWriter, r *http.Request) {
			c, s := qui(r)
			if c == nil {
				non(w, 401, "Connectez-vous.")
				return
			}
			if roles != "" && !strings.Contains(roles, c.Role) {
				non(w, 403, "Vous n'avez pas ce droit.")
				return
			}
			f(w, r, c, s)
		}
	}
	m.HandleFunc("GET /", func(w http.ResponseWriter, r *http.Request) {
		p := path.Clean(r.URL.Path)
		c, s := qui(r)
		switch p {
		case "/":
			if vide() {
				p = "/premiere.html"
			} else if c == nil {
				p = "/connexion.html"
			} else {
				p = "/index.html"
			}
		case "/comptes":
			if c == nil || c.Role != direction {
				http.Redirect(w, r, "/", 302)
				return
			}
			p = "/comptes.html"
		case "/session.js":
			w.Header().Set("Content-Type", "text/javascript; charset=utf-8")
			if c == nil {
				io.WriteString(w, "location.replace('/')")
				return
			}
			b, _ := json.Marshal(doc{"nom": c.Nom, "role": c.Role, "partage": c.Partage, "enLigne": enLigne, "internet": adresseInternet() != "", "frais": time.Since(s.debut) < 20*time.Second})
			w.Write([]byte("window.LOCAL=" + string(b) + ";")) // json.Marshal échappe < et >
			return
		}
		b, err := web.ReadFile("web" + p)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		if p == "/index.html" {
			b = bytes.Replace(b, []byte(`<script src="app.js"`), []byte(`<script src="session.js" defer></script><script src="local.js" defer></script><script src="app.js"`), 1)
		}
		t := map[string]string{".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".woff2": "font/woff2", ".png": "image/png"}[path.Ext(p)]
		if path.Ext(p) == ".html" {
			if enLigne {
				b = bytes.Replace(b, []byte("<html"), []byte("<html data-enligne"), 1)
			}
			b = bytes.Replace(b, []byte("</title>"), []byte(`</title><link rel="icon" href="/icone.png"><link rel="apple-touch-icon" href="/icone.png">`), 1)
		}
		w.Header().Set("Content-Type", t)
		w.Write(b)
	})

	/* Première ouverture : seulement depuis ce PC */
	m.HandleFunc("POST /api/premiere", func(w http.ResponseWriter, r *http.Request) {
		if !surPlace(w, r, "La première installation se fait sur l'ordinateur de la crèche.") {
			return
		}
		if !vide() {
			non(w, 403, "L'application est déjà installée.")
			return
		}
		var d struct{ Nom, Mdp, Phrase string }
		if !lire(w, r, &d) {
			return
		}
		d.Nom = strings.TrimSpace(d.Nom)
		if d.Nom == "" {
			non(w, 400, "Écrivez votre prénom.")
			return
		}
		if e := mdpFaible(d.Mdp); e != "" {
			non(w, 400, e)
			return
		}
		if len([]rune(strings.TrimSpace(d.Phrase))) < 12 {
			non(w, 400, "La phrase de sauvegarde doit avoir au moins 12 caractères.")
			return
		}
		sel, sb := alea(16), alea(16)
		cmu.Lock()
		regl = reglage{Sel: sb, Cle: fmt.Sprintf("%x", cleDe(d.Phrase, sb))}
		err := ecrireJSON(dDonnees("reglages.json"), regl)
		if err == nil && len(comptes) == 0 {
			comptes = []compte{{ID: alea(8), Nom: d.Nom, Role: direction, Sel: sel, Hash: hacher(d.Mdp, sel), Fort: fort(d.Mdp)}}
			err = enregComptes()
		}
		cmu.Unlock()
		if err != nil {
			non(w, 500, "L'enregistrement a échoué.")
			return
		}
		n := importer()
		journal(d.Nom, "installation")
		ouvrirSession(w, comptes[0].ID)
		rep(w, 200, doc{"enfants": n})
	})
	m.HandleFunc("POST /api/restaurer", func(w http.ResponseWriter, r *http.Request) {
		if !surPlace(w, r, "La restauration se fait sur l'ordinateur de la crèche, avant toute installation.") {
			return
		}
		if !vide() {
			non(w, 403, "La restauration se fait avant toute installation.")
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 2<<30)
		f, _, err := r.FormFile("fichier")
		if err != nil {
			non(w, 400, "Choisissez le fichier de sauvegarde.")
			return
		}
		b, err := io.ReadAll(f)
		if err == nil {
			err = restaurer(b, r.FormValue("phrase"))
		}
		if err != nil {
			non(w, 400, err.Error())
			return
		}
		journal("-", "restauration d'une sauvegarde")
		rep(w, 200, doc{"ok": true})
	})
	m.HandleFunc("POST /api/connexion", func(w http.ResponseWriter, r *http.Request) {
		var d struct{ Nom, Mdp string }
		if !lire(w, r, &d) {
			return
		}
		ki, kn := "ip:"+fmt.Sprint(ipDe(r)), "nom:"+strings.ToLower(strings.TrimSpace(d.Nom))
		if bloque(ki) || bloque(kn) {
			non(w, 429, "Trop d'essais. Attendez une minute.")
			return
		}
		c := verifier(d.Nom, d.Mdp)
		if c == nil {
			echec(ki, kn)
			journal("-", "connexion refusée")
			non(w, 401, "Le prénom ou le mot de passe est incorrect.")
			return
		}
		if internetOK(r) && !fort(d.Mdp) {
			non(w, 403, "Votre mot de passe est trop court pour une connexion depuis Internet. Demandez à la direction un mot de passe d'au moins 12 caractères.")
			return
		}
		if fort(d.Mdp) && !c.Fort { // comptes créés avant la version 8
			cmu.Lock()
			for i := range comptes {
				if comptes[i].ID == c.ID {
					comptes[i].Fort = true
				}
			}
			enregComptes()
			cmu.Unlock()
		}
		ouvrirSession(w, c.ID)
		if internetOK(r) {
			journal(c.Nom, "connexion depuis Internet")
		} else {
			journal(c.Nom, "connexion")
		}
		rep(w, 200, doc{"ok": true})
	})
	/* Mot de passe oublié : sur ce PC seulement, avec la phrase de sauvegarde, pour un compte de direction */
	m.HandleFunc("POST /api/oubli", func(w http.ResponseWriter, r *http.Request) {
		if !surPlace(w, r, "Cette étape se fait sur l'ordinateur de la crèche.") {
			return
		}
		var d struct{ Nom, Phrase, Mdp string }
		if !lire(w, r, &d) {
			return
		}
		if bloque("oubli") {
			non(w, 429, "Trop d'essais. Attendez une minute.")
			return
		}
		if e := mdpFaible(d.Mdp); e != "" {
			non(w, 400, e)
			return
		}
		cmu.RLock()
		rg := regl
		cmu.RUnlock()
		if rg.Cle == "" || subtle.ConstantTimeCompare([]byte(fmt.Sprintf("%x", cleDe(d.Phrase, rg.Sel))), []byte(rg.Cle)) != 1 {
			echec("oubli")
			journal("-", "mot de passe oublié : phrase refusée")
			non(w, 400, "La phrase de sauvegarde est incorrecte. Vérifiez les majuscules, les accents et les espaces.")
			return
		}
		sel := alea(16)
		h := hacher(d.Mdp, sel)
		id := ""
		var dirs []string
		cmu.Lock()
		for i := range comptes {
			if comptes[i].Role != direction {
				continue
			}
			dirs = append(dirs, comptes[i].Nom)
			if strings.EqualFold(comptes[i].Nom, strings.TrimSpace(d.Nom)) {
				comptes[i].Sel, comptes[i].Hash, comptes[i].Fort, id = sel, h, fort(d.Mdp), comptes[i].ID
			}
		}
		var err error
		if id != "" {
			err = enregComptes()
		}
		cmu.Unlock()
		if id == "" { // la phrase est bonne : on peut rappeler les prénoms
			non(w, 400, "Ce prénom n'est pas celui d'un compte de direction. Prénoms possibles : "+strings.Join(dirs, ", ")+".")
			return
		}
		if err != nil {
			non(w, 500, "L'enregistrement a échoué.")
			return
		}
		semu.Lock()
		for k, x := range sessions {
			if x.compte == id {
				delete(sessions, k)
			}
		}
		delete(echecs, "nom:"+strings.ToLower(strings.TrimSpace(d.Nom)))
		semu.Unlock()
		journal(strings.TrimSpace(d.Nom), "mot de passe refait avec la phrase de sauvegarde")
		ouvrirSession(w, id)
		rep(w, 200, doc{"ok": true})
	})
	m.HandleFunc("POST /api/sortie", func(w http.ResponseWriter, r *http.Request) {
		semu.Lock()
		delete(sessions, jetonDe(r))
		semu.Unlock()
		cookie(w, "", -1)
		rep(w, 200, doc{"ok": true})
	})
	m.HandleFunc("POST /api/verif", avec("", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		var d struct{ Mdp string }
		if !lire(w, r, &d) {
			return
		}
		k := "verif:" + c.ID
		if bloque(k) {
			non(w, 429, "Trop d'essais. Attendez une minute.")
			return
		}
		if verifier(c.Nom, d.Mdp) == nil {
			echec(k)
			non(w, 400, "Ce n'est pas le bon mot de passe.")
			return
		}
		rep(w, 200, doc{"ok": true})
	}))

	m.HandleFunc("POST /api/trace", avec(direction, func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		journal(c.Nom, "données exportées")
		rep(w, 200, doc{"ok": true})
	}))

	/* Données */
	m.HandleFunc("GET /api/col", avec("", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		p := r.URL.Query().Get("c")
		if !cheminOK(p, false) {
			non(w, 400, "chemin")
			return
		}
		type l struct {
			ID   string `json:"id"`
			Data doc    `json:"data"`
		}
		o := []l{}
		if peutLire(c.Role, p) {
			mu.RLock()
			for k, d := range docs {
				if x, ok := strings.CutPrefix(k, p+"/"); ok && !strings.Contains(x, "/") {
					o = append(o, l{x, filtre(c.Role, k, d)})
				}
			}
			mu.RUnlock()
		}
		sort.Slice(o, func(i, j int) bool { return o[i].ID < o[j].ID })
		rep(w, 200, o)
	}))
	m.HandleFunc("GET /api/doc", avec("", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		p := r.URL.Query().Get("p")
		if !cheminOK(p, true) {
			non(w, 400, "chemin")
			return
		}
		mu.RLock()
		d, ok := docs[p]
		mu.RUnlock()
		if !ok || !peutLire(c.Role, p) {
			rep(w, 200, doc{"existe": false})
			return
		}
		rep(w, 200, doc{"existe": true, "data": filtre(c.Role, p, d)})
	}))
	m.HandleFunc("POST /api/ecrire", avec("", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		var d struct {
			Op, Path string
			Data     doc
		}
		if !lire(w, r, &d) {
			return
		}
		if !cheminOK(d.Path, true) || (d.Op != "delete" && d.Data == nil) {
			non(w, 400, "chemin")
			return
		}
		if !peutEcrire(c.Role, d.Op, d.Path, d.Data) {
			non(w, 403, "Vous n'avez pas ce droit.")
			return
		}
		switch err := ecrire(d.Op, d.Path, d.Data); err {
		case nil:
			if d.Op == "delete" && (genre(d.Path) == "enfants" || genre(d.Path) == "pieces") {
				journal(c.Nom, map[string]string{"enfants": "dossier d'enfant effacé", "pieces": "document supprimé"}[genre(d.Path)])
			}
			rep(w, 200, doc{"ok": true})
		case errAbsent:
			non(w, 404, "absent")
		default:
			non(w, 500, "L'enregistrement a échoué.")
		}
	}))
	m.HandleFunc("GET /api/suivi", avec("", func(w http.ResponseWriter, r *http.Request, c *compte, s session) {
		f, ok := w.(http.Flusher)
		if !ok {
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		ch := make(chan string, 64)
		mu.Lock()
		abonnes[ch] = true
		mu.Unlock()
		defer func() { mu.Lock(); delete(abonnes, ch); mu.Unlock() }()
		fmt.Fprint(w, "data: *\n\n")
		f.Flush()
		t := time.NewTicker(20 * time.Second)
		defer t.Stop()
		for {
			select {
			case <-r.Context().Done():
				return
			case p := <-ch:
				if p != "*" && !peutLire(c.Role, p) {
					continue
				}
				if p != "*" { // la collection suffit : jamais l'identifiant d'un enfant
					p = path.Dir(p)
				}
				fmt.Fprintf(w, "data: %s\n\n", p)
			case <-t.C:
				if x, _ := qui(r); x == nil {
					return
				}
				fmt.Fprint(w, ": ok\n\n")
			}
			f.Flush()
		}
	}))

	/* Documents joints */
	types := map[string]string{"application/pdf": "%PDF-", "image/jpeg": "\xff\xd8\xff", "image/png": "\x89PNG\r\n", "image/webp": "RIFF"}
	reID := regexp.MustCompile(`^[0-9a-f]{32}$`)
	m.HandleFunc("POST /api/fichier", avec("direction equipe", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		b, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 10<<20))
		t := r.Header.Get("Content-Type")
		if err != nil || types[t] == "" || !bytes.HasPrefix(b, []byte(types[t])) {
			non(w, 415, "Choisissez un vrai fichier PDF, JPG ou PNG de 10 Mo au maximum.")
			return
		}
		id := alea(16)
		if ecrireFichier(dDonnees("fichiers", id), append([]byte(t+"\n"), b...)) != nil {
			non(w, 500, "L'enregistrement a échoué.")
			return
		}
		rep(w, 200, doc{"id": id, "url": "/_blob/" + id, "sizeBytes": len(b), "contentType": t})
	}))
	m.HandleFunc("GET /_blob/{id}", avec("direction equipe", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		id := r.PathValue("id")
		if !reID.MatchString(id) {
			http.NotFound(w, r)
			return
		}
		b, err := os.ReadFile(dDonnees("fichiers", id))
		i := bytes.IndexByte(b, '\n')
		if err != nil || i < 0 {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", string(b[:i]))
		w.Header().Set("Content-Security-Policy", "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; object-src 'self'; frame-ancestors 'none'")
		w.Header().Set("Content-Disposition", "inline")
		w.Write(b[i+1:])
	}))
	m.HandleFunc("POST /api/fichier/supprimer", avec("direction equipe", func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		var d struct{ ID string }
		if !lire(w, r, &d) {
			return
		}
		if !reID.MatchString(d.ID) {
			non(w, 400, "id")
			return
		}
		if c.Role != direction { // l'équipe ne retire qu'un fichier qui n'est rattaché à rien
			mu.RLock()
			for _, x := range docs {
				if f, ok := x["fichier"].(map[string]any); ok && f["id"] == d.ID {
					mu.RUnlock()
					non(w, 403, "Vous n'avez pas ce droit.")
					return
				}
			}
			mu.RUnlock()
		}
		err := os.Remove(dDonnees("fichiers", d.ID))
		rep(w, 200, doc{"deleted": err == nil})
	}))

	/* Comptes et sauvegardes : direction */
	m.HandleFunc("GET /api/comptes", avec(direction, func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		L := []doc{}
		cmu.RLock()
		for _, x := range comptes {
			L = append(L, doc{"id": x.ID, "nom": x.Nom, "role": x.Role, "partage": x.Partage, "court": !x.Fort, "moi": x.ID == c.ID})
		}
		copie := regl.Copie
		cmu.RUnlock()
		S := []string{}
		for _, f := range liste(filepath.Join(dossier, "sauvegardes")) {
			S = append(S, strings.TrimSuffix(strings.TrimPrefix(filepath.Base(f), "sauvegarde-"), ".poisson"))
		}
		A := []string{}
		for _, a := range adresses() {
			A = append(A, "http://"+a+":"+portHTTP)
		}
		if enLigne {
			A = []string{"https://" + r.Host}
		}
		rep(w, 200, doc{"comptes": L, "copie": copie, "internet": adresseInternet(), "sauvegardes": S, "adresses": A, "journal": lireJournal(60), "empreinte": empreinteCert(), "demarrage": demarrageActif(), "windows": surWindows, "surPC": !enLigne && !relaye(r) && ipDe(r).IsLoopback()})
	}))
	m.HandleFunc("POST /api/comptes", avec(direction, func(w http.ResponseWriter, r *http.Request, moi *compte, _ session) {
		var d struct {
			Action, ID, Nom, Role, Mdp, Ancien, Copie, Internet string
			Partage                                             bool
		}
		if !lire(w, r, &d) {
			return
		}
		d.Nom = strings.TrimSpace(d.Nom)
		switch d.Action {
		case "ajouter":
			if d.Nom == "" || len(d.Nom) > 60 || (d.Role != direction && d.Role != equipe && d.Role != cuisine) {
				non(w, 400, "Écrivez un prénom et choisissez un rôle.")
				return
			}
			if e := mdpFaible(d.Mdp); e != "" {
				non(w, 400, e)
				return
			}
			sel := alea(16)
			n := compte{ID: alea(8), Nom: d.Nom, Role: d.Role, Partage: d.Partage && d.Role != direction, Sel: sel, Hash: hacher(d.Mdp, sel), Fort: fort(d.Mdp)}
			cmu.Lock()
			for _, x := range comptes {
				if strings.EqualFold(x.Nom, d.Nom) {
					cmu.Unlock()
					non(w, 400, "Ce nom existe déjà. Ajoutez l'initiale du nom de famille.")
					return
				}
			}
			comptes = append(comptes, n)
			err := enregComptes()
			cmu.Unlock()
			if err != nil {
				non(w, 500, "L'enregistrement a échoué.")
				return
			}
			journal(moi.Nom, "compte créé : "+d.Nom)
		case "mdp", "supprimer":
			if d.Action == "mdp" {
				if e := mdpFaible(d.Mdp); e != "" {
					non(w, 400, e)
					return
				}
			} else if d.ID == moi.ID {
				non(w, 400, "Vous ne pouvez pas supprimer votre propre compte.")
				return
			}
			if d.ID == moi.ID && verifier(moi.Nom, d.Ancien) == nil {
				non(w, 400, "Votre mot de passe actuel est incorrect.")
				return
			}
			sel := alea(16)
			h := ""
			if d.Action == "mdp" {
				h = hacher(d.Mdp, sel)
			}
			nom := ""
			cmu.Lock()
			for i := range comptes {
				if comptes[i].ID == d.ID {
					nom = comptes[i].Nom
					if d.Action == "mdp" {
						comptes[i].Sel, comptes[i].Hash, comptes[i].Fort = sel, h, fort(d.Mdp)
					} else {
						comptes = append(comptes[:i:i], comptes[i+1:]...)
					}
					break
				}
			}
			err := enregComptes()
			cmu.Unlock()
			if nom == "" || err != nil {
				non(w, 500, "Le changement n'a pas été enregistré.")
				return
			}
			semu.Lock()
			for k, s := range sessions {
				if s.compte == d.ID && k != jetonDe(r) {
					delete(sessions, k)
				}
			}
			semu.Unlock()
			journal(moi.Nom, map[string]string{"mdp": "mot de passe changé : ", "supprimer": "compte supprimé : "}[d.Action]+nom)
		case "sauver":
			t, err := sauver()
			if err != nil {
				non(w, 500, "La sauvegarde a échoué : "+err.Error())
				return
			}
			rep(w, 200, doc{"message": t})
			return
		case "copie", "internet", "demarrage", "stopdemarrage", "icone":
			if enLigne || relaye(r) || !ipDe(r).IsLoopback() {
				non(w, 403, "Ce réglage se fait sur l'ordinateur de la crèche.")
				return
			}
			var err error
			if d.Action == "copie" {
				d.Copie = strings.TrimSpace(d.Copie)
				if d.Copie != "" {
					if s, e := os.Stat(d.Copie); e != nil || !s.IsDir() || !filepath.IsAbs(d.Copie) {
						non(w, 400, "Ce dossier est introuvable. Exemple pour une clé USB : E:\\")
						return
					}
				}
				cmu.Lock()
				regl.Copie = d.Copie
				err = ecrireJSON(dDonnees("reglages.json"), regl)
				cmu.Unlock()
			} else if d.Action == "internet" {
				a, ok := lireAdresse(d.Internet)
				if !ok {
					non(w, 400, "Cette adresse n'est pas correcte. Exemple : https://creche.exemple.ts.net")
					return
				}
				if verifier(moi.Nom, d.Mdp) == nil {
					non(w, 400, "Votre mot de passe est incorrect.")
					return
				}
				if a != "" && !fort(d.Mdp) {
					non(w, 400, "Choisissez d'abord pour vous un mot de passe d'au moins 12 caractères, dans la liste des comptes.")
					return
				}
				cmu.Lock()
				regl.Internet = a
				err = ecrireJSON(dDonnees("reglages.json"), regl)
				cmu.Unlock()
				if a == "" {
					journal(moi.Nom, "accès depuis Internet fermé")
				} else {
					journal(moi.Nom, "accès depuis Internet ouvert : "+a)
				}
			} else if d.Action == "icone" {
				err = poserRaccourci()
			} else {
				err = reglerDemarrage(d.Action == "demarrage")
			}
			if err != nil {
				non(w, 500, "Le réglage n'a pas été enregistré : "+err.Error())
				return
			}
		default:
			non(w, 400, "action")
			return
		}
		rep(w, 200, doc{"message": "C'est enregistré."})
	}))
	m.HandleFunc("GET /api/sauvegarde", avec(direction, func(w http.ResponseWriter, r *http.Request, c *compte, _ session) {
		b, err := fabriquer()
		if err != nil {
			non(w, 500, "La sauvegarde a échoué.")
			return
		}
		journal(c.Nom, "sauvegarde téléchargée")
		w.Header().Set("Content-Type", "application/octet-stream")
		w.Header().Set("Content-Disposition", `attachment; filename="sauvegarde-`+time.Now().Format("2006-01-02")+`.poisson"`)
		w.Write(b)
	}))

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if ip := ipDe(r); !enLigne && !internetOK(r) && (relaye(r) || ip == nil || !(ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast())) {
			http.Error(w, "Accès réservé au réseau de la crèche.", 403)
			return
		}
		h := w.Header()
		h.Set("X-Poisson", "1")
		h.Set("X-Version", version)
		h.Set("Cache-Control", "no-store")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Content-Security-Policy", "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
		if r.Method == "POST" { // seule l'application elle-même peut écrire
			o, err := url.Parse(r.Header.Get("Origin"))
			if err != nil || o.Host != r.Host || r.Header.Get("X-Poisson") != "1" {
				non(w, 403, "Demande refusée.")
				return
			}
		}
		m.ServeHTTP(w, r)
	})
}

func ouvrirSession(w http.ResponseWriter, id string) {
	t := alea(32)
	semu.Lock()
	for k, s := range sessions {
		if time.Since(s.debut) > duree {
			delete(sessions, k)
		}
	}
	sessions[t] = session{id, time.Now()}
	semu.Unlock()
	cookie(w, t, int(duree.Seconds()))
}

// Reprend la liste des enfants posée à côté du programme, puis efface ce fichier.
func importer() int {
	e, err := os.Executable()
	if err != nil {
		return 0
	}
	f := filepath.Join(filepath.Dir(e), "enfants-a-importer.json")
	if v := os.Getenv("POISSON_IMPORT"); v != "" {
		f = v
	}
	b, err := os.ReadFile(f)
	if err != nil {
		return 0
	}
	var m map[string]doc
	if json.Unmarshal(b, &m) != nil {
		return 0
	}
	n, ok := 0, true
	for p, d := range m {
		if g := genre(p); !cheminOK(p, true) || (g != "enfants" && g != "jours") {
			continue
		}
		if ecrire("set", p, d) != nil {
			ok = false
		} else if genre(p) == "enfants" {
			n++
		}
	}
	if ok {
		os.Remove(f)
	}
	return n
}
